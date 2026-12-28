const gate=require('./gate.cjs')
const audit=require('./audit.cjs')
const {Snapshots,free}=require('./snapshots.cjs')
const rows16=require('./schema.cjs')
const Baseline=require('./baseline.cjs'),Rules=require('./rules.cjs'),Finance=require('./finance.js')
const {DatabaseSync}=require('node:sqlite')
const fs=require('node:fs'),path=require('node:path')
const re=/^(hour|day|manual|before|upgrade)-(\d+)\.sqlite$/
const hashFile=bytes=>require('node:crypto').createHash('sha256').update(bytes).digest('hex')
const PERIOD=/^\d{4}-(0[1-9]|1[0-2])$/
const maxBytes=20*1024*1024
const extension=name=>/\.(pdf|docx|xlsx|pptx|png|jpg|jpeg|txt|csv|webp)$/i.exec(name)?.[0].toLowerCase()
function validateTools(v,rows,str,iso){
 const docs=v.docs??[],reminder=v.reminder
 const validDoc=d=>d&&['id','title','category','tags','note','link','filename','hash','updated'].every(k=>str(d[k]))
  &&d.id&&d.title.trim()&&d.category.trim()&&iso(d.updated)&&typeof d.star==='boolean'
  &&(!d.link||/^https?:\/\/[^\s]+$/i.test(d.link))&&(d.note.trim()||d.link||d.hash)
  &&(d.hash?/^[a-f0-9]{64}$/.test(d.hash)&&extension(d.filename)&&!/[\\/:*?"<>|\x00-\x1f]/.test(d.filename)&&Number.isInteger(d.size)&&d.size>0&&d.size<=maxBytes:!d.filename&&d.size===0)
  &&d.payload===undefined
 if(!rows(docs,validDoc)||docs.reduce((n,d)=>n+d.size,0)>50*1024*1024)throw Error('资料格式不正确或文件合计超过 50 MB')
 if(reminder!==undefined&&!(reminder&&typeof reminder.enabled==='boolean'&&Number.isInteger(reminder.date)&&reminder.date>=1&&reminder.date<=31&&/^([01]\d|2[0-3]):[0-5]\d$/.test(reminder.time)&&[reminder.seen,reminder.snooze].every(x=>x===''||iso(x))))throw Error('提醒设置无效')
 if(reminder?.timed!==undefined&&typeof reminder.timed!=='boolean')throw Error('单项提醒开关无效')
 if(reminder?.timedLog!==undefined&&(!Array.isArray(reminder.timedLog)||!reminder.timedLog.every(a=>a&&str(a.id)&&str(a.at)&&Number.isSafeInteger(a.until)&&a.until>=0)))throw Error('到期提醒记录无效')
 return {docs,reminder}
}
function bytesFor(db,k,d){
 const file=db.prepare('SELECT content FROM vault WHERE space=? AND hash=?').get(k,d.hash)
 if(!file||file.content.length!==d.size||hashFile(file.content)!==d.hash)throw Error('归档文件缺失或损坏，请核对备份')
 return Buffer.from(file.content)
}
function portable(db,k){
 const raw=rows16.read(db,k),v=JSON.parse(raw)
 for(const d of v.docs||[])if(d.hash)d.payload=bytesFor(db,k,d).toString('base64')
 return JSON.stringify(v)
}
function decodeCollection(raw){
 const v=JSON.parse(raw),blobs=new Map()
 for(const d of v.docs||[]){
  if(d.payload===undefined)continue
  if(!d.hash||typeof d.payload!=='string'||d.payload.length>Math.ceil(maxBytes/3)*4)throw Error('文件内容无效')
  const buf=Buffer.from(d.payload,'base64')
  if(d.size!==buf.length||hashFile(buf)!==d.hash)throw Error('文件校验未通过')
  blobs.set(d.hash,buf)
  delete d.payload
 }
 return {meta:validate(v),docs:v.docs||[],blobs}
}
function engineeringPart(engineering){
 if(engineering==null)return {}
 for(const field of ['projects','suppliers','projectSuppliers','contracts','documents','progress','payments','payables','cip','transfers','assets','assetChanges']){
 const list=engineering[field]
 if(Array.isArray(list)){
 const ids=list.map(x=>x?.id).filter(Boolean)
 if(new Set(ids).size!==ids.length)throw Error('重复的工程记录编号 '+field)
 }
 if(!Array.isArray(list)||list.some(r=>!r||typeof r!=='object'||Array.isArray(r)))throw Error('工程数据格式不正确 '+field)
 }
 require('./allocations.cjs').validateAllocations(engineering)
 return {engineering}
}
function validate(v){
 const valid=r=>r&&typeof r==='object'&&!Array.isArray(r)&&Object.values(r).every(x=>typeof x==='string')&&typeof r.module==='string'&&['高','中','低'].includes(r.priority)&&['待开始','进行中','已完成'].includes(r.status)
 if(!Array.isArray(v?.data)||!v.data.every(r=>valid(r)&&r.id&&r.title)||new Set(v.data.map(r=>r.id)).size!==v.data.length||(v.draft!=null&&!valid(v.draft)))throw Error('文件格式不匹配或记录重复')
 const members=v.members===undefined?[]:v.members
 const normalized=s=>s.trim().normalize('NFKC').toLowerCase()
 const validPerson=m=>m&&typeof m.name==='string'&&m.name.trim()&&normalized(m.name)!=='我'
  &&typeof m.role==='string'&&typeof m.archived==='boolean'&&Array.isArray(m.skills)
  &&m.skills.every(a=>Array.isArray(a)&&a.length===2&&typeof a[0]==='string'&&['未接触','了解','基本掌握','熟练','可指导他人'].includes(a[1]))
 if(!Array.isArray(members)||!members.every(validPerson)||new Set(members.map(m=>normalized(m.name))).size!==members.length)throw Error('人员名单格式不正确或有重名')
 const projects=v.projects===undefined?[]:v.projects
 if(!Array.isArray(projects)||!projects.every(p=>p&&typeof p.name==='string'&&p.name.trim()&&Object.values(p).every(x=>typeof x==='string'))||new Set(projects.map(p=>normalized(p.name))).size!==projects.length)throw Error('项目列表有重名或格式错误')
 const {rules=[],batches=[],reports=[]}=v
 const str=x=>typeof x==='string',iso=s=>str(s)&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&s>='1900-01-01'&&s<='2200-12-31'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s
 const rows=(list,fn,id='id')=>Array.isArray(list)&&list.every(fn)&&new Set(list.map(t=>t[id])).size===list.length
 const ruleOK=r=>r&&['id','title','module','owner','priority','note','project','clock','periodMode'].every(k=>str(r[k]))&&r.id&&r.title&&typeof r.enabled==='boolean'&&Number.isInteger(r.freq)&&r.freq>=0&&r.freq<7&&Number.isInteger(r.lead)&&r.lead>=0&&r.lead<=31&&iso(r.start)&&(!r.end||iso(r.end)&&r.end>=r.start)&&(!r.scanned||iso(r.scanned))&&['高','中','低'].includes(r.priority)
 if(!rows(rules,ruleOK))throw Error('周期规则无效或重复')
 const record=r=>r&&typeof r==='object'&&!Array.isArray(r)&&Object.values(r).every(str)&&r.period&&r.code
 if(!rows(batches,b=>b&&str(b.id)&&b.id&&[0,1,2].includes(b.kind)&&[b.name,b.sheet,b.date,b.time].every(str)&&Number.isSafeInteger(b.count)&&b.count>=0&&Array.isArray(b.records)&&b.records.every(record)&&b.records.length===(b.kind===0?0:b.count)))throw Error('导入批次无效或重复')
 if(!rows(reports,r=>r&&str(r.month)&&iso(r.month+'-01')&&str(r.time)&&str(r.text)&&(r.auto===undefined||typeof r.auto==='boolean'),'month'))throw Error('月报记录无效或重复')
 return JSON.stringify({data:v.data,draft:v.draft??null,members,projects,rules,batches,reports,...validateTools(v,rows,str,iso),...engineeringPart(v.engineering)})
}
function check(db){
 if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||![1,2,3].includes(db.prepare('pragma user_version').get().user_version))throw Error('文件损坏或版本不兼容')
 let rows=db.prepare('select * from desk').all()
 if(!rows.some(r=>r.k==='deskV1'))throw Error('未找到个人数据')
 for(let r of rows)if(r.k!=='personal'){const v=JSON.parse(rows16.read(db,r.k));validate(v);for(const d of v.docs||[])if(d.hash)bytesFor(db,r.k,d)}
 return rows
}
function compareRelease(a,b){
 const parts=v=>{
  const m=/^(\d+)\.(\d+)\.(\d+)(?:-beta\.(\d+))?$/.exec(v)
  if(!m)throw Error('无法识别数据库版本')
  return [+m[1],+m[2],+m[3],m[4]?+m[4]:Number.MAX_SAFE_INTEGER]
 }
 const x=parts(a),y=parts(b)
 return x.map((v,i)=>v-y[i]).find(Boolean)||0
}
const auditKind={projects:'工程项目',projectSuppliers:'项目供应商',payments:'付款',payables:'应付',contracts:'合同',documents:'工程资料',progress:'进度',suppliers:'供应商',assets:'资产',assetChanges:'资产变更',cip:'在建工程',transfers:'转固',allocations:'逐笔核销'}
const RESTORE_ENTITIES=['projects','suppliers','projectSuppliers','contracts','documents','payments','payables','progress','cip','transfers','assets','assetChanges']
function fieldDiff(a,b){
 const out=[],keys=new Set([...Object.keys(a||{}),...Object.keys(b||{})])
 for(const k of keys){
  const x=a?.[k],y=b?.[k]
  if(JSON.stringify(x)===JSON.stringify(y))continue
  out.push({field:k,before:x===undefined?null:x,after:y===undefined?null:y})
 }
 return out
}
class Store{
 constructor(root,version=require('./package.json').version){
 this.dir=path.join(root,'backups');fs.mkdirSync(this.dir,{recursive:true})
 this.snaps=new Snapshots(this.dir)
 const file=path.join(root,'accounting.sqlite'),fresh=!fs.existsSync(file)
 if(fresh&&this.list().length)throw Error('数据库缺失，已保留备份，请先检查数据目录')
 this.dbPath=file;const db=this.db=new DatabaseSync(file)
 try{
 db.exec('PRAGMA busy_timeout=350; PRAGMA synchronous=FULL')
 if(fresh)db.exec(`BEGIN;CREATE TABLE desk(k TEXT PRIMARY KEY,v TEXT NOT NULL);INSERT INTO desk VALUES('deskV1','{"data":[],"draft":null}'),('personal','1');PRAGMA user_version=1;COMMIT`)
 check(db)
 const schemaVersion=db.prepare('pragma user_version').get().user_version
 const legacy=schemaVersion===1
 const previous=schemaVersion===3?db.prepare('SELECT version FROM desk_release WHERE id=1').get()?.version:null
 if(schemaVersion===3&&!previous)throw Error('数据库版本记录缺失')
 if(previous&&compareRelease(previous,version)>0)throw Error('数据库由较新版本创建，请升级客户端')
 const changed=previous!==version
 let beforeBoot=null
 if(!fresh)try{beforeBoot=Baseline.snapshot(JSON.parse(rows16.read(db,'deskV1')||'{}'))}catch{beforeBoot=null}
 if(!fresh&&changed)this.copy('upgrade')
 if(db.prepare('PRAGMA journal_mode=WAL').get().journal_mode!=='wal')throw Error('无法启用并发保护，请检查本地数据目录')
 db.exec('PRAGMA synchronous=FULL; PRAGMA wal_autocheckpoint=1000')
 db.exec('BEGIN IMMEDIATE')
 db.exec('CREATE TABLE IF NOT EXISTS vault(space TEXT, hash TEXT, content BLOB NOT NULL, PRIMARY KEY(space,hash))')
 if(legacy)rows16.migrate(db,validate)
 audit.init(db)
 db.exec('CREATE TABLE IF NOT EXISTS period_lock(period TEXT PRIMARY KEY, reason TEXT NOT NULL, stamp TEXT NOT NULL)')
 if(changed){
  db.exec('CREATE TABLE IF NOT EXISTS desk_release(id INTEGER PRIMARY KEY CHECK(id=1), version TEXT NOT NULL)')
  db.prepare('INSERT OR REPLACE INTO desk_release VALUES(1,?)').run(version)
  db.exec('PRAGMA user_version=3')
  check(db)
 }
 db.exec('COMMIT')
 this.lastUpgrade=null
 if(!fresh&&changed&&beforeBoot){
  try{
   const after=Baseline.snapshot(JSON.parse(this.get('deskV1')||'{}'))
   const d=Baseline.diff(beforeBoot,after)
   this.lastUpgrade={from:previous||'legacy',to:version,diff:d}
   if(d.hasChanges)try{this.event('deskV1','版本升级比对',{from:previous||'legacy',to:version,changes:d.changes.slice(0,30)})}catch{}
  }catch{}
 }
 }catch(e){
  try{if(db.isTransaction)db.exec('ROLLBACK')}finally{db.close()}
  throw e
 }
 }
 get(k){return rows16.read(this.db,k)}
 batchStamp(k){
  if(!['deskV1','exampleV1'].includes(k))throw Error('无效空间')
  const h=require('node:crypto').createHash('sha256').update(k)
  for(const row of this.db.prepare('SELECT rid,body FROM batches WHERE space=? ORDER BY rid').iterate(k))h.update(JSON.stringify(row))
  return h.digest('hex')
 }
 reviewHash(k,baseline,raw){
  return hashFile(JSON.stringify([k,hashFile(baseline),hashFile(raw)]))
 }
 expand(k,packet,previous){
  if(typeof packet==='string')return packet
  if(!packet||typeof packet.body!=='string'||packet.stamp!==this.batchStamp(k))throw Error('历史批次已变化，请重新载入再提交')
  const next=JSON.parse(packet.body),prior=new Map((previous.batches||[]).map(b=>[b.id,b]))
  for(const b of next.batches||[]){
   if(b.records!==null)continue
   const old=prior.get(b.id)
   if(!old||b.kind!==old.kind||b.count!==old.count)throw Error('历史批次引用无效')
   b.records=old.records
  }
  return JSON.stringify(next)
 }
 file(k,id){
  if(!['deskV1','exampleV1'].includes(k))throw Error('无效空间')
  const d=JSON.parse(this.get(k)).docs.find(x=>x.id===id)
  if(!d?.hash)throw Error('未找到文件')
  return {ext:extension(d.filename),bytes:bytesFor(this.db,k,d)}
 }
 businessJSON(){return portable(this.db,'deskV1')}
 *exportParts(){
  const db=this.db,own=!db.isTransaction
  if(own)db.exec('BEGIN')
  try{
   yield* audit.stream(db,rows16.exportFields(db,'deskV1',d=>bytesFor(db,'deskV1',d).toString('base64')))
  }finally{if(own)db.exec('ROLLBACK')}
 }
 exportJSON(){return audit.archive(this.db,this.businessJSON())}
 event(space,operation,details){
  if(!['deskV1','exampleV1'].includes(space))return
  audit.start(this.db,space,operation).log('操作记录',operation,null,details)
 }
 inspection(space){
  try{gate.validate(JSON.parse(this.get(space)));return ''}
  catch(e){return e.message}
 }
 history(space,query){return audit.list(this.db,space,query)}
 retryWrite(fn){
  for(let i=0;;i++){
   try{return fn()}catch(e){
    // Only retry an uncommitted operation that has fully rolled back.
    if(i>=2||this.db.isTransaction||![5,6].includes(e.errcode&255))throw e
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,25*(i+1))
   }
  }
 }
 set(k,v,source='日常保存',restore,evidence){
  try{return this.retryWrite(()=>this.writeChecked(k,v,source,restore,evidence))}
  catch(err){try{this.event(k,'写入失败',{operation:source,reason:err.message.slice(0,180)})}catch{}throw err}
 }
 writeChecked(k,v,source,restore,evidence){
  let baseline,prev
  const compact=!restore&&typeof v?.body==="string"
  if(!restore&&v&&typeof v==='object'&&typeof v.body==='string'){
   baseline=this.get(k)||'{}';prev=JSON.parse(baseline)
   v=this.expand(k,v,prev)
  }
  if(!['deskV1','exampleV1','personal'].includes(k)||typeof v!=='string')throw Error('无效数据')
  const db=this.db
  if(k==='personal')return void db.prepare('insert or replace into desk values(?,?)').run(k,v)
  if(v.length>1000000&&free(this.dir)<Buffer.byteLength(v)*3+33554432)throw Error('磁盘空间不足，已阻止大批量写入')
  const {meta,docs,blobs}=decodeCollection(v)
  const next=JSON.parse(meta)
  baseline??=this.get(k)||'{}';prev??=JSON.parse(baseline)
  if(evidence?.reviewHash&&this.reviewHash(k,baseline,v)!==evidence.reviewHash)throw Error('复核后数据发生变化，请重新核对')
  const locked=k==='deskV1'?this.lockedPeriods():[]
  if(restore&&locked.length)gate.checkLocked(next,prev,locked)
  gate.validate(next,restore?{}:prev,restore?[]:locked)
  const review=this.review&&k==='deskV1'?gate.changes(next,prev,source):[]
  let reviewEvidence=null
  if(review.length){
   const groups=Rules.reviewGroups(review)
   const reviewed=!!evidence?.reviewHash&&!!evidence.reason?.trim()&&evidence.reviewedCount===groups.reduce((n,g)=>n+g.lines.length,0)
   const decision=this.review(review,source,reviewed)
   if(decision!==true&&!(decision&&decision.ok===true))throw Error('已取消人工复核，原数据未变')
   if(Rules.evidenceRequired(review)||reviewed){
    const base=decision&&typeof decision==='object'?decision:{}
    const supplied=evidence&&typeof evidence==='object'?evidence:{}
    const reason=String(supplied.reason??base.reason??restore?.reason??'').trim()
    if(!reason)throw Error('复核预警需填写复核依据，原数据未变')
    const warn=review.filter(x=>x.startsWith('复核预警 · ')),types=[],ids=[]
    for(const line of warn){
     const parts=line.split(' · ')
     if(parts[1]&&!types.includes(parts[1]))types.push(parts[1])
     const tail=(parts.at(-1)||'').split(' / ').map(x=>x.trim()).filter(Boolean)
     for(const id of tail)if(!ids.includes(id))ids.push(id)
    }
    reviewEvidence={warningType:types.length?types:['疑似重复'],checked:groups.flatMap(g=>g.lines),categories:[...new Set(groups.map(g=>g.category))],recordIds:supplied.recordIds||base.recordIds||ids,reason,voucherRef:String(supplied.voucherRef??base.voucherRef??'').trim(),reviewedAt:new Date().toISOString()}
   }
  }
  db.exec('BEGIN IMMEDIATE')
  try{
   if(k==='deskV1'&&JSON.stringify(locked)!==JSON.stringify(this.lockedPeriods()))throw Error('会计期间锁定状态已变化，请重新复核')
   if(!restore&&(this.get(k)||'{}')!==baseline)throw Error('复核期间数据已变化，请重新核对')
   if(restore && (!restore.currentHash||hashFile(this.get(k))!==restore.currentHash))throw Error('当前数据已变化，请重新预检')
   const old=db.prepare('SELECT hash,length(content) AS size FROM vault WHERE space=?').all(k)
   const keep=new Set()
   for(const d of docs)if(d.hash){
    if(!keep.has(d.hash)){
     if(blobs.has(d.hash))db.prepare('INSERT OR REPLACE INTO vault VALUES(?,?,?)').run(k,d.hash,blobs.get(d.hash))
     else if(!old.some(f=>f.hash===d.hash&&f.size===d.size))throw Error('归档文件缺失，请使用完整备份：'+d.filename)
    }
    keep.add(d.hash)
   }
   for(const f of old)if(!keep.has(f.hash))db.prepare('DELETE FROM vault WHERE space=? AND hash=?').run(k,f.hash)
   const previousEng=prev.engineering||{},eng=next.engineering||{}
   const allocations=new Map((eng.allocations||[]).map(x=>[x.id,x]))
   if(!restore)for(const x of previousEng.allocations||[]){
    const y=allocations.get(x.id)
    if(!y||x.voided&&JSON.stringify(x)!==JSON.stringify(y)||Object.keys(x).some(field=>y[field]!==x[field]))throw Error('请通过撤销核销填写原因，不能直接覆盖或删除核销')
   }
   if(restore)audit.merge(db,restore.trail)
   const journal=audit.start(db,k,source)
   if(review.length)journal.log('人工复核',source,null,{result:'本人确认',count:review.length,digest:hashFile(meta),summary:review.slice(0,5),...(reviewEvidence?{reason:reviewEvidence.reason,evidence:reviewEvidence}:{})})
   if(restore)journal.log('恢复依据',restore.file,null,{file:restore.file,hash:restore.hash,reason:restore.reason,oldCount:previousEng.allocations?.length||0,newCount:allocations.size,history:!!restore.trail})
   rows16.sync(db,k,meta,journal)
   if(source==='表格导入'||source==='双表导入'){
    const prior=new Set((prev.batches||[]).map(b=>b.id))
    for(const b of next.batches.filter(x=>!prior.has(x.id))){
     const expected=b.kind?b.records:next.data.filter(t=>t.batchId===b.id)
     if(expected.length!==b.count)throw Error('导入条数不一致，整批回滚')
     if(b.kind){
      let pos=0
      for(const r of db.prepare('SELECT pos,body FROM ledger WHERE space=? AND batch=? ORDER BY pos').iterate(k,b.id)){
       if(r.pos!==pos||r.body!==JSON.stringify(expected[pos++]))throw Error('入库明细不一致，整批回滚')
      }
      if(pos!==b.count)throw Error('入库条数不一致，整批回滚')
     }else{
      const task=db.prepare('SELECT body FROM tasks WHERE space=? AND rid=?')
      for(const t of expected)if(task.get(k,t.id)?.body!==JSON.stringify(t))throw Error('入库事项不一致，整批回滚')
     }
    }
   }
   const stamp=compact?this.batchStamp(k):undefined
   db.exec('COMMIT')
   return stamp
  }catch(e){rows16.rollback(db,e)}
 }
 lockedPeriods(){return this.db.prepare('SELECT period FROM period_lock ORDER BY period').all().map(r=>r.period)}
 periodLockInfo(){return this.db.prepare('SELECT period,reason,stamp FROM period_lock ORDER BY period').all()}
 lockPeriod(period,reason='结账锁定'){
  if(!PERIOD.test(period))throw Error('会计期间格式应为 YYYY-MM')
  if(typeof reason!=='string'||!reason.trim())throw Error('请填写锁定原因')
  const cur=JSON.parse(this.get('deskV1')||'{}')
  gate.validate(cur)
  const rec=Finance.reconcile(cur.engineering||{},cur)
  if(!rec.ok)throw Error('财务对账存在 '+rec.summary.failedCount+' 项差异，不能锁定会计期间')
  this.db.prepare('INSERT OR REPLACE INTO period_lock VALUES(?,?,?)').run(period,reason.trim().slice(0,200),new Date().toISOString())
  try{this.event('deskV1','锁定会计期间',{period,reason:reason.trim().slice(0,200)})}catch{}
  return this.periodLockInfo()
 }
 unlockPeriod(period,reason){
  if(!PERIOD.test(period))throw Error('会计期间格式应为 YYYY-MM')
  if(!this.db.prepare('SELECT 1 FROM period_lock WHERE period=?').get(period))throw Error('该会计期间未锁定')
  if(typeof reason!=='string'||!reason.trim())throw Error('解锁会计期间必须填写原因')
  this.copy('before')
  this.db.prepare('DELETE FROM period_lock WHERE period=?').run(period)
  try{this.event('deskV1','解锁会计期间',{period,reason:reason.trim().slice(0,300)})}catch{}
  return this.periodLockInfo()
 }
 reconcile(){const rec=JSON.parse(this.get('deskV1')||'{}');return Finance.reconcile(rec.engineering||{},rec)}
 recordHistory(entity,id){
  if(!auditKind[entity])throw Error('不支持查看该类型历史')
  if(typeof id!=='string'||!id.trim())throw Error('请填写记录编号')
  const rows=this.db.prepare("SELECT seq,stamp,actor,source,action,prior,current FROM audit WHERE space='deskV1' AND rid=? AND kind=? ORDER BY seq").all(id.trim(),auditKind[entity])
  return rows.map(r=>{
   const before=r.prior?JSON.parse(r.prior):null,after=r.current?JSON.parse(r.current):null
   return {seq:r.seq,stamp:r.stamp,actor:r.actor,source:r.source,action:r.action,before,after,diff:fieldDiff(before,after)}
  })
 }
 restoreRecord(entity,id,seq,which,reason){
  if(!RESTORE_ENTITIES.includes(entity))throw Error('该类型记录不允许单条恢复')
  if(typeof reason!=='string'||!reason.trim())throw Error('单条记录恢复必须填写原因')
  if(!['before','after'].includes(which))throw Error('历史版本方向无效')
  const row=this.db.prepare("SELECT prior,current FROM audit WHERE space='deskV1' AND seq=? AND rid=? AND kind=?").get(Number(seq),id,auditKind[entity])
  if(!row)throw Error('找不到该历史版本')
  const target=JSON.parse(which==='before'?row.prior:row.current)
  if(!target||typeof target!=='object')throw Error('该历史版本没有可恢复的记录')
  const cur=JSON.parse(this.get('deskV1')||'{}')
  const list=Array.isArray(cur.engineering?.[entity])?cur.engineering[entity]:[]
  const index=list.findIndex(r=>r.id===id),current=index>=0?list[index]:null
  if(current&&JSON.stringify(current)===JSON.stringify(target))throw Error('当前记录与该历史版本一致')
  const locked=this.lockedPeriods(),p1=current?gate.periodOf(entity,current):'',p2=gate.periodOf(entity,target)
  if((p1&&locked.includes(p1))||(p2&&locked.includes(p2)))throw Error('会计期间 '+(p1&&locked.includes(p1)?p1:p2)+' 已锁定，不能恢复该记录')
  const next=JSON.parse(JSON.stringify(cur))
  next.engineering=next.engineering||{}
  if(!Array.isArray(next.engineering[entity]))next.engineering[entity]=[]
  if(index>=0)next.engineering[entity][index]=target
  else next.engineering[entity].unshift(target)
  gate.validate(next,cur,locked)
  Finance.check(next.engineering,cur.engineering||{})
  this.copy('before')
  this.set('deskV1',JSON.stringify(next),'单条记录恢复',undefined,{reason:'单条记录恢复：'+reason.trim().slice(0,240)})
  try{this.event('deskV1','单条记录恢复',{entity,id,seq:Number(seq),which,reason:reason.trim().slice(0,300)})}catch{}
  return target
 }
 list(){return this.snaps.list().concat(fs.readdirSync(this.dir).filter(n=>re.test(n)).map(name=>({name,type:name.match(re)[1],time:Number(name.match(re)[2])}))).sort((a,b)=>b.time-a.time)}
 copy(type,time=Date.now()){
 if(!['before','upgrade','manual'].includes(type))throw Error('无效备份类型')
 if(free(this.dir)<this.imageBytes()+1048576)throw Error('空间不足，无法创建完整备份')
 while(fs.existsSync(path.join(this.dir,type+'-'+time+'.sqlite')))time++
 const dest=path.join(this.dir,type+'-'+time+'.sqlite')
 this.withImage(tmp=>{
  if(fs.existsSync(dest))throw Error('备份已存在')
  fs.renameSync(tmp,dest)
 })
 }
 imageBytes(){
  return this.db.prepare('PRAGMA page_count').get().page_count*this.db.prepare('PRAGMA page_size').get().page_size
 }
 // WAL can contain committed pages not yet present in the main database file.
 withImage(use){
  const tmp=path.join(this.dir,require('node:crypto').randomUUID()+'.image.tmp')
  try{
   this.db.prepare('VACUUM INTO ?').run(tmp)
   const test=new DatabaseSync(tmp,{readOnly:true})
   try{check(test)}finally{test.close()}
   use(tmp)
  }finally{fs.rmSync(tmp,{force:true})}
 }
 snapshot(types,time){
  if(free(this.dir)<this.imageBytes()*2+16777216)throw Error('空间不足，保留现有快照')
  this.withImage(tmp=>this.snaps.create(tmp,types,time))
 }
 dueTypes(time=Date.now()){
  const items=this.snaps.list(),d=new Date(time)
  const start=new Date(d.getFullYear(),d.getMonth(),d.getDate())
  const week=new Date(+start);week.setDate(week.getDate()-(week.getDay()+6)%7)
  const cut={hour:time-3600000+1,day:+start,week:+week,month:+new Date(d.getFullYear(),d.getMonth(),1)}
  const types=Object.keys(cut).filter(k=>!items.some(x=>x.type===k&&x.time>=cut[k]))
  return types
 }
 tick(time=Date.now()){
  const types=this.dueTypes(time)
  if(types.length)this.snapshot(types,time)
 }
 checkpoint(){
  let time=Date.now()
  while(fs.existsSync(this.snaps.entry('operation-'+time+'.snap')))time++
  this.snapshot(['operation'],time)
 }
 retention(cfg,token,commit=false){
  const s=this.snaps,old=s.cfg
  let preview
  try{
   s.cfg=require('./snapshots.cjs').settings(cfg)
   const a=s.plan()
   preview={count:a.remove.length,release:a.release,over:a.over,token:hashFile(JSON.stringify([s.cfg,a.remove,a.blocks]))}
  }finally{s.cfg=old}
  if(!commit)return preview
  if(token!==preview.token)throw Error('快照已变化，请重新预览')
  s.configure(cfg);s.clean()
 }
 health(){
  check(this.db)
  gate.validate(JSON.parse(this.get('deskV1')))
  const rec=this.reconcile()
  if(!rec.ok){const first=rec.discrepancies.find(d=>d.severity==='error');throw Error('财务对账失败 '+rec.summary.failedCount+' 项'+(first?' · '+first.message+' · '+first.recordId:''))}
  const list=this.snaps.list()
  const checked=new Set()
  for(const {name} of list)for(const id of this.snaps.manifest(name)){
   if(!checked.has(id)){this.snaps.chunk(id);checked.add(id)}
  }
  for(const {name} of this.list().filter(x=>x.name.endsWith('.sqlite'))){
   let copy
   try{
    copy=new DatabaseSync(path.join(this.dir,name),{readOnly:true})
    check(copy)
    if(!copy.prepare("select 1 from sqlite_master where type='table' and name='desk'").get())throw Error('无效备份')
   }catch(err){throw Error('完整备份损坏或不可用 '+name+' · '+err.message)}
   finally{copy?.close()}
  }
  return list.length
 }
 stats(){
  const s=this.snaps,p=s.plan()
  const full=this.list().filter(a=>a.name.endsWith('.sqlite')).reduce((n,a)=>n+fs.statSync(path.join(this.dir,a.name)).size,0)
  return {db:fs.statSync(this.dbPath).size+(fs.statSync(this.dbPath+'-wal',{throwIfNoEntry:false})?.size||0),auto:p.total,full,free:free(this.dir),config:s.cfg,release:p.release,count:p.remove.length,over:p.over}
 }
 reportOnly(k,{entry,expected}){
  if(!['deskV1','exampleV1'].includes(k)||!entry||Object.keys(entry).some(x=>!['month','time','text'].includes(x)))throw Error('无效月报')
  validate({data:[],reports:[entry]})
  return this.retryWrite(()=>{
   const db=this.db,m=entry.month
   db.exec('BEGIN IMMEDIATE')
   try{
    const meta=db.prepare("SELECT json_extract(v,'$.orders.reports') ids FROM desk WHERE k=?").get(k)
    if(!meta)throw Error('工作空间尚未初始化')
    const ids=JSON.parse(meta.ids)
    const old=JSON.parse(db.prepare('SELECT body FROM reports WHERE space=? AND rid=?').get(k,m)?.body||'null')
    if(ids.includes(m)!==!!old||JSON.stringify(old)!==JSON.stringify(expected))throw Error('月报已变化，请保留正文后重新载入')
    audit.start(db,k,'月报编辑').log('reports',m,old,entry)
    db.prepare('INSERT OR REPLACE INTO reports VALUES(?,?,?)').run(k,m,JSON.stringify(entry))
    if(ids[0]!==m)db.prepare("UPDATE desk SET v=json_set(v,'$.orders.reports',json(?)) WHERE k=?").run(JSON.stringify([m,...ids.filter(x=>x!==m)]),k)
    db.exec('COMMIT')
    return true
   }catch(e){rows16.rollback(db,e)}
  })
 }
 draftOnly(k,draft){
  if(!['deskV1','exampleV1'].includes(k))throw Error('无效空间')
  validate({data:[],draft})
  if(!this.retryWrite(()=>this.db.prepare("update desk set v=json_set(v,'$.draft',json(?)) where k=?").run(JSON.stringify(draft),k).changes))throw Error('找不到工作空间')
 }
 backupData(name){
 if(!this.list().some(r=>r.name===name))throw Error('找不到备份')
 const snap=name.endsWith('.snap')
 const src=path.join(this.dir,snap?require('node:crypto').randomUUID()+'.tmp':name)
 let value,db
 try{
  if(snap)this.snaps.restore(name,src)
  db=new DatabaseSync(src,{readOnly:true});check(db);value=portable(db,'deskV1')
 }finally{db?.close();if(snap)fs.rmSync(src,{force:true})}
 return value
 }
 recover(name,reason){
 this.replace(this.backupData(name),"备份恢复",name,reason)
 }
 preview(value){
 const input=JSON.parse(value)
 audit.inspect(input)
 const {docs,blobs}=decodeCollection(value)
 gate.validate(input)
 for(const d of docs)if(d.hash&&!blobs.has(d.hash)){
  try{bytesFor(this.db,'deskV1',d)}catch{throw Error('归档附件缺失或损坏：'+d.filename)}
 }
 const summarize=record=>{
  const e=record.engineering
  const voucher=(record.batches||[]).filter(b=>b.kind===1).reduce((n,b)=>n+b.records.length,0)
  const rows=Object.values(e||{}).reduce((n,a)=>n+(Array.isArray(a)?a.length:0),0)
  const prefix='事项 '+(record.data||[]).length+' 条 · 草稿 '+(record.draft?1:0)+' 条 · 凭证明细 '+voucher+' 行 · 工程记录 '+rows+' 条 · 附件 '+(record.docs||[]).filter(d=>d.hash||d.payload).length+' 份 · '

  const totals=new Map()
  for(const a of e?.allocations||[])if(!a.voided)totals.set(a.currency,(totals.get(a.currency)||0n)+BigInt(a.cents))
  return prefix+(e?.payables?.length||0)+' 笔应付，'+(e?.allocations||[]).filter(a=>!a.voided).length+' 笔有效核销 · '+([...totals].map(([c,n])=>c+' '+require('./aoa.js').fmt(n*100000000n)).join(' / ')||'无核销')
 }
 const current=this.get('deskV1')
 const previous=JSON.parse(current),losses=[]
 gate.checkLocked(input,previous,this.lockedPeriods())
 const labels={projects:'项目',contracts:'合同',payments:'付款',payables:'应付',progress:'进度',cip:'在建工程',assets:'资产',transfers:'转固',allocations:'核销',suppliers:'供应商',projectSuppliers:'项目供应商',documents:'工程资料',assetChanges:'资产变更'}
 for(const [key,label] of Object.entries(labels)){
  const count=previous.engineering?.[key]?.length||0
  if(count&&!input.engineering?.[key]?.length)losses.push(label+' '+count+' 条')
 }
 return {losses,hash:hashFile(value),currentHash:hashFile(current),before:summarize(previous),after:summarize(input),logs:input.auditTrail?.logs?.length||0,
  baselineDiff:Baseline.diff(Baseline.snapshot(previous),Baseline.snapshot(input))}

 }
 replace(value,source='完整导入',file='JSON',reason='手动恢复',expected){
 let trail,plan
 try{
  plan=this.preview(value)
  if(expected&&(expected.hash!==plan.hash||expected.currentHash!==plan.currentHash))throw Error('备份或当前数据已变化，请重新预检')
  trail=audit.inspect(JSON.parse(value));this.copy('before')
 }
 catch(e){try{this.event('deskV1','恢复失败',{file,reason:e.message.slice(0,150)})}catch{}throw e}
 this.set('deskV1',value,source,{trail,file,reason,hash:plan.hash,currentHash:plan.currentHash})
 }
}
module.exports=Store
