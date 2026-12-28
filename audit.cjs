'use strict'
const {randomUUID,createHash}=require('node:crypto')
const names={data:'工作事项',members:'人员',projects:'工作项目',rules:'周期规则',reports:'月报',docs:'固定资料',batches:'导入批次',reminder:'提醒设置',settings:'工程设置',allocations:'逐笔核销',payments:'付款',payables:'应付',contracts:'合同',documents:'工程资料',progress:'进度',suppliers:'供应商',projectSuppliers:'项目供应商',assets:'资产',assetChanges:'资产变更',cip:'在建工程',transfers:'转固'}
function init(db){
 db.exec(`CREATE TABLE IF NOT EXISTS audit(seq INTEGER PRIMARY KEY,space TEXT,stamp TEXT,actor TEXT,tx TEXT,source TEXT,kind TEXT,rid TEXT,action TEXT,prior TEXT,current TEXT);
 CREATE TABLE IF NOT EXISTS batch_proof(space TEXT,hash TEXT,body TEXT NOT NULL,PRIMARY KEY(space,hash));
 CREATE TRIGGER IF NOT EXISTS proof_update BEFORE UPDATE ON batch_proof BEGIN SELECT RAISE(ABORT,'存档只读'); END;
 CREATE TRIGGER IF NOT EXISTS proof_delete BEFORE DELETE ON batch_proof BEGIN SELECT RAISE(ABORT,'存档只读'); END;
 CREATE INDEX IF NOT EXISTS audit_record ON audit(space,rid,kind,seq);
 CREATE INDEX IF NOT EXISTS audit_space ON audit(space,seq);
 CREATE TRIGGER IF NOT EXISTS audit_update BEFORE UPDATE ON audit BEGIN SELECT RAISE(ABORT,'日志只读'); END;
 CREATE TRIGGER IF NOT EXISTS audit_delete BEFORE DELETE ON audit BEGIN SELECT RAISE(ABORT,'日志只读'); END;`)
}
function encode(value){
 if(value==null)return null
 return JSON.stringify(value,(key,x)=>typeof x==='string'&&(key==='payload'||x.startsWith('data:')||key==='data'&&x.length>1000)?'SHA256 '+createHash('sha256').update(x).digest('hex'):x)
}
function start(db,space,source){
 const tx=randomUUID(),stamp=new Date().toISOString(),actor=require('node:os').userInfo().username
 const insert=db.prepare('INSERT INTO audit(space,stamp,actor,tx,source,kind,rid,action,prior,current) VALUES(?,?,?,?,?,?,?,?,?,?)')
 function log(kind,id,before,after,engineering=false){
  const prior=encode(before),current=encode(after)
  if(prior===current)return
  const title=engineering&&kind==='projects'?'工程项目':names[kind]||kind
  const action=kind==='allocations'&&after?.voided&&!before?.voided?'撤销核销':!prior?'新增':!current?'删除':'修改'
  insert.run(space,stamp,actor,tx,source,title,id,action,prior,current)
 }
 const raw=db.prepare('SELECT v FROM desk WHERE k=?').get(space)?.v
 const old=raw?JSON.parse(raw):{}
 if(source!=='日常保存')insert.run(space,stamp,actor,tx,source,'系统','',source,null,null)
 return {log,archive(id,hash){
 const records=db.prepare('SELECT body FROM ledger WHERE space=? AND batch=? ORDER BY pos').all(space,id).map(x=>JSON.parse(x.body))
 const body=JSON.stringify(records)
 if(digest(body)!==hash)throw Error('历史批次校验失败')
 db.prepare('INSERT OR IGNORE INTO batch_proof VALUES(?,?,?)').run(space,hash,body)
 },meta(next){
  log('reminder','reminder',old.reminder,next.reminder)
  const a=old.engineering||{},b=next.engineering||{}
  for(const k of new Set([...Object.keys(a),...Object.keys(b)])){
   if(k==='updatedAt'||k==='version')continue
   if(!Array.isArray(a[k])&&!Array.isArray(b[k])){log(k,k,a[k],b[k],true);continue}
   const index=rows=>new Map((Array.isArray(rows)?rows:[]).map((r,i)=>[String(r?.id||'#'+i),r]))
   const from=index(a[k]),to=index(b[k])
   for(const id of new Set([...from.keys(),...to.keys()]))log(k,id,from.get(id),to.get(id),true)
  }
 }}
}
function list(db,space,{q='',before=0}={}){
 if(!['deskV1','exampleV1'].includes(space))throw Error('工作空间无效')
 const search=String(q).trim().slice(0,150)
 return db.prepare(`SELECT seq,stamp,actor,tx,source,kind,rid,action,prior,current FROM audit
 WHERE space=? AND seq<? AND (?='' OR instr(lower(kind||action||rid||source||actor||stamp||tx||ifnull(prior,'')||ifnull(current,'')),lower(?))>0)
 ORDER BY seq DESC LIMIT 51`).all(space,before||Number.MAX_SAFE_INTEGER,search,search)
}
const digest=v=>createHash('sha256').update(v).digest('hex')
const cols='stamp,actor,tx,source,kind,rid,action,prior,current'
// 与 v1 备份完全相同的字段顺序。散列覆盖不含 archiveHash 的完整对象。
function* stream(db,fields){
 const hash=createHash('sha256')
 function* body(){
  yield '{'
  yield* fields
  yield ',"auditTrail":{"version":1,"logs":['
  for(const [i,sql] of ["SELECT "+cols+" FROM audit WHERE space='deskV1' ORDER BY seq","SELECT hash,body FROM batch_proof WHERE space='deskV1' ORDER BY hash"].entries()){
   if(i)yield '],"proofs":['
   let first=true
   for(const row of db.prepare(sql).iterate()){
    if(i&&digest(row.body)!==row.hash)throw Error('历史批次校验失败')
    if(!first)yield ','
    first=false
    yield JSON.stringify(row)
   }
  }
  yield ']}'
 }
 for(const part of body()){hash.update(part);yield part}
 yield ',"archiveHash":"'+hash.update('}').digest('hex')+'"}'
}
function* annual(db,year,receipt){
 if(!/^(19|20|21)[0-9]{2}$/.test(String(year)))throw Error('请选择归档年度')
 const start=new Date(+year,0,1).toISOString(),end=new Date(+year+1,0,1).toISOString()
 receipt.year=String(year);receipt.count=0
 yield '{"type":"JiahuiDesk-audit-v1","from":'+JSON.stringify(start)+',"until":'+JSON.stringify(end)+',"logs":['
 for(const row of db.prepare("SELECT seq,"+cols+" FROM audit WHERE space='deskV1' AND stamp>=? AND stamp<? ORDER BY seq").iterate(start,end)){
  if(receipt.count++)yield ','
  yield JSON.stringify(row)
 }
 if(!receipt.count)throw Error('该年度没有个人库日志')
 yield '],"count":'+receipt.count+'}'
}
function archive(db,state){
 const logs=db.prepare("SELECT "+cols+" FROM audit WHERE space='deskV1' ORDER BY seq").all()
 const proofs=db.prepare("SELECT hash,body FROM batch_proof WHERE space='deskV1' ORDER BY hash").all()
 const data={...JSON.parse(state),auditTrail:{version:1,logs,proofs}}
 return JSON.stringify({...data,archiveHash:digest(JSON.stringify(data))})
}
function inspect(data){
 if(!('auditTrail' in data)&&!('archiveHash' in data))return
 const {archiveHash,...body}=data
 if(archiveHash!==digest(JSON.stringify(body))||data.auditTrail?.version!==1)throw Error('完整备份校验不通过，禁止恢复')
 const {logs,proofs}=data.auditTrail
 if(!Array.isArray(logs)||!Array.isArray(proofs))throw Error('审计存档不完整')
 for(const row of logs){
  for(const key of cols.split(',')){
   const value=row[key]
   if(key==='prior'||key==='current'){
    if(value!==null&&(typeof value!=='string'||typeof JSON.parse(value)!=='object'))throw Error('日志内容异常')
   }else if(typeof value!=='string')throw Error('日志字段异常')
  }
  if(!row.tx||!Number.isFinite(Date.parse(row.stamp)))throw Error('日志标识异常')
 }
 for(const p of proofs)if(digest(p.body)!==p.hash||!Array.isArray(JSON.parse(p.body)))throw Error('历史批次校验失败')
 return data.auditTrail
}
function merge(db,trail){
 if(!trail)return
 const old=new Set(db.prepare("SELECT "+cols+" FROM audit WHERE space='deskV1'").all().map(r=>JSON.stringify(Object.values(r))))
 const put=db.prepare("INSERT INTO audit(space,"+cols+") VALUES('deskV1',?,?,?,?,?,?,?,?,?)")
 for(const row of trail.logs){
  const values=cols.split(',').map(k=>row[k])
  if(!values[3].startsWith('迁入 · '))values[3]='迁入 · '+values[3]
  const raw=values.slice();raw[3]=raw[3].slice(5)
  const key=JSON.stringify(values)
  if(!old.has(key)&&!old.has(JSON.stringify(raw))){put.run(...values);old.add(key)}
 }
 for(const p of trail.proofs)db.prepare("INSERT OR IGNORE INTO batch_proof VALUES('deskV1',?,?)").run(p.hash,p.body)
}
module.exports={init,start,list,archive,stream,annual,inspect,merge}
