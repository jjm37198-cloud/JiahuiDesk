const fs=require('node:fs'),path=require('node:path'),{DatabaseSync}=require('node:sqlite'),Store=require('./store.cjs')
module.exports=function trial(root,old,confirm){
 const src=path.join(old,'accounting.sqlite')
 if((!fs.existsSync(root)||fs.readdirSync(root).length===0)&&fs.existsSync(src)&&confirm()){
  const tmp=fs.mkdtempSync(root+'-stage-')
  let db,store
  try{
   const size=fs.statSync(src).size
   if(require('./snapshots.cjs').free(tmp)<size*5+64*1024*1024)throw Error('试迁移空间不足，请预留至少 5 倍数据库大小和 64 MB 余量')
   db=new DatabaseSync(src,{readOnly:true})
   db.prepare('VACUUM INTO ?').run(path.join(tmp,'accounting.sqlite'))
   db.close();db=null
   store=new Store(tmp)
   const issue=store.inspection('deskV1')
   if(issue)throw Error('旧库校验未通过，原库已保留。'+issue)
   store.db.close();store=null
   if(fs.existsSync(root))fs.rmdirSync(root)
   fs.renameSync(tmp,root)
  }finally{db?.close();store?.db.close();if(fs.existsSync(tmp))fs.rmSync(tmp,{recursive:true,force:true})}
 }
 return new Store(root)
}
