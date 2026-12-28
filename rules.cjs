'use strict'
// 累计业务异常预警：仅在相关记录新增或修改时提示，所有结论进入人工复核。
const Finance=require('./finance.js')
const norm=v=>String(v??'').normalize('NFKC').trim().toLowerCase()
const present=v=>v!=null&&v!==''
const list=v=>Array.isArray(v)?v:[]
const fixed=v=>{try{return Finance.fixed(v??0,2)}catch{return null}}
const money=n=>{const neg=n<0n;if(neg)n=-n;const s=n.toString().padStart(3,'0');return (neg?'-':'')+s.slice(0,-2)+'.'+s.slice(-2)}
const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0}
function changed(prev,cur,entity){
 const old=new Map(list(prev[entity]).map(r=>[r.id,r]))
 for(const r of list(cur[entity]))if(JSON.stringify(old.get(r.id))!==JSON.stringify(r))return true
 return false
}
function changedIds(prev,cur,entity){
 const old=new Map(list(prev[entity]).map(r=>[r.id,r])),set=new Set()
 for(const r of list(cur[entity]))if(JSON.stringify(old.get(r.id))!==JSON.stringify(r))set.add(r.id)
 return set
}
function progressNet(r,field,basis,book){
 const taxMode=book?(r.bookTaxBasis==='含税确认'?'含税':'不含税'):(basis==='含税确认'?'含税':'不含税')
 try{
  return Finance.progressLine({amount:r[field]??0,currency:book?r.bookCurrency:r.currency,fxRate:book?r.bookFxRate:r.fxRate,taxMode,taxRate:r.taxRate??0}).netAOA
 }catch{return null}
}
function warnings(next={},prev={}){
 const out=[]
 const changedAny=entity=>changed(prev,next,entity)
 const payChanged=changedIds(prev,next,'payments'),contractChanged=changedIds(prev,next,'contracts')
 // 1. 合同累计超付
 if(changedAny('payments')||changedAny('contracts')){
  const prevPaid=new Map()
  for(const p of list(prev.payments))if(p.contractId&&['已付清','部分付款'].includes(p.status)){const n=fixed(p.amount);if(n!=null)prevPaid.set(p.contractId,(prevPaid.get(p.contractId)||0n)+n)}
  const paid=new Map()
  for(const p of list(next.payments))if(p.contractId&&['已付清','部分付款'].includes(p.status)){const n=fixed(p.amount);if(n!=null)paid.set(p.contractId,(paid.get(p.contractId)||0n)+n)}
  for(const c of list(next.contracts)){
   const total=fixed(c.amount),used=paid.get(c.id)||0n
   if(total==null||used<=total)continue
   const before=prevPaid.get(c.id)||0n
   const oldTotal=(list(prev.contracts).find(x=>x.id===c.id)?.amount),oldFixed=fixed(oldTotal)
   const was=oldFixed!=null&&before>oldFixed
   if(was&&oldFixed===total&&before===used)continue
   out.push('复核预警 · 累计超付 · 合同 '+(c.contractNo||c.name||c.id)+' 已付 '+money(used)+' 超过合同 '+money(total)+' '+(c.currency||'')+' · '+c.id)
  }
 }
 // 2. 进度超 100% 或累计回退
 if(changedAny('progress')){
  const groups=new Map()
  for(const r of list(next.progress)){
   const k=JSON.stringify([r.projectId,r.stage,r.taskName].map(norm))
   if(!groups.has(k))groups.set(k,[])
   groups.get(k).push(r)
  }
  for(const rows of groups.values()){
   rows.sort((a,b)=>norm(a.month).localeCompare(norm(b.month)))
   let cum=0,prevCum=0,lastPlan=0,flagged=false,warned=new Set()
   for(const r of rows){
    const plan=num(r.planNetAOA)||(()=>{try{return Finance.progressFields(r).planNetAOA}catch{return 0}})()
    const actual=progressNet(r,'actualAmount',r.actualTaxBasis,false)
    if(actual==null)continue
    cum=r.amountMode==='本月新增'?cum+actual:actual
    if(plan>0)lastPlan=plan
    const key=JSON.stringify([r.projectId,r.stage,r.taskName,r.month]).toLowerCase()
    if(lastPlan>0&&cum>lastPlan+0.5&&!warned.has('over:'+key)){
     warned.add('over:'+key)
     out.push('复核预警 · 进度超限 · '+(r.taskName||r.stage)+' '+r.month+' 累计形象 '+Math.round(cum/lastPlan*100)+'% 超过 100% · '+r.id)
    }
    if(cum<prevCum-0.5&&!warned.has('back:'+key)){
     warned.add('back:'+key)
     out.push('复核预警 · 进度回退 · '+(r.taskName||r.stage)+' '+r.month+' 累计由 '+prevCum+' 降至 '+cum+' 宽扎 · '+r.id)
    }
    prevCum=cum
   }
  }
 }
 // 3. 同一供应商发票号/单据号重复
 const invoice=entity=>{
  if(!changedAny(entity))return
  const sig=db=>{
   const g=new Map()
   for(const r of list(db[entity])){const no=norm(r.invoiceNo);if(!no)continue;const k=JSON.stringify([norm(r.supplierId),no]);if(!g.has(k))g.set(k,[]);g.get(k).push(r)}
   return g
  }
  const cur=sig(next),old=sig(prev)
  for(const [k,rows] of cur){
   if(rows.length<2)continue
   const mark=rows.map(r=>r.id).sort().join(',')
   if(old.get(k)&&old.get(k).map(r=>r.id).sort().join(',')===mark)continue
   const [supplierId,no]=JSON.parse(k)
   out.push('复核预警 · 发票重复 · 供应商 '+(supplierId||'未匹配')+' 发票号 '+rows[0].invoiceNo+' 出现 '+rows.length+' 次 · '+rows.map(r=>r.id).join(' / '))
  }
 }
 invoice('payments');invoice('payables')
 // 4. 同币种汇率偏离最近有效记录超过 20%
 const fxSpec=[['payments','payDate','fxRate'],['contracts','signDate','fxRate'],['cip','occDate','fxRate'],['progress','month','fxRate']]
 for(const [entity,dateKey,rateKey] of fxSpec){
  if(!changedAny(entity))continue
  const previous=new Map(list(prev[entity]).map(r=>[r.id,r]))
  const groups=new Map()
  for(const r of list(next[entity])){
   if(!present(r.currency)||r.currency==='AOA'||!present(r[rateKey]))continue
   const date=norm(r[dateKey])
   const rate=Finance.fixed(r[rateKey],10)
   if(!groups.has(r.currency))groups.set(r.currency,[])
   groups.get(r.currency).push({r,date,rate})
  }
  for(const group of groups.values()){
   group.sort((a,b)=>a.date.localeCompare(b.date)||String(a.r.id).localeCompare(String(b.r.id)))
   let prior=null
   for(let i=0,j;i<group.length;i=j){
    j=i+1
    while(j<group.length&&group[j].date===group[i].date)j++
    const day=group.slice(i,j),first=day[0]
    const conflict=day.some(x=>x.rate!==first.rate)
    for(const {r,date,rate} of day){
     if(JSON.stringify(previous.get(r.id))===JSON.stringify(r))continue
     const warn=(type,reason)=>out.push('复核预警 · '+type+' · '+entity+' '+reason+' · '+r.id)
     if(!date||rate<=0n)warn('汇率待核','缺少有效日期或汇率')
     else if(conflict)warn('汇率待核',date+' 同期存在多个汇率')
     else if(prior?.conflict)warn('汇率待核','上一参考期间汇率有分歧')
     else if(!prior&&day.length===1)warn('汇率待核','缺少历史参照')
     else if(prior&&(rate*5n>prior.rate*6n||rate*5n<prior.rate*4n))
      warn('汇率偏离',r[rateKey]+' 偏离 '+prior.date+' 汇率 '+prior.r[rateKey]+' 超过 20%')
    }
    if(first.date&&first.rate>0n)prior={...first,conflict}
   }
  }
 }
 return [...new Set(out)]
}
const evidenceRequired=items=>list(items).some(x=>String(x).startsWith('复核预警 · '))
function reviewGroups(items){
 const groups=new Map()
 for(const line of items){
  if(!/^(复核预警|疑似重复)/.test(line))continue
  const type=line.startsWith('疑似重复')?'疑似重复':line.split(' · ')[1]||'其他'
  const category=/汇率|折算|币种/.test(type)?'汇率与币种':/重复/.test(type)?'重复数据':/合同|超付/.test(type)?'合同与付款':/供应商/.test(type)?'供应商':/进度/.test(type)?'工程进度':'金额与其他'
  if(!groups.has(category))groups.set(category,[])
  groups.get(category).push(line)
 }
 const pages=[]
 for(const [category,lines] of groups)for(let i=0;i<lines.length;i+=8)pages.push({category,lines:lines.slice(i,i+8)})
 return pages
}
module.exports={warnings,evidenceRequired,reviewGroups}
