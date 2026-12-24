'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const Store=require('./store.cjs'),gate=require('./gate.cjs')
const root=fs.mkdtempSync(path.join(os.tmpdir(),'jh-gate-')),s=new Store(root),k='deskV1'
try{
 const row={company:'模拟',currency:'AOA',period:'2026-12',voucher:'V1',voucherDate:'2026-12-10',code:'2202'}
 const batch={id:'a',name:'测试',sheet:'凭证',date:'2026-12-12',time:'10:00',kind:1,count:2,records:[{...row,line:'01',debit:'100.01'},{...row,line:'2',credit:'100.01'}]}
 const input={data:[],batches:[batch]},json=JSON.stringify(input),before=s.get(k)
 let count=0
 s.review=items=>{count++;assert.match(items[0],/借方合计 AOA 100\.01/);return false}
 assert.throws(()=>s.set(k,json),/取消人工复核/)
 assert.equal(s.get(k),before)
 assert.equal(count,1)
 const reject=(change,re)=>{
  const x=structuredClone(input)
  change(x.batches[0].records,x)
  const data=JSON.stringify(x)
  assert.throws(()=>s.set(k,data),re)
  assert.throws(()=>s.preview(data),re)
  assert.equal(s.get(k),before)
 }
 reject(r=>delete r[0].voucher,/凭证字号/)
 reject(r=>r[0].currency='',/币种/)
 reject(r=>r[0].voucherDate='2026-11-30',/日期/)
 reject(r=>r[1].line='1',/行号重复/)
 reject(r=>r[0].debit='100.02',/不平/)
 reject(r=>r[0].company='其他',/不平/)
 reject(r=>r[0].currency='USD',/不平/)
 reject((r,x)=>Object.assign(x.batches[0],{aoa:true}),/双表/)
 reject((r,x)=>x.data.push({id:'t',title:'核对',module:'台账核对',priority:'中',status:'进行中',book:'10',actual:'20',diff:'9',currency:'USD'}),/差异不一致/)
 const progress={id:'p',month:'2026-12',planAmount:100,currency:'USD',fxRate:'912.345',planAmountAOA:91235}
 const validateProgress=()=>gate.validate({data:[],engineering:{progress:[progress]}})
 validateProgress()
 progress.planAmountAOA--
 assert.throws(validateProgress,/折算金额/)
 delete progress.fxRate
 assert.throws(validateProgress,/人工复核/)
 const bal={...batch,kind:2,count:1,records:[{...row,opening:'-10',debit:'20',credit:'0',closing:'10'}]}
 gate.ledgers([bal])
 assert.throws(()=>gate.ledgers([bal,bal]),/重复/)
 bal.records[0].closing='10.01'
 assert.throws(()=>gate.ledgers([bal]),/余额不平/)
 assert.equal(count,1)
 s.review=()=>true
 s.set(k,json)
 assert.equal(s.inspection(k),'')
 assert.ok(s.history(k,{q:'人工复核'}).some(r=>r.kind==='人工复核'))
 const old=s.get(k)
 s.review=()=>false
 assert.throws(()=>s.replace('{"data":[]}'),/取消/)
 assert.equal(s.get(k),old)
 console.log('PASS centralized validation, source isolation, review cancellation, restore rollback, audit')
}finally{s.db.close();fs.rmSync(root,{recursive:true,force:true})}
