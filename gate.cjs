'use strict'
const Input=require('./input.js')
const Rules=require('./rules.cjs')
const Finance=require('./finance.js'), Angola=require('./aoa.js')
const norm=v=>String(v??'').normalize('NFKC').trim().toLowerCase()
const key=(...v)=>JSON.stringify(v.map(norm))
const currencies=['CNY','USD','EUR','AOA']
const period=/^(19|20|21)\d\d-(0[1-9]|1[012])$/
function ledgers(batches=[]){
 const sums=new Map(),ids=new Set(),pairs=new Map(),versions=new Set()
 for(const b of batches){
  if(b.aoa!==undefined&&typeof b.aoa!=='boolean')throw Error('双表标记无效')
  if(b.aoa){
   if(![1,2].includes(b.kind)||!b.records.length||typeof b.group!=='string'||!b.group.trim()||!period.test(b.end)||!Number.isSafeInteger(b.revision)||b.revision<1)throw Error('双表批次信息缺失')
   Angola.range(Angola.startOf(b),b.end)
   if(b.layout&&b.manual)throw Error('双表来源冲突')
   if(b.manual){
    const m=b.manual
    if(m.start!==b.start||m.end!==b.end||m.confirmed!==true||m.base!=='AOA')throw Error('无表头复核信息无效')
    Angola.checkMap(2-b.kind,m.columns)
   }
   const pair=pairs.get(b.group)||[]
   if(pair[2-b.kind])throw Error('重复的双表批次')
   pair[2-b.kind]=b;pairs.set(b.group,pair)
   continue
  }
  for(const [index,r] of b.records.entries()){
   const fail=m=>{throw Error(b.name+' · 第 '+(index+1)+' 条 · '+m+'，请人工复核')}
   if(!period.test(r.period)||!norm(r.code)||!norm(r.company))fail('核算主体、期间或科目无效')
   if(!currencies.includes(r.currency))fail('币种缺失或不支持')
   const d=Finance.signed(r.debit),c=Finance.signed(r.credit)
   if(b.kind===1){
    if(!norm(r.voucher)||!norm(r.line))fail('凭证字号或行号缺失')
    if(r.voucherDate&&(!/^\d{4}-\d\d-\d\d$/.test(r.voucherDate)||r.voucherDate.slice(0,7)!==r.period||!Number.isFinite(Date.parse(r.voucherDate))||new Date(r.voucherDate).toISOString().slice(0,10)!==r.voucherDate))fail('凭证日期与期间不符')
    const id=Input.ledgerKey(r,1)
    if(ids.has(id))fail('凭证行号重复')
    ids.add(id)
    if(!!d===!!c)fail('凭证借贷方向异常')
    const group=key(r.company,r.period,r.voucher,r.currency)
    sums.set(group,(sums.get(group)||0n)+d-c)
   }else{
    const id=Input.ledgerKey(r,2)
    if(ids.has(id))fail('科目余额重复')
    ids.add(id)
    if(['opening','debit','credit','closing'].some(k=>!norm(r[k])))fail('余额表须填期初、借方、贷方及期末，零值请填 0')
    if(Finance.signed(r.opening)+d-c!==Finance.signed(r.closing))fail('余额不平，请按借正贷负提供余额')
   }
  }
 }
 for(const [k,n] of sums)if(n)throw Error('凭证借贷不平 '+k)
 for(const [b,l] of pairs.values()){
  if(!b||!l||b.end!==l.end||Angola.startOf(b)!==Angola.startOf(l)||b.revision!==l.revision)throw Error('双表缺失或期间、版本不一致')
  const id=key(b.end,b.revision)
  if(versions.has(id))throw Error('双表版本重复')
  versions.add(id)
  for(const [i,batch] of [b,l].entries())for(const r of batch.records){
   if(r.period!==b.end)throw Error('双表期间不符')
   Angola.verify(r,i)
   const raw=JSON.parse(r.source)
   if(batch.manual){
    const original=JSON.parse(r.original)
    if(!Array.isArray(original)||JSON.stringify(Angola.manualRow(original,i,batch.manual))!==r.source)throw Error('原始列与手工匹配不符')
   }else if(batch.layout){
    if(JSON.stringify(Angola.u9Row(JSON.parse(r.original),i,batch.layout))!==r.source)throw Error('U9 原始列与入库内容不符')
   }else if(r.original!==undefined)throw Error('缺少手工复核信息')
   if(r.closeDir!==raw[i?19:25]||!i&&r.openDir!==raw[18])throw Error('余额方向与原表不符')
   if(i){
    const opening=Angola.isOpening(raw[10])
    const date=opening?'':(batch.layout?Angola.monthDate:Angola.sourceDate)(raw,Angola.startOf(batch),batch.end)
    if(batch.layout&&(!opening&&!r.voucher||r.type!==(raw[11]||'')))throw Error('U9 凭证信息异常')
    if((r.carry||'')!==Angola.carryYear(raw,Angola.startOf(batch),batch.end))throw Error('年度结转年份不符')
    if(!!r.age!==opening||r.date!==date||r.voucher!==(raw[13]||'')||r.summary!==(raw[10]||''))throw Error('明细日期、摘要或凭证与原表不符')
   }
  }
  const issues=[]
  if(Angola.reconcile(b.records,l.records,issues).some(r=>r[4]!=='一致')||issues.length)throw Error(b.end+' 双表存在未结差异，请人工复核')
 }
}
function periodOf(k,r,ctx={}){
 const d=v=>typeof v==='string'&&/^\d{4}-\d{2}/.test(v)?v.slice(0,7):''
 if(k==='payments')return d(r.payDate)
 if(k==='payables')return d(r.dueDate)||d(r.confirmDate)
 if(k==='allocations')return d(r.created)||(ctx.payments?.get(r.paymentId)?d(ctx.payments.get(r.paymentId).payDate):'')||(ctx.payables?.get(r.billId)?d(ctx.payables.get(r.billId).confirmDate):'')||(ctx.payments?.get(r.paymentId)?d(ctx.payments.get(r.paymentId).payDate):'')
 if(k==='progress')return d(r.month)
 if(k==='cip')return d(r.occDate)
 if(k==='transfers')return d(r.transferDate)
 if(k==='assets')return d(r.transferDate)
 if(k==='assetChanges')return d(r.changeDate)
 if(k==='data')return period.test(r.period)&&(r.voucher||r.line||r.opening||r.closing||r.debit||r.credit)?r.period:''
 return ''
}
// Compare source facts as a multiset. Export period and physical row position may change.
function lockedHistory(next,previous,locked){
 const details=batches=>(batches||[]).filter(b=>b.aoa&&b.kind===1)
 const before=details(previous.batches),after=details(next.batches)
 const latest=(rows,month)=>rows.filter(b=>b.end>=month&&Angola.startOf(b)<=month)
  .sort((a,b)=>b.end.localeCompare(a.end)||b.revision-a.revision)[0]
 const oldById=new Map(before.map(b=>[b.id,b]))
 for(const month of locked){
  const prior=latest(before,month),current=latest(after,month)
  const changed=after.filter(b=>b.end>=month&&Angola.startOf(b)<=month&&
    JSON.stringify(oldById.get(b.id))!==JSON.stringify(b))
  if(current?.id!==prior?.id)changed.push(current)
  if(!changed.length)continue
  const facts=batch=>{
   const out=[]
   for(const r of batch?.records||[]){
    if((r.date||(r.carry?r.carry+"-01":Angola.startOf(batch))).slice(0,7)!==month)continue
    out.push(JSON.stringify([r.date,r.code,r.vendor,r.currency,r.voucher,r.type,r.summary,
      r.dr,r.drBase,r.cr,r.crBase,r.closeDir,r.close,r.closeBase]))
   }
   return out.sort()
  }
  const base=facts(prior)
  for(const b of new Set(changed)){
   const rows=facts(b)
   if(rows.length!==base.length||rows.some((s,i)=>s!==base[i]))
    throw Error('会计期间 '+month+' 已锁定，累计明细与历史不符（原 '+base.length+' 行，本次 '+rows.length+' 行），请核对源表')
  }
 }
}
function checkLocked(next,previous={},locked=[]){
 if(!locked||!locked.length)return
 const set=new Set(locked),ent=next.engineering||{},prev=previous.engineering||{}
 const fail=(p,k,id)=>{throw Error('会计期间 '+p+' 已锁定，禁止新增、修改或删除该期间业务数据（'+(Input.labels[k]||k)+' '+(id||'')+'）')}
 const cmp=(k,a,b,ctx)=>{
  const old=new Map((a||[]).map(r=>[r.id,r])),seen=new Set()
  for(const r of b||[]){
   seen.add(r.id);const p=periodOf(k,r,ctx),prior=old.get(r.id),p0=prior?periodOf(k,prior,ctx):''
   if(prior&&JSON.stringify(prior)===JSON.stringify(r))continue
   if(p&&set.has(p))fail(p,k,r.id)
   if(p0&&set.has(p0))fail(p0,k,r.id)
  }
  for(const r of a||[]){const p=periodOf(k,r,ctx);if(p&&set.has(p)&&!seen.has(r.id))fail(p,k,r.id)}
 }
 const ctx={payments:new Map((ent.payments||[]).map(r=>[r.id,r])),payables:new Map((ent.payables||[]).map(r=>[r.id,r]))}
 for(const k of Object.keys(Input.labels))cmp(k,prev[k],ent[k],ctx)
 cmp('data',previous.data,next.data)
 // 批次一旦涉及锁定期间，新增、改动或删除该批次均需先解锁。
 lockedHistory(next,previous,locked)
 const oldB=new Map((previous.batches||[]).map(b=>[b.id,b])),seenB=new Set()
 for(const b of next.batches||[]){
  seenB.add(b.id);const rows=Array.isArray(b.records)?b.records:[]
  const p=rows.map(r=>r.period).find(x=>x&&set.has(x))
  const prior=oldB.get(b.id)
  const oldPeriod=prior?.records.find(r=>set.has(r.period))?.period
  if(oldPeriod&&JSON.stringify(prior)!==JSON.stringify(b))fail(oldPeriod,'batch',b.id)
  if(!p)continue
  if(!prior||JSON.stringify(prior)!==JSON.stringify(b))fail(p,'batch',b.id)
 }
 for(const b of previous.batches||[]){const p=(b.records||[]).map(r=>r.period).find(x=>x&&set.has(x));if(p&&!seenB.has(b.id))fail(p,'batch',b.id)}
}
function validate(next,previous={},locked=[]){
 if(locked?.length)checkLocked(next,previous,locked)
 Finance.check(next.engineering||{},previous.engineering||{})
 require('./allocations.cjs').validateAllocations(next.engineering||{})
 for(const k of Object.keys(Input.labels))for(const r of next.engineering?.[k]||[]){
  const result=Input.inspect(Finance,k,r)
  if(result.level==='error')throw Error(result.message+' · '+r.id)
 }
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
 const unchanged=same(next.batches,previous.batches)&&same(next.engineering,previous.engineering)
 if(!unchanged||!previous.data)ledgers(next.batches)
 const old=new Map((previous.data||[]).map(t=>[t.id,t]))

 for(const t of next.data){
  if(unchanged&&same(t,old.get(t.id)))continue
  if(!norm(t.title)||!norm(t.id))throw Error('事项标题或编号为空')
  for(const field of ['opening','debit','credit','closing'])if(t[field])Finance.signed(t[field])
  if(t.opening||t.debit||t.credit||t.closing){
   if(!currencies.includes(t.currency)||!period.test(t.period)||!norm(t.company)||!norm(t.code))throw Error('手工台账请补全币种、期间、主体与科目')
   if(t.opening||t.closing){
    if(!t.opening||!t.closing||Finance.signed(t.opening)+Finance.signed(t.debit)-Finance.signed(t.credit)!==Finance.signed(t.closing))throw Error('手工台账期初与期末不平')
   }
  }
  if(t.book||t.actual||t.diff){
   if(!t.book||!t.actual||!t.diff||Finance.signed(t.actual)-Finance.signed(t.book)!==Finance.signed(t.diff))throw Error(t.title+' · 账面、实际金额或差异不一致')
   if(!currencies.includes(t.currency))throw Error(t.title+' · 请明确核对币种')
   if(t.status==='已完成'&&Finance.signed(t.diff)&&!norm(t.reason))throw Error('请填写差异原因')
  }
 }
}
const financial=t=>t&&(t.book||t.opening||t.closing||t.debit||t.credit)
function changes(next,prev,source){
 const lines=Rules.warnings(next.engineering||{},prev.engineering||{}).concat(Input.duplicates(next.engineering||{},prev.engineering||{})).concat(Input.ledgerWarnings(next,prev))
 for(const k of ['batches','contracts','payments','payables','progress','allocations','cip','transfers','assets','assetChanges','data']){
  const list=v=>(['batches','data'].includes(k)?v[k]:v.engineering?.[k])||[]
  const a=list(prev),b=list(next)
  const old=new Map(a.map(x=>[x.id,x]))
  for(const x of b){
   const prior=old.get(x.id);old.delete(x.id)
   if(k==='data'&&![x,prior].some(financial))continue
   if(JSON.stringify(prior)===JSON.stringify(x))continue
   lines.push((prior?'修改 ':'新增 ')+describe(k,x))
  }
  for(const x of old.values())if(k!=='data'||financial(x))lines.push('删除 '+describe(k,x))
 }
 if(!lines.length&&/导入|恢复|清空|重置/.test(source))lines.push(source)
 return lines
}
function describe(k,x){
 if(k==='batches'){
  const groups=new Map()
  for(const row of x.records){
   const amount=x.aoa?Angola.money(x.kind===1?row.dr:row.close):Finance.signed(x.kind===1?row.debit:row.closing)*100000000n
   groups.set(row.currency,(groups.get(row.currency)||0n)+amount)
  }
  const totals=Array.from(groups,([cur,n])=>cur+' '+Angola.fmt(n)).join(' / ')
  return [x.name,x.sheet,x.count+' 行',x.kind?(x.kind===1?'借方合计 ':'期末净额 ')+totals:'工作事项'].join(' · ')
 }
 const label={contracts:'合同',payments:'付款',payables:'应付',progress:'进度',allocations:'核销',cip:'在建工程',transfers:'转固',assets:'资产',assetChanges:'资产变更',data:'核对事项'}[k]
 return [label,x.name||x.title||x.contractNo||x.id,x.currency,x.amount??x.actual??x.actualAmount??x.originalValue??x.closing??x.debit??x.credit,x.fxRate?'汇率 '+x.fxRate:'',x.contractId||(['payments','payables'].includes(k)?'无合同，待匹配':'')].filter(v=>v!=null&&v!=='').join(' ')
}
module.exports={validate,changes,ledgers,periodOf,checkLocked}
