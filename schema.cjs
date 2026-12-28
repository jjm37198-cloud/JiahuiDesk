'use strict'
const keys={data:['tasks','id'],members:['members','name'],projects:['projects','name'],rules:['rules','id'],batches:['batches','id'],reports:['reports','month'],docs:['documents','id']}
const sql=(name)=>'CREATE TABLE '+name+'(space TEXT NOT NULL,rid TEXT NOT NULL,body TEXT NOT NULL CHECK(json_valid(body)),PRIMARY KEY(space,rid)) WITHOUT ROWID;'
function schema(db){
 for(const [t] of Object.values(keys))db.exec(sql(t))
 db.exec(`CREATE TABLE ledger(space TEXT NOT NULL,batch TEXT NOT NULL,pos INTEGER NOT NULL,body TEXT NOT NULL CHECK(json_valid(body)),PRIMARY KEY(space,batch,pos)) WITHOUT ROWID;
 CREATE INDEX ledger_period ON ledger(space,json_extract(body,'$.period'),json_extract(body,'$.code'));
 CREATE INDEX task_due ON tasks(space,json_extract(body,'$.due'));
 CREATE INDEX task_owner ON tasks(space,json_extract(body,'$.owner'),json_extract(body,'$.status'));`)
}
function sync(db,k,raw,changes){
 const v=JSON.parse(raw),orders={}
 for(const [name,[table,id]] of Object.entries(keys)){
  const old=new Map(db.prepare('SELECT rid,body FROM '+table+' WHERE space=?').all(k).map(r=>[r.rid,r.body]))
  const put=db.prepare('INSERT OR REPLACE INTO '+table+' VALUES(?,?,?)')
  const ids=orders[name]=[]
  for(const item of v[name]){
   const key=item[id]
   ids.push(key)
   if(name==='batches'){
    const list=item.records
    const hash=require('node:crypto').createHash('sha256').update(JSON.stringify(list)).digest('hex')
    if(!old.has(key)||JSON.parse(old.get(key)).records!==hash){
     if(old.has(key))changes?.archive(key,JSON.parse(old.get(key)).records)
     db.prepare('DELETE FROM ledger WHERE space=? AND batch=?').run(k,key)
     const ins=db.prepare('INSERT INTO ledger VALUES(?,?,?,?)')
     list.forEach((row,j)=>ins.run(k,key,j,JSON.stringify(row)))
    }
    item.records=hash
   }
   const body=JSON.stringify(item)
   if(old.get(key)!==body){
    changes?.log(name,key,old.has(key)?JSON.parse(old.get(key)):null,item)
    put.run(k,key,body)
   }
   old.delete(key)
  }
  for(const key of old.keys()){
   changes?.log(name,key,JSON.parse(old.get(key)),null)
   if(name==='batches')changes?.archive(key,JSON.parse(old.get(key)).records)
   if(name==='batches')db.prepare('DELETE FROM ledger WHERE space=? AND batch=?').run(k,key)
   db.prepare('DELETE FROM '+table+' WHERE space=? AND rid=?').run(k,key)
  }
 }
 changes?.meta(v)
 const meta=JSON.stringify({orders,draft:v.draft,reminder:v.reminder,engineering:v.engineering})
 db.prepare('INSERT INTO desk(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v WHERE v<>excluded.v').run(k,meta)
}
function read(db,k){
 const raw=db.prepare('SELECT v FROM desk WHERE k=?').get(k)?.v
 if(!raw||k==='personal'||db.prepare('pragma user_version').get().user_version===1)return raw??null
 const {orders,draft,reminder,engineering}=JSON.parse(raw),v={}
 for(const [name,[table]] of Object.entries(keys)){
  const rows=new Map(db.prepare('SELECT rid,body FROM '+table+' WHERE space=?').all(k).map(r=>[r.rid,r.body]))
  v[name]=orders[name].map(id=>{
   const obj=JSON.parse(rows.get(id));rows.delete(id)
   if(name==='batches'){
    const list=db.prepare('SELECT body FROM ledger WHERE space=? AND batch=? ORDER BY pos').all(k,id).map(r=>JSON.parse(r.body))
    if(require('node:crypto').createHash('sha256').update(JSON.stringify(list)).digest('hex')!==obj.records)throw Error('明细校验失败')
    obj.records=list
   }
   return obj
  })
  if(rows.size)throw Error('记录索引不一致')
  if(name==='data')v.draft=draft
 }
 return JSON.stringify({...v,reminder,engineering})
}
function* exportFields(db,k,attachment){
 const meta=JSON.parse(db.prepare('SELECT v FROM desk WHERE k=?').get(k).v)
 const ledger=db.prepare('SELECT body FROM ledger WHERE space=? AND batch=? ORDER BY pos')
 for(const [name,[table]] of Object.entries(keys)){
  const ids=meta.orders[name]
  if(new Set(ids).size!==ids.length||db.prepare('SELECT count(*) n FROM '+table+' WHERE space=?').get(k).n!==ids.length)throw Error('记录索引不一致')
  const read=db.prepare('SELECT body FROM '+table+' WHERE space=? AND rid=?')
  yield (name==='data'?'':',')+JSON.stringify(name)+':['
  for(const [index,id] of ids.entries()){
   if(index)yield ','
   const item=JSON.parse(read.get(k,id).body)
   if(name==='docs'&&item.hash)item.payload=attachment(item)
   if(name!=='batches'){yield JSON.stringify(item);continue}
   yield '{'
   let first=true
   for(const [key,value] of Object.entries(item)){
    yield (first?'':',')+JSON.stringify(key)+':'
    first=false
    if(key!=='records'){yield JSON.stringify(value);continue}
    const hash=require('node:crypto').createHash('sha256').update('[')
    yield '['
    let n=0
    for(const row of ledger.iterate(k,id)){
     const part=(n++?',':'')+JSON.stringify(JSON.parse(row.body))
     hash.update(part);yield part
    }
    if(hash.update(']').digest('hex')!==value)throw Error('明细校验失败')
    yield ']'
   }
   yield '}'
  }
  yield ']'
  if(name==='data'&&meta.draft!==undefined)yield ',"draft":'+JSON.stringify(meta.draft)
 }
 for(const key of ['reminder','engineering'])if(meta[key]!==undefined)yield ',"'+key+'":'+JSON.stringify(meta[key])
}
function migrate(db,validate){
 const outer=db.isTransaction
 if(!outer)db.exec('BEGIN IMMEDIATE')
 try{
  const rows=db.prepare("select k,v from desk where k<>'personal'").all()
  schema(db)
  for(const {k,v} of rows)sync(db,k,validate(JSON.parse(v)))
  db.exec('PRAGMA user_version=2')
  for(const {k,v} of rows)if(read(db,k)!==validate(JSON.parse(v)))throw Error('迁移内容校验失败')
  if(!outer)db.exec('COMMIT')
 }catch(e){rollback(db,e)}
}
function rollback(db,error){
 // SQLITE_FULL may have ended the transaction before control returns to JS.
 if(db.isTransaction!==false)db.exec('ROLLBACK')
 if(error.errcode===13)throw Object.assign(new Error('磁盘空间不足或数据库已达到容量上限，请检查可用空间后重试。',{cause:error}),{errcode:13})
 throw error
}
module.exports={exportFields,read,sync,migrate,rollback}
