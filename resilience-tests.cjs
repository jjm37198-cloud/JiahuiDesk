'use strict'
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict')
const Store=require('./store.cjs'),key='deskV1'
const task={id:'1',title:'已保存',module:'核对',priority:'高',status:'进行中'}
const large=JSON.stringify({data:Array.from({length:1500},(_,i)=>({...task,id:String(i),title:'x'.repeat(4096)}))})
if(process.argv[2]==='--crash'){
 const s=new Store(process.argv[3])
 s.db.exec('PRAGMA cache_size=10')
 const stop=()=>{fs.writeFileSync(path.join(process.argv[3],process.argv[4]+'.marker'),'reached');process.kill(process.pid,'SIGKILL')}
 if(process.argv[4]==='during'){
  s.db.function('interrupt_test',stop)
  s.db.exec("CREATE TEMP TRIGGER crash_test AFTER INSERT ON tasks WHEN new.rid='900' BEGIN SELECT interrupt_test(); END")
 }
 s.set(key,large)
 if(process.argv[4]==='after')stop()
 process.exit(2)
}
const root=fs.mkdtempSync(path.join(os.tmpdir(),'jhd-fault-'))
let s
try{
 s=new Store(root)
 const seed=JSON.stringify({data:[task]})
 s.set(key,seed)
 const initial=s.businessJSON()
 for(const phase of ['during','after']){
  s.db.close();s=null
  const result=require('node:child_process').spawnSync(process.execPath,[__filename,'--crash',root,phase],{timeout:30000})
  assert.ifError(result.error)
  assert.equal(fs.readFileSync(path.join(root,phase+'.marker'),'utf8'),'reached')
  if(process.platform==='win32')assert(result.signal==='SIGKILL'||result.status===1,String(result.stderr))
  else assert.equal(result.signal,'SIGKILL',String(result.stderr))
  s=new Store(root)
  assert.equal(s.db.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
  if(phase==='during')assert(s.businessJSON()===initial)
  else assert(JSON.stringify(JSON.parse(s.get(key)).data)===JSON.stringify(JSON.parse(large).data))
  console.log('PASS forced termination',phase)
 }
 s.set(key,seed)
 const start=new Date(2026,0,1).getTime(),hour=3600000
 s.tick(start)
 const first=s.list().find(x=>x.type==='hour').name
 s.snaps.pin(first,true)
 const stat=fs.statfsSync,write=fs.writeFileSync
 try{
  fs.statfsSync=()=>({bsize:4096,bavail:0})
  for(const op of [()=>s.set(key,large),()=>s.copy('manual'),()=>s.tick(start+hour),()=>s.recover(first)])assert.throws(op,/空间不足/)
  fs.statfsSync=stat
  s.draftOnly(key,task)
  fs.writeFileSync=(file,...args)=>{
   if(String(file).endsWith('.tmp')){write(file,'partial');throw Object.assign(Error('ENOSPC'),{code:'ENOSPC'})}
   return write(file,...args)
  }
  assert.throws(()=>s.tick(start+hour),/ENOSPC/)
  assert.equal(s.list().length,4)
  assert.equal(s.health(),4)
 }finally{fs.statfsSync=stat;fs.writeFileSync=write}
 s.recover(first);assert(s.businessJSON()===initial)
 console.log('PASS low space and failed snapshot')
 s.db.close();s=new Store(path.join(root,'full'))
 s.set(key,seed)
 const pages=s.db.prepare('PRAGMA page_count').get().page_count
 s.db.exec('PRAGMA max_page_count='+(pages+1))
 let error
 try{s.set(key,large)}catch(e){error=e}
 assert(error)
 assert(s.businessJSON()===initial)
 assert(!s.db.isTransaction)
 s.db.exec('PRAGMA max_page_count=100000')
 s.set(key,large);assert.equal(JSON.parse(s.get(key)).data.length,1500)
 console.log('PASS rollback and retry',error.message)
 assert.equal(error.errcode,13)
 assert.match(error.message,/空间不足/)
}finally{s?.db.close();fs.rmSync(root,{recursive:true,force:true})}
