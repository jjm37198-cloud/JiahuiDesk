'use strict'
// One source for the main window, the embedded engineering view and the SQLite gate.
const DataInput=(()=>{
 const present=x=>x!=null&&x!==''
 const norm=x=>String(x??'').normalize('NFKC').trim().toLowerCase()
 const labels={projects:'项目',suppliers:'供应商',projectSuppliers:'项目供应商',contracts:'合同',documents:'工程资料',payments:'付款',payables:'应付',progress:'进度',cip:'在建工程',assets:'资产',assetChanges:'资产变更',transfers:'转固',allocations:'核销'}
 const keys={projects:'parentId code name',suppliers:'code name',projectSuppliers:'projectId supplierId role',contracts:'projectId supplierId contractNo name',documents:'projectId category title',payments:'projectId supplierId contractId currency amount payDate invoiceNo',payables:'projectId supplierId contractId currency amount confirmDate invoiceNo',progress:'projectId stage taskName month',cip:'projectId category currency amount occDate contractId',assets:'cardNo',assetChanges:'cardNo changeDate changeType afterValue newCardNo',transfers:'cardNo',allocations:'billId paymentId cents'}
 const amountFields=new Set('amount amountAOA amountNet amountNetAOA budget bookAmount invoiceAmount planAmount planAmountNet actualAmount actualAmountNet planAmountAOA planNetAOA actualAmountAOA bookAmountNet bookAmountAOA originalValue accumulatedDepreciation beforeValue afterValue deltaDepreciation fxGainLoss'.split(' '))
 const rates=new Set('fxRate bookFxRate contractRate taxRate residualRate planPercent actualPercent bookPercent'.split(' '))
 function currency(v){
  const code=norm(v).toUpperCase()
  if(!code||['USD','AOA','EUR','CNY'].includes(code))return code
  const names={人民币:'CNY',RMB:'CNY',美元:'USD','US$':'USD',欧元:'EUR','€':'EUR',宽扎:'AOA',安哥拉宽扎:'AOA',KZ:'AOA'}
  if(!Object.hasOwn(names,code))throw Error('币种不明确，请人工复核 '+code)
  return names[code]
 }
 function date(v){
  const m=/^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})日?$/.exec(norm(v))
  if(!m)return null
  const iso=m[1]+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0')
  return Number.isFinite(Date.parse(iso))&&new Date(iso).toISOString().slice(0,10)===iso?iso:null
 }
 function month(v){
  const m=/^(\d{4})[-/.年](0?[1-9]|1[0-2])月?$/.exec(norm(v))
  if(!m)throw Error('进度月份错误，请使用 YYYY-MM')
  return m[1]+'-'+m[2].padStart(2,'0')
 }
 // Validate the original decimal before converting to a JS number. Never truncate a cent.
 function decimal(v,percent=false,digits=2){
  if(!['string','number'].includes(typeof v))throw Error('金额或比率格式不正确')
  let s=String(v).normalize('NFKC').trim()
  if(!/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?%?$/.test(s)||(!percent&&s.includes('%')))throw Error('金额或数字格式不明确：'+s.slice(0,36))
  s=s.replace(/[,%]/g,'').replace(/^\+/,'').replace(/^(-?)0+(?=\d)/,'$1')
  if(s.includes('.'))s=s.replace(/0+$/,'').replace(/\.$/,'')
  if((s.split('.')[1]||'').length>digits)throw Error('金额或比率精度超限，最多 '+digits+' 位小数')
  return s==='-0'?'0':s
 }
 function number(v,percent=false,digits=10){
  if(!present(v))return null
  const s=decimal(v,percent,digits),n=Number(s)
  if(!Number.isFinite(n)||Math.abs(n)>Number.MAX_SAFE_INTEGER||String(n)!==s)throw Error('金额或比率超出可准确保存的范围，请人工复核')
  return n
 }
 function currencyKey(k){return ['currency','invoiceCurrency','bookCurrency'].includes(k)}
 function normalize(raw){
  const r={...raw}
  for(const [k,v] of Object.entries(r)){
   if(!present(v))continue
   try{
    if(currencyKey(k))r[k]=currency(v)
    else if(amountFields.has(k))r[k]=number(v,false,2)
    else if(rates.has(k))r[k]=number(v,/Percent$|^(tax|residual)Rate$/.test(k))
    else if(k==='month')r[k]=month(v)
    else if(/Date$|^(planStart|planEnd|actualStart|actualEnd)$/.test(k)){
     r[k]=date(v);if(!r[k])throw Error('日期无效')
    }else if(typeof v==='string'&&!/Id$|^id$/.test(k))r[k]=v.trim()
   }catch(e){throw Error(k+' · '+e.message)}
  }
  return r
 }
 function fingerprint(k,r){
  const fields=keys[k].split(' ')
  if(k==='payments'&&!r.supplierId)fields.push('payee')
  return JSON.stringify(fields.map(f=>{
   const v=r[f];if(!present(v))return ''
   if(amountFields.has(f))return decimal(v)
   if(currencyKey(f))return currency(v)
   if(f.endsWith('Date'))return date(v)||norm(v)
   if(f==='month')return month(v)
   return norm(v)
  }))
 }
 function duplicates(db,previous={}){
  const warnings=[]
  for(const k of Object.keys(keys)){
   const old=new Map((previous[k]||[]).map(r=>[r.id,r])),seen=new Map()
   for(const r of db[k]||[]){
    if(k==='allocations'&&r.voided)continue
    const key=fingerprint(k,r),prior=old.get(r.id),changed=!prior||fingerprint(k,prior)!==key
    const other=seen.get(key)
    if(other&&(changed||other.changed))warnings.push('疑似重复 · '+labels[k]+' '+other.id+' / '+r.id+' '+(r.currency||'')+' '+(r.amount??''))
    if(!other||changed)seen.set(key,{id:r.id,changed})
   }
  }
  return warnings
 }
 function ledgerKey(r,kind){
  const cols=kind===1?['company','period','voucher','line']:['company','period','code','currency','dept','partner','aux']
  return JSON.stringify([kind,...cols.map(k=>k==='line'?norm(r[k]).replace(/^0+(?=\d+$)/,''):norm(r[k]))])
 }
 // A manually entered ledger line may be a reference, not another posting.
 // Only warn for new collisions; a voucher ID inside a batch is a hard constraint.
 function ledgerWarnings(next,prev){
  if(!next.data?.some(r=>r.voucher&&r.line||r.opening&&r.closing))return []
  const old=new Map((prev.data||[]).map(r=>[r.id,r])),prior=new Set((prev.batches||[]).map(b=>b.id))
  const seen=new Map(),warnings=[]
  for(const b of next.batches||[])if(!b.aoa&&[1,2].includes(b.kind))for(const r of b.records)seen.set(ledgerKey(r,b.kind),{id:b.name,changed:!prior.has(b.id)})
  for(const r of next.data){
   if(!r.company||!r.period||!r.code)continue
   const kind=r.voucher&&r.line?1:r.opening&&r.closing?2:0
   if(!kind)continue
   const key=ledgerKey(r,kind),other=seen.get(key),changed=JSON.stringify(old.get(r.id))!==JSON.stringify(r)
   if(other&&(changed||other.changed))warnings.push('疑似重复 · '+(kind===1?'凭证':'科目余额')+' '+r.title+' / '+other.id)
   if(!other||changed)seen.set(key,{id:r.title,changed})
  }
  return warnings
 }
 function derived(F,k,r){
  const expected={}
  if(['payments','contracts','cip'].includes(k)&&present(r.amount)){
   const sums=F.amounts(r)
   expected.amountAOA=Number(sums.amountAOA)/100
   if(k!=='payments'){
    expected.amountNet=Number(sums.amountNet)/100
    expected.amountNetAOA=Number(sums.amountNetAOA)/100
   }else if(present(r.contractRate)){
    if(!F.fixed(r.contractRate,10))throw Error('合同汇率必须为正数')
    expected.fxGainLoss=r.currency==='AOA'?0:F.exchange(r.amount,r.fxRate,r.contractRate)
   }
  }
  if(k==='progress'){
   for(const [field,total,net,basis,book] of [['planAmount','planAmountAOA','planAmountNet','taxMode',false],['actualAmount','actualAmountAOA','actualAmountNet','actualTaxBasis',false],['bookAmount','bookAmountAOA','bookAmountNet','bookTaxBasis',true]]){
    if(![field,total,net,...(field==='planAmount'?['planNetAOA']:[])].some(f=>present(r[f])))continue
    const taxMode=basis==='taxMode'?r.taxMode:r[basis]==='含税确认'?'含税':'不含税'
    const line=F.progressLine({amount:r[field]??0,currency:book?r.bookCurrency:r.currency,fxRate:book?r.bookFxRate:r.fxRate,taxMode,taxRate:r.taxRate??0})
    expected[total]=line.aoa;expected[net]=line.net
    if(field==='planAmount')expected.planNetAOA=line.netAOA
   }
  }
  for(const [f,n] of Object.entries(expected))if(present(r[f])&&F.signed(r[f])!==F.signed(n)){
   const label=k==='progress'?'进度折算金额':f.includes('Net')?'不含税金额':'折算金额或汇兑损益'
   throw Error(label+'不符 · '+f+' 原值 '+r[f]+'，应为 '+n+'，请人工复核')
  }
  return expected
 }
 function inspect(F,k,raw,fill=false){
  try{
   const r=normalize(raw)
   if(present(r.taxMode)&&!['含税','不含税'].includes(r.taxMode))throw Error('税额口径未知')
   for(const f of ['actualTaxBasis','bookTaxBasis'])if(present(r[f])&&!['含税确认','不含税确认'].includes(r[f]))throw Error(f+' 税额口径未知')
   if(k==='progress'&&r.confirmStatus==='已确认'&&(!r.confirmBy||!r.confirmDate))throw Error('已确认进度缺少复核人或日期')
   if(k==='progress'&&present(r.amountMode)&&!['本月新增','截至本月累计'].includes(r.amountMode))throw Error('进度金额口径无效')
   for(const f of ['depreciationMonths','beforeMonths','afterMonths'])if(present(r[f])&&(!Number.isSafeInteger(number(r[f]))||Number(r[f])<0))throw Error(f+' 月数必须为非负整数')
   for(const f of ['fxRate','bookFxRate','contractRate'])if(present(r[f])&&!(r[f]>0))throw Error(f+' 汇率必须为正数，请人工复核')
   if(r.currency==='AOA'&&present(r.fxRate)&&r.fxRate!==1||r.bookCurrency==='AOA'&&present(r.bookFxRate)&&r.bookFxRate!==1)throw Error('宽扎汇率须为 1')
   if(present(r.residualRate)&&(r.residualRate<0||r.residualRate>100))throw Error('残值率应在 0 到 100 之间')
   if(fill&&['payments','contracts','progress','cip'].includes(k)){
    if(r.currency==='AOA'&&!present(r.fxRate))r.fxRate=1
    if(r.bookCurrency==='AOA'&&!present(r.bookFxRate))r.bookFxRate=1
    if(k==='payments'&&!present(r.contractRate))r.contractRate=r.fxRate
   }
   F.checkMoney(k,r)
   const calculated=derived(F,k,r)
   if(fill)Object.assign(r,calculated)
   return {level:'ok',record:r}
  }catch(e){return {level:'error',message:(labels[k]||k)+' · '+e.message}}
 }
 function checked(F,k,r,fill=false){
  const result=inspect(F,k,r,fill)
  if(result.level==='error')throw Error(result.message)
  return result.record
 }
 return {currency,date,month,decimal,number,normalize,fingerprint,duplicates,ledgerKey,ledgerWarnings,inspect,checked,labels}
})()
if(typeof module!=='undefined')module.exports=DataInput
