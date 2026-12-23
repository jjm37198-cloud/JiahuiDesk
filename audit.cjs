'use strict'
const {randomUUID,createHash}=require('node:crypto')
const names={data:'工作事项',members:'人员',projects:'工作项目',rules:'周期规则',reports:'月报',docs:'固定资料',batches:'导入批次',reminder:'提醒设置',settings:'工程设置',allocations:'逐笔核销',payments:'付款',payables:'应付',contracts:'合同',documents:'工程资料',progress:'进度',suppliers:'供应商',projectSuppliers:'项目供应商',assets:'资产',assetChanges:'资产变更',cip:'在建工程',transfers:'转固'}
function init(db){
 db.exec(`CREATE TABLE IF NOT EXISTS audit(seq INTEGER PRIMARY KEY,space TEXT,stamp TEXT,actor TEXT,tx TEXT,source TEXT,kind TEXT,rid TEXT,action TEXT,prior TEXT,current TEXT);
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
 return {log,meta(next){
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
module.exports={init,start,list}
