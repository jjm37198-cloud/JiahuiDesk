'use strict'
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads')
const {DatabaseSync}=require('node:sqlite')
const {Snapshots}=require('./snapshots.cjs')
const Store=require('./store.cjs')
const Safety=require('./safety.cjs')
const allowed=new Set(['preview','health16','manual','exportLocal','fileBytes','reconcile'])
function run({op,dbPath,dir,k,v}){
 const db=new DatabaseSync(dbPath,{readOnly:true})
 try{
  const s=Object.assign(Object.create(Store.prototype),{db,dir,dbPath,snaps:new Snapshots(dir)})
  db.exec('PRAGMA busy_timeout=2500')
  if(op==='manual'){s.copy('manual');return true}
  db.exec('BEGIN')
  if(op==='health16')return s.health()
  if(op==='reconcile')return s.reconcile()
  if(op==='preview')return s.preview(v==='restore'?s.backupData(k):k)
  if(op==='fileBytes')return s.file(k,v).bytes
  if(op==='exportLocal'){
   const safety=new Safety(s)
   const seq=safety.seq(),text=s.exportJSON()
   db.exec('COMMIT')
   Safety.writeExport(k,text)
   return seq
  }
  throw Error('未知维护操作')
 }finally{db.close()}
}
if(!isMainThread&&workerData?.deskMaintenance){
 try{parentPort.postMessage({value:run(workerData)})}catch(e){parentPort.postMessage({error:e.message})}
}
module.exports=function maintenance(store,op,k,v){
 if(!allowed.has(op))throw Error('无效维护操作')
 return new Promise((resolve,reject)=>{
  const entry=__filename.replace(/([\\/])app[.]asar([\\/])/,'$1app.asar.unpacked$2')
  const worker=new Worker(entry,{workerData:{deskMaintenance:true,op,k,v,dbPath:store.dbPath,dir:store.dir}})
  worker.once('message',r=>r.error?reject(Error(r.error)):resolve(r.value))
  worker.once('error',reject)
  worker.once('exit',()=>reject(Error('后台操作异常退出')))
 })
}
