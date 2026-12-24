'use strict'
const fs=require('node:fs'),path=require('node:path')
const ext=/^\.(pdf|docx|xlsx|pptx|png|jpg|jpeg|txt|csv|webp)$/
module.exports=class Copies{
 constructor(profile){
  this.root=path.join(profile,'JM-attachment-cache-v1')
  this.active=new Set()
 }
 prepare(){
  fs.mkdirSync(this.root,{recursive:true,mode:0o700})
  const st=fs.lstatSync(this.root)
  if(st.isSymbolicLink()||!st.isDirectory())throw Error('临时目录异常')
 }
 create(extension,bytes){
  if(!ext.test(extension))throw Error('附件格式不支持')
  this.prepare()
  const dir=fs.mkdtempSync(path.join(this.root,'copy-'))
  const file='资料副本'+extension,target=path.join(dir,file)
  fs.writeFileSync(path.join(dir,'.owner'),'JMDesk:'+file,{flag:'wx',mode:0o600})
  fs.writeFileSync(target,bytes,{flag:'wx',mode:0o600})
  this.active.add(dir)
  return target
 }
 clean(exit=false){
  let failures=0
  try{
   this.prepare()
   for(const name of fs.readdirSync(this.root)){
    const dir=path.join(this.root,name)
    if(!/^copy-[a-zA-Z0-9]{6}$/.test(name)||(!exit&&this.active.has(dir)))continue
    try{
     const marker=path.join(dir,'.owner')
     if(!fs.lstatSync(dir).isDirectory()||!fs.lstatSync(marker).isFile())continue
     const value=fs.readFileSync(marker,'utf8'),suffix=value.slice('JMDesk:资料副本'.length)
     if(!value.startsWith('JMDesk:资料副本')||!ext.test(suffix))continue
     const target=path.join(dir,'资料副本'+suffix)
     if(fs.existsSync(target)){
      if(!fs.lstatSync(target).isFile()){failures++;continue}
      fs.unlinkSync(target)
     }
     if(fs.readdirSync(dir).length===1){fs.unlinkSync(marker);fs.rmdirSync(dir)}
    }catch{failures++}
   }
  }catch{failures++}
  return failures
 }
}
