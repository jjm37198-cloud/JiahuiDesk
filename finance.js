const Finance=(()=>{
 const fail=msg=>{throw Error(msg+'，请人工复核')}
 const present=x=>x!==undefined&&x!==null&&x!==''
 function signed(x){
  if(x===null||x===undefined||x==='')return 0n
  if(typeof x!=='string'&&typeof x!=='number')fail('凭证金额格式不正确')
  const raw=String(x)
  return raw.startsWith('-')?-fixed(raw.slice(1)):fixed(raw)
 }
 function fixed(x,digits=2){
  if(!['number','string'].includes(typeof x)||!/^\d+(?:\.\d+)?$/.test(String(x)))fail('非法金额或比率 '+String(x).slice(0,40))
  const [a,b='']=String(x).split('.')
  if(b.length>digits||a.length>16)fail('数值精度超限')
  const n=BigInt(a+b.padEnd(digits,'0'))
  if(digits===2&&n>BigInt(Number.MAX_SAFE_INTEGER))fail('金额超出范围')
  return n
 }
 const unit=10n**10n
 const round=(n,d)=>(n+d/2n)/d
 function components(r){
  const a=fixed(r.amount),rate=fixed(r.currency==='AOA'&&!present(r.fxRate)?1:r.fxRate,10)
  if(!['USD','CNY','AOA','EUR'].includes(r.currency)||!rate||r.currency==='AOA'&&rate!==unit)fail('币种或汇率无效')
  const tax=r.taxMode==='含税'?fixed(r.taxRate,10):0n
  const base=100n*unit
  return {a,rate,base,tax}
 }
 function convertedCents(amount,rate){
  const n=round(fixed(amount)*fixed(rate,10),unit)
  if(n>BigInt(Number.MAX_SAFE_INTEGER))fail('折算金额超出范围')
  return n
 }
 function amounts(r){
  const {a,rate,base,tax}=components(r)
  const out={amountAOA:convertedCents(r.amount,r.currency==='AOA'?1:r.fxRate),amountNet:round(a*base,base+tax),amountNetAOA:round(a*rate*100n,base+tax)}
  for(const n of Object.values(out))if(n>BigInt(Number.MAX_SAFE_INTEGER))fail('折算金额超出范围')
  return out
 }
 // 工程进度按整宽扎入账，直接舍入原始乘积，不能先舍入到分。
 function progressLine(r){
  const {a,rate,base,tax}=components(r)
  const converted=round(a*rate,base),netConverted=round(a*rate,base+tax)
  if(converted*100n>BigInt(Number.MAX_SAFE_INTEGER))fail('折算金额超出范围')
  return {aoa:Number(converted),netAOA:Number(netConverted),net:Number(round(a*base,base+tax))/100}
 }
 function progressFields(r){
  const line=(amount,taxMode,book=false)=>progressLine({amount:amount??0,taxMode,taxRate:r.taxRate??0,
   currency:book?r.bookCurrency:r.currency,fxRate:book?r.bookFxRate:r.fxRate})
  const plan=line(r.planAmount,r.taxMode),actual=line(r.actualAmount,r.actualTaxBasis==='含税确认'?'含税':'不含税')
  const book=line(r.bookAmount,r.bookTaxBasis==='含税确认'?'含税':'不含税',true)
  return {planAmountNet:plan.net,planAmountAOA:plan.aoa,planNetAOA:plan.netAOA,
   actualAmountNet:actual.net,actualAmountAOA:actual.aoa,bookAmountNet:book.net,bookAmountAOA:book.aoa}
 }
 // 目标累计净额减前期净额后，再按录入币种和税率反算到分。
 function fromPercent(plan,percent,prior,rate,taxMode,taxRate){
  const base=100n*unit,fx=fixed(rate,10),tax=taxMode==='含税'?fixed(taxRate??0,10):0n
  if(!fx)fail('币种或汇率无效')
  const delta=fixed(plan)*fixed(percent,10)-fixed(prior)*base
  if(delta<0n)fail('累计进度回调，请改用实际金额')
  const cents=round(delta*unit*(base+tax),base*base*fx)
  if(cents>BigInt(Number.MAX_SAFE_INTEGER))fail('反算金额超出范围')
  return Number(cents)/100
 }
 function exchange(amount,rate,contract){
  const n=fixed(amount)*(fixed(rate,10)-fixed(contract,10)),d=100n*unit
  // 保留 Math.round 的负数半值向正无穷舍入规则。
  return Number(n<0n?-((-n+d/2n-1n)/d):round(n,d))
 }
 // 累计折旧按总月份一次舍入，避免月折旧舍入误差逐月叠加。
 function depreciation(value,residual,term,months){
  const base=100n*unit,rate=fixed(residual,10)
  if(rate>base||!Number.isSafeInteger(term)||term<=0||!Number.isSafeInteger(months)||months<0)fail('折旧参数异常')
  const cost=fixed(value)*(base-rate),den=base*BigInt(term)
  return {monthly:Number(round(cost,den))/100,should:Number(round(cost*BigInt(Math.min(months,term)),den))/100}
 }
 function splitAsset(value,depreciated,part){
  const base=fixed(value),dep=fixed(depreciated),take=fixed(part)
  if(!take||take>=base||dep>base)fail('拆分金额或累计折旧异常')
  const share=round(dep*take,base)
  return {share:Number(share)/100,remainingDep:Number(dep-share)/100,remainingValue:Number(base-take)/100}
 }
 function checkMoney(k,r){
  if(['payments','payables','transfers','cip'].includes(k)&&!fixed(r.amount))fail('金额必须大于零')
  if(k==='payables'&&!['USD','CNY','AOA','EUR'].includes(r.currency))fail('应付币种异常')
  if(!['payments','contracts','cip'].includes(k)||k==='contracts'&&!present(r.amount))return
  if(k==='cip'&&present(r.taxMode)&&!['含税','不含税'].includes(r.taxMode))fail('税额口径未知')
  const sums=amounts(r)
  for(const key of k==='cip'?Object.keys(sums):['amountAOA'])if(present(r[key])&&fixed(r[key])!==sums[key])fail(key==='amountAOA'?'原币、汇率与宽扎金额不一致':'在建工程不含税金额不一致')
 }
 const refs={projects:['projectId','parentId','sourceProjectIds','fromProjectIds','allocationProjectIds'],suppliers:['supplierId'],contracts:['contractId'],payments:['paymentId'],payables:['billId'],assets:['assetId'],transfers:['transferId']}
 const titles={projects:'项目',projectSuppliers:'项目供应商',suppliers:'供应商',contracts:'合同',documents:'资料',payables:'应付',payments:'付款',progress:'进度',cip:'在建工程',assets:'资产',transfers:'转固',assetChanges:'变更',allocations:'核销'}
 function references(db,k,id){
  const target=db[k]?.find(r=>r.id===id),hits=[]
  for(const key of Object.keys(titles)){
   const n=(db[key]||[]).filter(r=>!(key==='allocations'&&r.voided)&&((refs[k]||[]).some(f=>Array.isArray(r[f])?r[f].includes(id):r[f]===id)||
   target?.cardNo&&((k==='assets'&&key==='assetChanges'&&[r.cardNo,r.newCardNo].includes(target.cardNo))||(k==='transfers'&&key==='assets'&&r.cardNo===target.cardNo)))).length
   if(n)hits.push(titles[key]+' '+n+' 条')
  }
  return hits
 }
 // 用剩余容量重新分配合并转固，单个项目的成本只允许消耗一次。
 function capacity(db){
  const pool=new Map(),claims=new Map()
  for(const r of db.cip||[]){
   const sum=amounts(r).amountNetAOA
   pool.set(r.projectId,(pool.get(r.projectId)||0n)+sum)
  }
  for(const r of db.transfers||[]){
   if(!Array.isArray(r.fromProjectIds)||!r.fromProjectIds.length)fail('转固缺少来源项目')
   const key=JSON.stringify([...new Set(r.fromProjectIds)].sort())
   claims.set(key,(claims.get(key)||0n)+fixed(r.amount))
  }
  const source={},sink={},graph=new Map()
  function edge(a,b,n){
   for(const node of [a,b])if(!graph.has(node))graph.set(node,new Map())
   graph.get(a).set(b,n);graph.get(b).set(a,0n)
  }
  for(const [id,n] of pool)edge(id,sink,n)
  let total=0n
  for(const [key,n] of claims){
   const group={};edge(source,group,n);total+=n
   for(const id of JSON.parse(key))edge(group,id,n)
  }
  while(total){
   const q=[source],parent=new Map([[source,null]])
   for(const u of q){
    if(parent.has(sink))break
    for(const [v,n] of graph.get(u))if(n>0n&&!parent.has(v)){parent.set(v,u);q.push(v)}
   }
   if(!parent.has(sink))fail('累计转固超过来源项目可用在建工程金额')
   let n=total
   for(let v=sink;v!==source;v=parent.get(v)){const cap=graph.get(parent.get(v)).get(v);if(cap<n)n=cap}
   for(let v=sink;v!==source;v=parent.get(v)){
    const u=parent.get(v)
    graph.get(u).set(v,graph.get(u).get(v)-n);graph.get(v).set(u,graph.get(v).get(u)+n)
   }
   total-=n
  }
 }
 function check(db,old={}){
  const indexes={}
  for(const k of Object.keys(titles)){
   const m=indexes[k]=new Map()
   for(const r of db[k]||[]){
    if(typeof r.id!=='string'||!r.id.trim()||r.id.trim()!==r.id||m.has(r.id))fail(titles[k]+'编号无效或重复')
    m.set(r.id,r)
   }
  }
  const periods=new Set(),cards=new Set()
  for(const [k,m] of Object.entries(indexes))for(const r of m.values()){
   if(k==='allocations'&&r.voided)continue
   for(const [master,fields] of Object.entries(refs))for(const field of fields){
    if(!present(r[field]))continue
    if(field.endsWith('Ids')&&!Array.isArray(r[field]))fail('项目列表格式异常')
    for(const id of [].concat(r[field]))if(!indexes[master].has(id))fail(titles[k]+'引用不存在的'+titles[master])
   }
   if(k==='progress'){
    const key=JSON.stringify([r.projectId,r.stage,r.taskName,r.month].map(v=>String(v||'').trim().normalize('NFKC').toLowerCase()))
    if(!/^\d{4}-(0[1-9]|1[012])$/.test(r.month)||periods.has(key))fail('进度月份错误或同月工作项冲突')
    periods.add(key)
   }
   if(k==='assets'){
    if(!r.cardNo||cards.has(r.cardNo)||fixed(r.originalValue)<fixed(r.accumulatedDepreciation??0))fail('资产卡号或金额异常')
    cards.add(r.cardNo)
   }
   if(k==='payments'&&!['未付款','已付清','部分付款'].includes(r.status))fail('付款状态不明')
   if(['payments','payables'].includes(k)&&r.contractId){
    const c=indexes.contracts.get(r.contractId)
    if(['currency','projectId','supplierId'].some(f=>c[f]&&r[f]!==c[f]))fail('合同项目、供应商或币种冲突')
   }
   checkMoney(k,r)
  }
  for(const r of db.assetChanges||[])if(!cards.has(r.cardNo))fail('资产变更缺少原卡片')
  for(const r of old.assetChanges||[])if(r.applied&&JSON.stringify(indexes.assetChanges.get(r.id))!==JSON.stringify(r))fail('已生效变更不能删除或修改')
  for(const r of old.transfers||[])if(!indexes.transfers.has(r.id)&&cards.has(r.cardNo))fail('转固仍关联资产卡片')
  capacity(db)
 }
 return {signed,fixed,convertedCents,amounts,progressLine,progressFields,fromPercent,exchange,depreciation,splitAsset,checkMoney,references,capacity,check}
})()
if(typeof module!=='undefined')module.exports=Finance
