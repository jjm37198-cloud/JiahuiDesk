'use strict'
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict')
const {DatabaseSync}=require('node:sqlite'),Store=require('./store.cjs'),work=require('./maintenance.cjs')
const key='deskV1',task={id:'1',title:'初始',module:'账务审核',status:'进行中',priority:'高'}
async function review(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'desk-concurrent-'))
 let s=new Store(dir),reader
 try{
  const put=title=>s.set(key,JSON.stringify({data:[{...task,title}]}))
  put('初始')
  assert.equal(s.db.prepare('pragma journal_mode').get().journal_mode,'wal')
  reader=new DatabaseSync(s.dbPath,{readOnly:true})
  reader.exec('BEGIN')
  const old=reader.prepare('select body from tasks').get().body
  const dest=path.join(dir,'output.json')
  for(const op of ['manual','exportLocal','health16']){
   const job=work(s,op,dest)
   for(let i=0;i<50;i++){
    put(op+i)
    s.draftOnly(key,{...task,title:'草稿'+i})
    await new Promise(done=>setTimeout(done,2))
   }
   await job
   const actual=JSON.parse(s.get(key))
   assert.equal(actual.draft.title,'草稿49');assert.equal(actual.data[0].title,op+'49')
  }
  assert.equal(reader.prepare('select body from tasks').get().body,old)
  s.tick();s.checkpoint()
  const latest=s.businessJSON()
  for(const type of ['hour','operation']){
   const snap=s.list().find(r=>r.type===type)
   assert.equal(s.backupData(snap.name),latest)
  }
  reader.exec('COMMIT');reader.close();reader=null
  const json=fs.readFileSync(dest,'utf8')
  const plan=await work(s,'preview',json,'import')
  assert(plan.before.includes('事项 1 条')&&plan.before.includes('凭证明细'))
  s.draftOnly(key,{...task,title:'预检后草稿'})
  const restore=token=>s.replace(json,'完整导入','test.json','测试',token)
  assert.throws(()=>restore(plan),/重新预检/)
  const plan2=s.preview(json)
  put('预检后新增')
  assert.throws(()=>restore(plan2),/重新预检/)
  const plan3=s.preview(json),copy=s.copy
  s.copy=function(...args){copy.apply(this,args);put('事务开始前最后一次写入')}
  assert.throws(()=>restore(plan3),/重新预检/)
  s.copy=copy
  const current=s.businessJSON()
  assert.equal(JSON.parse(current).data[0].title,'事务开始前最后一次写入')
  const fresh=s.preview(json)
  assert.throws(()=>s.replace(json+' ','完整导入','test.json','测试',fresh),/重新预检/)
  restore(fresh)
  assert.equal(s.backupData(s.list().find(r=>r.type==='before').name),current)
  assert.equal(JSON.parse(s.get(key)).data[0].title,JSON.parse(json).data[0].title)
  const check=s.businessJSON()
  const locked=new DatabaseSync(s.dbPath)
  try{
   locked.exec('BEGIN IMMEDIATE')
   assert.throws(()=>put('不可提交'),/locked|busy/)
   assert.equal(s.businessJSON(),check)
   assert.equal(s.db.isTransaction,false)
   locked.exec('ROLLBACK')
  }finally{locked.close()}
  const attempts={n:0}
  s.retryWrite(()=>{if(++attempts.n<3)throw Object.assign(Error('busy'),{errcode:5})})
  assert.equal(attempts.n,3)
  assert.throws(()=>s.withImage(()=>{throw Error('simulated backup failure')}),/simulated/)
  assert(!fs.readdirSync(s.dir).some(n=>n.endsWith('.image.tmp')))

  s.db.close();s=new Store(dir)
  assert.equal(s.businessJSON(),check)
  assert.equal(s.db.prepare('pragma integrity_check').get().integrity_check,'ok')
  console.log('PASS 150 saves, 150 drafts, pinned reader, concurrent maintenance, WAL snapshots, restore conflict windows, restart')
 }finally{reader?.close();s.db.close();fs.rmSync(dir,{recursive:true,force:true})}
}
review().catch(e=>{console.error(e);process.exitCode=1})
