'use strict'
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),z=require('node:zlib')
const sum=b=>crypto.createHash('sha256').update(b).digest('hex')
const MB=1048576,pattern=/^(hour|day|week|month|operation)-(\d+)\.snap$/,hash=/^[a-f0-9]{64}$/
const defaults={hour:24,day:7,week:4,month:12,operation:5,mb:5120}
function atomic(file,data){
 const temp=file+'.'+crypto.randomUUID()+'.tmp'
 try{fs.writeFileSync(temp,data,{flag:'wx',flush:true});fs.renameSync(temp,file)}finally{fs.rmSync(temp,{force:true})}
}
function free(dir){const s=fs.statfsSync(dir);return s.bavail*s.bsize}
function settings(v){
 const cfg={}
 for(const k in defaults){
  const n=v[k]??defaults[k]
  if(!Number.isSafeInteger(n)||n<(k==='mb'?1:1)||n>(k==='mb'?1048576:500))throw Error('保留数量限 1 至 500，容量填正整数 MB')
  cfg[k]=n
 }
 return cfg
}
class Snapshots{
 constructor(dir){
  this.dir=dir;this.blocks=path.join(dir,'chunks-v2')
  fs.mkdirSync(this.blocks,{recursive:true})
  this.config=path.join(dir,'retention.json')
  this.cfg=fs.existsSync(this.config)?settings(JSON.parse(fs.readFileSync(this.config))):{...defaults}
 }
 configure(v){const next=settings(v);atomic(this.config,JSON.stringify(next));this.cfg=next}
 object(id){if(!hash.test(id))throw Error('无效备份块');return path.join(this.blocks,id)}
 entry(name){if(!pattern.test(name))throw Error('无效备份');return path.join(this.dir,name)}
 list(){return fs.readdirSync(this.dir).filter(n=>pattern.test(n)).map(name=>{
  const [,type,time]=pattern.exec(name)
  return {name,time:Number(time),type,locked:fs.existsSync(this.entry(name)+'.pin')}
 }).sort((a,b)=>b.time-a.time)}
 pin(name,on){const f=this.entry(name);fs.statSync(f);if(on)atomic(f+'.pin','1');else fs.rmSync(f+'.pin',{force:true})}
 manifest(name){
  const o=JSON.parse(fs.readFileSync(this.entry(name)))
  if(!Array.isArray(o.ids)||!o.ids.length||!o.ids.every(id=>typeof id==='string'&&hash.test(id))||sum(JSON.stringify(o.ids))!==o.check)throw Error('备份清单损坏')
  return o.ids
 }
 chunk(id){
  const data=z.inflateSync(fs.readFileSync(this.object(id)),{maxOutputLength:MB})
  if(sum(data)!==id)throw Error('备份块校验失败')
  return data
 }
 create(file,types,time){
  if(!types.length)return
  if(free(this.dir)<Math.max(16*MB,fs.statSync(file).size+MB))throw Error('剩余空间不足，未创建新快照，已有快照保留')
  const fd=fs.openSync(file,'r'),buf=Buffer.alloc(MB),ids=[]
  try{
   for(let n;(n=fs.readSync(fd,buf,0,MB,null));){
    const b=buf.subarray(0,n),id=sum(b)
    if(!fs.existsSync(this.object(id)))atomic(this.object(id),z.deflateSync(b,{level:3}))
    this.chunk(id);ids.push(id)
   }
  }finally{fs.closeSync(fd)}
  const body=JSON.stringify({ids,check:sum(JSON.stringify(ids))})
  for(const type of types)atomic(this.entry(type+'-'+time+'.snap'),body)
  this.clean()
 }
 restore(name,dest){
  const ids=this.manifest(name)
  if(free(path.dirname(dest))<(ids.length+1)*MB)throw Error('恢复临时空间不足')
  const fd=fs.openSync(dest,'wx')
  try{for(const id of ids)fs.writeFileSync(fd,this.chunk(id));fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
 }
 plan(){
  const snaps=this.list(),refs=new Map(),sizes=new Map(),count={},remove=[],blocks=[]
  let total=0,release=0
  for(const n of fs.readdirSync(this.blocks).filter(n=>hash.test(n))){
   const size=fs.statSync(this.object(n)).size
   sizes.set(n,size);total+=size
  }
  for(const s of snaps){
   s.ids=this.manifest(s.name);s.bytes=fs.statSync(this.entry(s.name)).size;total+=s.bytes
   for(const id of s.ids){
    if(!sizes.has(id))throw Error('快照缺少文件块，暂停清理')
    refs.set(id,(refs.get(id)||0)+1)
   }
   count[s.type]=(count[s.type]||0)+1
   s.expired=count[s.type]>this.cfg[s.type]
  }
  function drop(s){
   remove.push(s.name);release+=s.bytes
   for(const id of s.ids)refs.set(id,refs.get(id)-1)
   for(const id of new Set(s.ids))if(!refs.get(id))release+=sizes.get(id)
  }
  const eligible=snaps.slice(1).reverse().filter(s=>!s.locked)
  for(const [id,bytes] of sizes)if(!refs.has(id))release+=bytes
  for(const s of eligible)if(s.expired)drop(s)
  for(const s of eligible)if(!s.expired&&total-release>this.cfg.mb*MB)drop(s)
  for(const id of sizes.keys())if(!refs.get(id))blocks.push(id)
  return {total,release,remove,blocks,over:total-release>this.cfg.mb*MB}
 }
 clean(){
  const a=this.plan(),latest=this.list()[0]
  if(latest&&(a.remove.length||a.blocks.length)){
   for(const id of this.manifest(latest.name))this.chunk(id)
   for(const name of a.remove)fs.unlinkSync(this.entry(name))
   for(const id of a.blocks)fs.unlinkSync(this.object(id))
  }
  if(a.over)throw Error('最新或锁定的快照超过配额，已保留。请提高配额或检查锁定项')
  return a.release
 }
}
module.exports={Snapshots,free,settings}
