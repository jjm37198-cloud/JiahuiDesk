'use strict'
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
    const id=key(r.company,r.period,r.voucher,norm(r.line).replace(/^0+(?=\d+$)/,''))
    if(ids.has(id))fail('凭证行号重复')
    ids.add(id)
    if(!!d===!!c)fail('凭证借贷方向异常')
    const group=key(r.company,r.period,r.voucher,r.currency)
    sums.set(group,(sums.get(group)||0n)+d-c)
   }else{
    const id=key(r.company,r.period,r.code,r.currency,r.dept,r.partner,r.aux)
    if(ids.has(id))fail('科目余额重复')
    ids.add(id)
    if(['opening','debit','credit','closing'].some(k=>!norm(r[k])))fail('余额表须填期初、借方、贷方及期末，零值请填 0')
    if(Finance.signed(r.opening)+d-c!==Finance.signed(r.closing))fail('余额不平，请按借正贷负提供余额')
   }
  }
 }
 for(const [k,n] of sums)if(n)throw Error('凭证借贷不平 '+k)
 for(const [b,l] of pairs.values()){
  if(!b||!l||b.end!==l.end||b.revision!==l.revision)throw Error('双表缺失或期间、版本不一致')
  const id=key(b.end,b.revision)
  if(versions.has(id))throw Error('双表版本重复')
  versions.add(id)
  for(const [i,batch] of [b,l].entries())for(const r of batch.records){
   if(r.period!==b.end)throw Error('双表期间不符')
   Angola.verify(r,i)
   const raw=JSON.parse(r.source)
   if(r.closeDir!==raw[i?19:25]||!i&&r.openDir!==raw[18])throw Error('余额方向与原表不符')
   if(i){
    const date=r.period.slice(0,4)+'-'+String(raw[1]).padStart(2,'0')+'-'+String(raw[2]).padStart(2,'0')
    const opening=/^(期初余额|年初余额|上年结转|期初|年初结转)$/.test(raw[10])
    if(r.date!==(opening?'':date)||!opening&&(!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||date.slice(0,7)>b.end)||r.voucher!==(raw[13]||'')||r.summary!==(raw[10]||''))throw Error('明细日期、摘要或凭证与原表不符')
   }
  }
  const issues=[]
  if(Angola.reconcile(b.records,l.records,issues).some(r=>r[4]!=='一致')||issues.length)throw Error(b.end+' 双表存在未结差异，请人工复核')
 }
}
function validate(next,previous={}){
 Finance.check(next.engineering||{},previous.engineering||{})
 for(const r of next.engineering?.progress||[]){
  if(r.confirmStatus==='已确认'&&(!r.confirmBy?.trim()||!r.confirmDate))throw Error('已确认进度缺少复核人或日期')
  for(const [amount,base,book] of [['planAmount','planAmountAOA'],['actualAmount','actualAmountAOA'],['bookAmount','bookAmountAOA',true]]){
   if(r[amount]==null&&r[base]==null)continue
   const currency=book?r.bookCurrency:r.currency,fxRate=book?r.bookFxRate:r.fxRate
   Finance.amounts({amount:r[amount]??0,currency,fxRate})
   const product=Finance.fixed(r[amount]??0)*Finance.fixed(fxRate||1,10)
   const total=(product+500000000000n)/1000000000000n*100n
   if(r[base]!=null&&Finance.fixed(r[base])!==total)throw Error('进度折算金额与原币、汇率不符，请人工复核')
  }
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
 const lines=[]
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
module.exports={validate,changes,ledgers}
