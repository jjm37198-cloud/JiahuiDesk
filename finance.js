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
    if(!r.cardNo||cards.has(r.cardNo))fail('资产卡号无效或重复')
    const ov=fixed(r.originalValue),dep=fixed(r.accumulatedDepreciation??0),imp=fixed(r.impairment??0),rr=fixed(r.residualRate??0,10)
    if(rr>100n*unit)fail('资产残值率异常')
    const residual=round(ov*rr,100n*unit)
    if(ov<dep+imp||dep+imp>ov-residual)fail('累计折旧超过原值减残值')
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
 const dec=(n,digits=2)=>{
  const neg=n<0n;if(neg)n=-n
  const s=n.toString().padStart(digits+1,'0')
  return (neg?'-':'')+s.slice(0,-digits)+'.'+s.slice(-digits)
 }
 const ledgerNorm=v=>String(v??'').normalize('NFKC').trim().toLowerCase()
 // 独立财务对账：从原始业务明细重新计算，不依赖页面或缓存汇总。
 function reconcile(db={},ledgers={}){
  const list=x=>Array.isArray(x)?x:[]
  const out=[],errors=()=>out.filter(x=>x.severity==='error').length
  const add=(rule,severity,entity,recordId,field,expected,actual,diff,currency,message)=>out.push({rule,severity,entity,recordId:recordId==null?'':String(recordId),field:field||'',expected:expected==null?null:String(expected),actual:actual==null?null:String(actual),diff:diff==null?null:String(diff),currency:currency||'',message})
  const pill=(v,d)=>{try{return fixed(v??0,d)}catch{return null}}
  const allocCents=a=>Number.isSafeInteger(a?.cents)?BigInt(a.cents):/^\d+$/.test(String(a?.cents??''))?BigInt(a.cents):pill(a?.amount??0,2)
  const payments=list(db.payments),payables=list(db.payables),contracts=list(db.contracts),allocs=list(db.allocations).filter(a=>a&&!a.voided)
  const bills=new Map(payables.map(r=>[r.id,r])),pays=new Map(payments.map(r=>[r.id,r]))
  const billUsed=new Map(),payUsed=new Map()
  let total=0,passed=0
  const rule=(name,fn)=>{
   total++;const e0=errors()
   try{fn()}catch(e){add(name,'error','system','', '',null,null,null,'',e.message)}
   if(errors()===e0)passed++
  }
  for(const a of allocs){
   const n=allocCents(a)
   if(n==null||n<=0n){add('payable_allocation_balance','error','allocations',a.id,'cents',null,a.cents,null,a.currency||'', '核销金额无效');continue}
   const b=bills.get(a.billId),p=pays.get(a.paymentId)
   if(!b)add('payable_allocation_balance','error','allocations',a.id,'billId',null,a.billId,null,a.currency||'','核销引用的应付单不存在')
   if(!p)add('payment_allocation_balance','error','allocations',a.id,'paymentId',null,a.paymentId,null,a.currency||'','核销引用的付款单不存在')
   if(b&&a.currency&&b.currency&&a.currency!==b.currency)add('payable_allocation_balance','error','allocations',a.id,'currency',b.currency,a.currency,null,a.currency,'核销币种与应付单不一致')
   if(p&&a.currency&&p.currency&&a.currency!==p.currency)add('payment_allocation_balance','error','allocations',a.id,'currency',p.currency,a.currency,null,a.currency,'核销币种与付款单不一致')
   billUsed.set(a.billId,(billUsed.get(a.billId)||0n)+n)
   payUsed.set(a.paymentId,(payUsed.get(a.paymentId)||0n)+n)
  }
  rule('payable_allocation_balance',()=>{
   for(const b of payables){
    const amt=pill(b.amount,2),used=billUsed.get(b.id)||0n
    if(amt==null||amt<=0n){add('payable_allocation_balance','error','payables',b.id,'amount',null,b.amount,null,b.currency||'','应付金额无效');continue}
    if(used>amt)add('payable_allocation_balance','error','payables',b.id,'allocatedAmount',dec(amt),dec(used),dec(amt-used),b.currency||'','应付核销金额超出应付总额')
    else if(present(b.outstandingAmount)){const left=amt-used,got=pill(b.outstandingAmount,2);if(got==null||got!==left)add('payable_allocation_balance','error','payables',b.id,'outstandingAmount',dec(left),b.outstandingAmount,got==null?null:dec(left-got),b.currency||'','应付未核销余额不符')}
   }
  })
  rule('payment_allocation_balance',()=>{
   for(const p of payments){
    const amt=pill(p.amount,2),used=payUsed.get(p.id)||0n
    if(amt==null||amt<=0n){add('payment_allocation_balance','error','payments',p.id,'amount',null,p.amount,null,p.currency||'','付款金额无效');continue}
    if(used>amt)add('payment_allocation_balance','error','payments',p.id,'allocatedAmount',dec(amt),dec(used),dec(amt-used),p.currency||'','付款分配金额超出付款总额')
    else if(present(p.unallocatedAmount)){const left=amt-used,got=pill(p.unallocatedAmount,2);if(got==null||got!==left)add('payment_allocation_balance','error','payments',p.id,'unallocatedAmount',dec(left),p.unallocatedAmount,got==null?null:dec(left-got),p.currency||'','付款未分配余额不符')}
   }
  })
  rule('contract_execution',()=>{
   const byContract=new Map()
   for(const p of payments){
    if(!p.contractId||!['已付清','部分付款'].includes(p.status))continue
    const c=contracts.find(x=>x.id===p.contractId);if(!c)continue
    if(p.currency&&c.currency&&p.currency!==c.currency){add('contract_execution','error','payments',p.id,'currency',c.currency,p.currency,null,p.currency||'','合同付款币种与合同不一致');continue}
    const amt=pill(p.amount,2);if(amt==null)continue
    byContract.set(c.id,(byContract.get(c.id)||0n)+amt)
   }
   for(const c of contracts){
    if(!present(c.amount))continue
    const total=pill(c.amount,2);if(total==null){add('contract_execution','error','contracts',c.id,'amount',null,c.amount,null,c.currency||'','合同金额无效');continue}
    const paid=byContract.get(c.id)||0n,left=total-paid
    if(left<0n)add('contract_execution','warning','contracts',c.id,'paidAmount',dec(total),dec(paid),dec(left),c.currency||'','合同累计付款超过合同金额')
    if(present(c.remainingAmount)){const got=pill(c.remainingAmount,2);if(got==null||got!==left)add('contract_execution','error','contracts',c.id,'remainingAmount',dec(left),c.remainingAmount,got==null?null:dec(left-got),c.currency||'','合同剩余额度不符')}
   }
  })
  rule('progress_amount',()=>{
   const fields=['planAmountNet','planAmountAOA','planNetAOA','actualAmountNet','actualAmountAOA','bookAmountNet','bookAmountAOA']
   for(const r of list(db.progress)){
    try{
     if(!fields.some(f=>present(r[f]))&&!present(r.planAmount)&&!present(r.actualAmount)&&!present(r.bookAmount))continue
     const expected=progressFields(r)
     for(const f of fields){
      if(!present(r[f]))continue
      const got=pill(r[f],2),want=pill(expected[f],2)
      if(got==null||want==null||got!==want)add('progress_amount','error','progress',r.id,f,want==null?null:dec(want),r[f],got==null||want==null?null:dec(got-want),r.currency||'','进度折算金额与原始金额重算不一致')
     }
    }catch(e){add('progress_amount','error','progress',r.id,'',null,null,null,r.currency||'',e.message)}
   }
  })
  rule('cip_capitalization',()=>{
   const pool=new Map(),single=new Map();let globalPool=0n,globalTransfer=0n
   for(const r of list(db.cip)){
    try{
     const c=amounts(r).amountNetAOA
     pool.set(r.projectId,(pool.get(r.projectId)||0n)+c);globalPool+=c
     if(present(r.closingBalance)){const got=pill(r.closingBalance,2);if(got!==c)add('cip_capitalization','error','cip',r.id,'closingBalance',dec(c),r.closingBalance,got==null?null:dec(c-got),r.currency||'','在建工程归集金额不符')}
    }catch(e){add('cip_capitalization','error','cip',r.id,'',null,r.amount,null,r.currency||'',e.message)}
   }
   for(const t of list(db.transfers)){
    const amt=pill(t.amount,2);if(amt==null){add('cip_capitalization','error','transfers',t.id,'amount',null,t.amount,null,'','转固金额无效');continue}
    globalTransfer+=amt
    const src=Array.isArray(t.fromProjectIds)?[...new Set(t.fromProjectIds)]:[]
    if(src.length!==1){if(!src.length)add('cip_capitalization','error','transfers',t.id,'fromProjectIds','1',0,null,'','转固缺少来源项目');continue}
    // 多项目合并转固只做全局容量校验；单项目转固逐项目校验。
    if(src.length===1)single.set(src[0],(single.get(src[0])||0n)+amt)
   }
   for(const [pid,used] of single){
    const got=pool.get(pid)||0n
    if(used>got)add('cip_capitalization','error','projects',pid,'transferredAmount',dec(got),dec(used),dec(got-used),'AOA','项目转固金额超过在建工程归集成本')
   }
   if(globalTransfer>globalPool)add('cip_capitalization','error','transfers','','totalAmount',dec(globalPool),dec(globalTransfer),dec(globalPool-globalTransfer),'AOA','累计转固金额超过在建工程归集总额')
  })
  rule('asset_net_value',()=>{
   for(const a of list(db.assets)){
    const orig=pill(a.originalValue,2),dep=pill(a.accumulatedDepreciation??0,2),imp=pill(a.impairment??0,2)
    if(orig==null||dep==null||imp==null){add('asset_net_value','error','assets',a.id,'originalValue',null,a.originalValue,null,'','资产原值或折旧无效');continue}
    const net=orig-dep-imp
    if(net<0n)add('asset_net_value','error','assets',a.id,'accumulatedDepreciation',dec(orig-imp),dec(dep),dec(net),'','累计折旧超过原值减减值准备')
    if(present(a.netBookValue)){const got=pill(a.netBookValue,2);if(got==null||got!==net)add('asset_net_value','error','assets',a.id,'netBookValue',dec(net),a.netBookValue,got==null?null:dec(net-got),'','固定资产账面净值不符')}
    if(present(a.depreciationMonths)&&present(a.transferDate)&&Number.isSafeInteger(Number(a.depreciationMonths))&&Number(a.depreciationMonths)>0&&a.status!=='已处置'){
     const d=new Date(String(a.transferDate)+'T12:00:00'),now=new Date()
     if(Number.isFinite(+d)){
      const months=Math.max(0,(now.getFullYear()-d.getFullYear())*12+now.getMonth()-d.getMonth())
      try{
       const should=fixed(String(depreciation(a.originalValue,a.residualRate??0,Number(a.depreciationMonths),months).should))
       if(dep!==should)add('asset_net_value','warning','assets',a.id,'accumulatedDepreciation',dec(should),dec(dep),dec(should-dep),'','累计折旧与按折旧期限计算值不一致')
      }catch{}
     }
    }
   }
  })
  rule('ledger_balance',()=>{
   const batches=list(ledgers?.batches).filter(b=>b&&!b.aoa&&[1,2].includes(b.kind))
   const data=list(ledgers?.data)
   const sums=new Map(),seen=new Set()
   const balance=(entity,id,r,extra)=>{
    if(!present(r.opening)&&!present(r.closing))return
    try{
     const o=signed(r.opening),d=signed(r.debit),c=signed(r.credit),cl=signed(r.closing)
     if(o+d-c!==cl)add('ledger_balance','error',entity,id,'closing',dec(o+d-c),dec(cl),dec(o+d-c-cl),r.currency||'','科目余额期初加借贷不等于期末')
    }catch(e){add('ledger_balance','error',entity,id,'',null,null,null,r.currency||'',e.message)}
   }
   for(const b of batches){
    for(const [i,r] of list(b.records).entries()){
     const id=b.name+'#'+(i+1)
     if(b.kind===1){
      try{
       const d=signed(r.debit),c=signed(r.credit)
       const k=JSON.stringify([ledgerNorm(r.company),ledgerNorm(r.period),ledgerNorm(r.voucher),ledgerNorm(r.currency)])
       sums.set(k,{n:(sums.get(k)?.n||0n)+d-c,id,currency:r.currency,company:r.company,period:r.period,voucher:r.voucher})
      }catch(e){add('ledger_balance','error','batches',id,'debit',null,r.debit,null,r.currency||'',e.message)}
     }else balance('batches',id,r)
    }
   }
   for(const r of data){
    if(r.voucher&&r.line)try{
     const d=signed(r.debit),c=signed(r.credit)
     const k=JSON.stringify([ledgerNorm(r.company),ledgerNorm(r.period),ledgerNorm(r.voucher),ledgerNorm(r.currency)])
     sums.set(k,{n:(sums.get(k)?.n||0n)+d-c,id:r.id,currency:r.currency,company:r.company,period:r.period,voucher:r.voucher})
    }catch(e){add('ledger_balance','error','data',r.id,'debit',null,r.debit,null,r.currency||'',e.message)}
    else if(r.opening&&r.closing)balance('data',r.id,r)
   }
   for(const [k,v] of sums)if(v.n)add('ledger_balance','error','batches',v.id,'voucher',v.voucher,dec(v.n),dec(v.n),v.currency||'','同一凭证借贷不平衡')
  })
  const failedCount=errors(),warningCount=out.filter(x=>x.severity==='warning').length
  return {ok:failedCount===0,checkedAt:new Date().toISOString(),summary:{totalRules:total,passedRules:passed,failedCount,warningCount},discrepancies:out}
 }
 return {signed,fixed,convertedCents,amounts,progressLine,progressFields,fromPercent,exchange,depreciation,splitAsset,checkMoney,references,capacity,check,reconcile}
})()
if(typeof module!=='undefined')module.exports=Finance
