'use strict'
// 升级、恢复前后财务基准对比：只读取规范化业务记录，不修改数据。
const Finance=require('./finance.js')
const entities=['projects','suppliers','projectSuppliers','contracts','documents','payments','payables','progress','cip','assets','assetChanges','transfers','allocations']
const labels={projects:'项目',suppliers:'供应商',projectSuppliers:'项目供应商',contracts:'合同',documents:'工程资料',payments:'付款',payables:'应付',progress:'进度',cip:'在建工程',assets:'资产',assetChanges:'资产变更',transfers:'转固',allocations:'核销',data:'工作事项',batches:'导入批次',docs:'固定资料'}
const fixed=v=>{try{return Finance.fixed(v??0,2)}catch{return 0n}}
const signed=v=>{try{return Finance.signed(v)}catch{return 0n}}
const dec=(n,digits=2)=>{const neg=n<0n;if(neg)n=-n;const s=n.toString().padStart(digits+1,'0');return (neg?'-':'')+s.slice(0,-digits)+'.'+s.slice(-digits)}
const list=v=>Array.isArray(v)?v:[]
function snapshot(record={}){
 const e=record.engineering||{},counts={}
 for(const k of entities)counts[k]=list(e[k]).length
 counts.data=list(record.data).length;counts.batches=list(record.batches).length;counts.docs=list(record.docs).length
 const cur=new Map(),aoa=new Map()
 const add=(m,k,n)=>m.set(k,(m.get(k)||0n)+n)
 for(const p of list(e.payments)){add(cur,p.currency||'未填写',fixed(p.amount));add(aoa,'付款折宽扎',fixed(p.amountAOA))}
 for(const p of list(e.payables))add(cur,(p.currency||'未填写')+' 应付',fixed(p.amount))
 for(const c of list(e.contracts)){add(cur,(c.currency||'未填写')+' 合同',fixed(c.amount));add(aoa,'合同折宽扎',fixed(c.amountAOA))}
 for(const c of list(e.cip)){add(cur,(c.currency||'未填写')+' 在建工程',fixed(c.amount));add(aoa,'在建工程不含税宽扎',fixed(c.amountNetAOA))}
 for(const g of list(e.progress)){add(cur,(g.currency||'未填写')+' 进度',fixed(g.actualAmount));add(aoa,'进度账面宽扎',fixed(g.bookAmountAOA))}
 const contractPaid=list(e.payments).filter(p=>p.contractId&&['已付清','部分付款'].includes(p.status)).reduce((n,p)=>n+fixed(p.amountAOA),0n)
 const allocated=list(e.allocations).filter(a=>a&&!a.voided).reduce((n,a)=>n+(Number.isSafeInteger(a.cents)?BigInt(a.cents):0n),0n)
 const assetOriginal=list(e.assets).reduce((n,a)=>n+fixed(a.originalValue),0n)
 const assetDep=list(e.assets).reduce((n,a)=>n+fixed(a.accumulatedDepreciation),0n)
 const cip=list(e.cip).reduce((n,c)=>n+fixed(c.amountNetAOA),0n)
 const transferred=list(e.transfers).reduce((n,t)=>n+fixed(t.amount),0n)
 let debit=0n,credit=0n
 for(const b of list(record.batches))if(!b.aoa&&b.kind===1)for(const r of list(b.records)){debit+=signed(r.debit);credit+=signed(r.credit)}
 for(const r of list(record.data))if(r.voucher&&r.line){debit+=signed(r.debit);credit+=signed(r.credit)}
 const attachments=list(e.documents).filter(d=>d&&(d.fileData||d.hash||d.payload)).length+list(record.docs).filter(d=>d&&(d.hash||d.payload)).length
 return {
  counts,
  currency:Object.fromEntries([...cur].map(([k,v])=>[k,dec(v)])),
  aoa:Object.fromEntries([...aoa].map(([k,v])=>[k,dec(v)])),
  totals:{
    '合同累计已付宽扎':dec(contractPaid),'有效核销金额':dec(allocated),
    '在建工程归集宽扎':dec(cip),'累计转固金额':dec(transferred),
    '固定资产原值':dec(assetOriginal),'累计折旧':dec(assetDep),
    '凭证借方合计':dec(debit),'凭证贷方合计':dec(credit)
  },
  attachments
 }
}
function diff(before,after){
 const changes=[];let countChanges=0,amountChanges=0
 const push=(metric,label,a,b,isCount)=>{
  if(a===b)return
  const delta=isCount?String(Number(b)-Number(a)):dec(fixed(b)-fixed(a))
  changes.push({metric,label,before:a,after:b,delta,kind:isCount?'count':'amount'})
  if(isCount)countChanges++;else amountChanges++
 }
 for(const k of Object.keys(labels))push('count:'+k,labels[k]+'数量',String(before?.counts?.[k]??0),String(after?.counts?.[k]??0),true)
 for(const k of new Set([...Object.keys(before?.currency||{}),...Object.keys(after?.currency||{})]))
  push('currency:'+k,k+' 原币合计',before?.currency?.[k]??'0.00',after?.currency?.[k]??'0.00',false)
 for(const k of new Set([...Object.keys(before?.aoa||{}),...Object.keys(after?.aoa||{})]))
  push('aoa:'+k,k,before?.aoa?.[k]??'0.00',after?.aoa?.[k]??'0.00',false)
 for(const k of new Set([...Object.keys(before?.totals||{}),...Object.keys(after?.totals||{})]))
  push('total:'+k,k,before?.totals?.[k]??'0.00',after?.totals?.[k]??'0.00',false)
 push('attachments','附件数量',String(before?.attachments??0),String(after?.attachments??0),true)
 return {hasChanges:changes.length>0,countChanges,amountChanges,changes}
}
module.exports={snapshot,diff,labels}
