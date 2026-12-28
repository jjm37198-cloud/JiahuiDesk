'use strict'
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
function atomic(file,text){
 const tmp=file+'.'+crypto.randomUUID()+'.tmp'
 try{
  fs.writeFileSync(tmp,text,{flag:'wx',flush:true,mode:0o600})
  if(fs.readFileSync(tmp,'utf8')!==text)throw Error('文件校验失败')
  fs.renameSync(tmp,file)
 }finally{fs.rmSync(tmp,{force:true})}
}
function fileHash(file){
 const fd=fs.openSync(file,'r'),buf=Buffer.alloc(256*1024),hash=crypto.createHash('sha256')
 try{
  for(let n;(n=fs.readSync(fd,buf,0,buf.length,null));)hash.update(buf.subarray(0,n))
  return hash.digest('hex')
 }finally{fs.closeSync(fd)}
}
function verifiedExport(file,parts){
 const tmp=file+'.'+crypto.randomUUID()+'.tmp'
 const hash=crypto.createHash('sha256')
 let created=false,opened=false
 try{
  const fd=fs.openSync(tmp,'wx',0o600)
  opened=true
  try{
   let buffer=''
   function flush(){
    if(!buffer)return
    const bytes=Buffer.from(buffer)
    fs.writeFileSync(fd,bytes);hash.update(bytes);buffer=''
   }
   for(const part of parts){buffer+=part;if(buffer.length>=65536)flush()}
   flush();fs.fsyncSync(fd)
  }finally{fs.closeSync(fd)}
  const digest=hash.digest('hex')
  if(fileHash(tmp)!==digest)throw Error('临时备份校验失败')
  try{fs.linkSync(tmp,file)}
  catch(e){
   if(e.code==='EEXIST')throw Error('请使用新的 JSON 文件名')
   fs.copyFileSync(tmp,file,fs.constants.COPYFILE_EXCL)
  }
  created=true
  if(fileHash(file)!==digest)throw Error('导出文件校验失败')
  return digest
 }catch(e){if(created)fs.rmSync(file,{force:true});throw e}
 finally{if(opened)fs.rmSync(tmp,{force:true})}
}
const date=t=>{const d=new Date(t);return new Date(t-d.getTimezoneOffset()*60000).toISOString().slice(0,10)}
module.exports=class Safety{
 constructor(store,guard=()=>{}){
  this.guard=guard
  this.s=store;this.file=path.join(path.dirname(store.dbPath),'local-safety.json')
  this.state={}
  try{if(fs.existsSync(this.file))this.state=JSON.parse(fs.readFileSync(this.file,'utf8'))}catch{this.state={error:'备份配置不可读，请重新配置第二目录并导出 JSON'}}
 }
 patch(data){const state={...this.state,...data};atomic(this.file,JSON.stringify(state));this.state=state}
 seq(){return this.s.db.prepare("SELECT coalesce(max(seq),0) AS n FROM audit WHERE space='deskV1'").get().n}
 static fileHash(file){return fileHash(file)}
 static writeExport(file,text){
  if(path.extname(file).toLowerCase()!=='.json'||path.basename(file).toLowerCase()==='local-safety.json'||fs.existsSync(file))throw Error('请使用新的 JSON 文件名，保留已有备份')
  return verifiedExport(file,typeof text==='string'?[text]:text)
 }
 exportTo(file,t=Date.now()){
  if(!file)return false
  try{
   if(path.extname(file).toLowerCase()!=='.json'||path.basename(file).toLowerCase()==='local-safety.json'||fs.existsSync(file))throw Error('请使用新的 JSON 文件名，保留已有备份')
   this.guard(file)
   const seq=this.seq()
   Safety.writeExport(file,this.s.exportParts())
   this.patch({last:t,seq,error:''});return true
  }catch(e){this.patch({error:'导出失败 · '+e.message});throw e}
 }
 configure(dir){
  if(!dir){this.patch({folder:'',mirror:0,problem:''});return}
  this.guard(dir)
  const dest=fs.mkdtempSync(path.join(dir,'JiahuiDesk-'))
  this.patch({folder:dest,mirror:0,problem:''});this.tick()
 }
 tick(t=Date.now()){
  const {folder,mirror,problem}=this.state
  if(!folder)return
  try{
   this.guard(folder)
   if(!fs.statSync(folder).isDirectory())throw Error('第二目录不可用')
   const file=path.join(folder,'backup-'+date(t)+'.json')
   let warning=''
   if(mirror&&date(mirror)===date(t)){
    if(fs.existsSync(file)){
     const st=fs.statSync(file),stamp=[file,st.size,st.mtimeMs,st.ctimeMs,this.state.digest].join('|')
     if(this.state.digest&&(this.checked===stamp||fileHash(file)===this.state.digest)){
      this.checked=stamp
      if(problem&&!problem.startsWith('已重建'))this.patch({problem:''})
      return
     }
     fs.renameSync(file,file+'.'+crypto.randomUUID()+'.unverified')
     warning='已重建第二备份，原副本校验异常或缺少校验值，已保留为 .unverified，请复核'
    }else warning='已重建缺失的第二备份，请检查备份目录'
   }
   if(fs.existsSync(file)){
    fs.renameSync(file,file+'.'+crypto.randomUUID()+'.unverified')
    warning='已保留同名旧备份，请复核'
   }
   const digest=verifiedExport(file,this.s.exportParts())
   this.patch({mirror:t,digest,problem:warning})
  }catch(e){const msg='第二目录备份失败 · '+e.message;if(problem!==msg)this.patch({problem:msg})}
 }
 info(t=Date.now()){
  const v=this.state,db=this.s.db
  const n=db.prepare("SELECT coalesce(sum(CASE WHEN kind='导入批次' THEN max(1,coalesce(json_extract(current,'$.count'),1)) ELSE 1 END),0) n FROM audit WHERE space='deskV1' AND seq>? AND action='新增'").get(v.seq||0).n
  const count=v.last?0:db.prepare("SELECT count(*) n FROM tasks WHERE space='deskV1'").get().n+db.prepare("SELECT count(*) n FROM ledger WHERE space='deskV1'").get().n
  const rows=v.last?n:Math.max(n,count)
  let size=0
  if(v.folder)try{for(const name of fs.readdirSync(v.folder))if(/^backup-\d{4}-\d{2}-\d{2}\.json$/.test(name))size+=fs.statSync(path.join(v.folder,name)).size}catch{}
  return {...v,size,rows,remind:rows>=30||!!(v.last&&t-v.last>=604800000)||(!v.last&&t-(v.first||t)>=604800000)}
 }
}
