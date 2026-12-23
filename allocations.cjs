'use strict'
function cents(value){
 if(!['string','number'].includes(typeof value)||!/^\d+(?:\.\d{1,2})?$/.test(String(value)))throw Error('金额须为正数，最多两位小数')
 const [whole,part='']=String(value).split('.')
 const n=Number(whole+part.padEnd(2,'0'))
 if(!Number.isSafeInteger(n)||n<=0)throw Error('金额超出范围')
 return n
}
function validateAllocations(db){
 const entries=db.allocations===undefined?[]:db.allocations
 if(!Array.isArray(entries))throw Error('核销清单无效')
 const ids=new Set(),used=new Map()
 if(!entries.length)return
 const index=k=>new Map(db[k].map(x=>[x.id,x]))
 const bills=index('payables'),payments=index('payments'),contracts=index('contracts'),projects=index('projects'),vendors=index('suppliers')
 for(const a of entries){
  if(!a||!['id','billId','paymentId','currency','contractId','supplierId','projectId','created'].every(k=>typeof a[k]==='string'&&a[k].trim())||ids.has(a.id)||!Number.isSafeInteger(a.cents)||a.cents<=0||!['AOA','USD','CNY','EUR'].includes(a.currency)||!Number.isFinite(Date.parse(a.created)))throw Error('核销编号、时间或金额异常')
  ids.add(a.id)
  if(a.voided!==undefined){
   if(!Number.isFinite(Date.parse(a.voided))||typeof a.reason!=='string'||!a.reason.trim())throw Error('撤销记录需有日期及原因')
   continue
  }
  const b=bills.get(a.billId),p=payments.get(a.paymentId),c=contracts.get(a.contractId)
  if(!b||!p||!c||!projects.has(a.projectId)||!vendors.has(a.supplierId)||!['已付清','部分付款'].includes(p.status)||
    c.projectId!==a.projectId||c.supplierId!==a.supplierId||(c.currency&&c.currency!==a.currency)||
    [b,p].some(x=>['currency','contractId','supplierId','projectId'].some(k=>x[k]!==a[k])))throw Error('核销关联失效，请先撤销对应核销')
  for(const item of [b,p]){
   const total=(used.get(item)||0)+a.cents
   if(total>cents(item.amount))throw Error('累计核销超过实付或应付金额')
   used.set(item,total)
  }
 }
}
module.exports={validateAllocations,cents}
