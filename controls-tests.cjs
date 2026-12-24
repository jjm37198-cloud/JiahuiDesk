'use strict'
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict')
const Store=require('./store.cjs'),A=require('./aoa.js')
function pair(change){
 return A.sample().map((s,k)=>{
  change(s.rows,k)
  return A.parse(s.rows.map((r,j)=>({number:j+1,cells:r.map(t=>({text:String(t)}))})),k).records
 })
}
assert.throws(()=>pair((rows,k)=>rows.at(-4)[k?7:3]='ZZZ'),/人工复核/)
for(const [pattern,edit] of [
 [/原本币/,(rows,k)=>{rows.at(-1)[k?16:22]=rows.at(-1)[k?21:27]=800}],
 [/单边/,(rows,k)=>{rows.at(-4)[k?15:21]=rows.at(-4)[k?20:26]=''}],
 [/疑似重复/,(rows,k)=>{const r=rows.at(-4).slice();if(k){r[20]=200;r[21]=180000}rows.push(r)}]
])assert(A.reconcile(...pair(edit)).some(row=>pattern.test(row[4])))
const root=fs.mkdtempSync(path.join(os.tmpdir(),'ctrl-')),key='deskV1'
const s=new Store(root),other=new Store(path.join(root,'new'))
try{
 const common={projectId:'p',contractId:'c',supplierId:'s',currency:'USD'}
 const engineering={projects:[{id:'p'}],suppliers:[{id:'s'}],contracts:[{...common,id:'c'}],projectSuppliers:[],assets:[],cip:[],documents:[],assetChanges:[],transfers:[],progress:[],payments:[{...common,id:'x',amount:100,status:'已付清',fxRate:920,amountAOA:92000}],payables:[{...common,id:'b',amount:100}],allocations:[]}
 const batch={id:'b1',name:'来源',sheet:'明细',kind:2,count:1,date:'2026-12-01',time:'12:00',records:[{code:'2202',period:'2026-12',company:'测试',currency:'AOA',opening:'0',debit:'123.45',credit:'0',closing:'123.45'}]}
 const record={data:[],engineering,batches:[batch]},save=()=>s.set(key,JSON.stringify(record))
 save()
 engineering.payments[0].amountAOA=1
 assert.throws(save,/人工复核/)
 assert.throws(()=>s.replace(JSON.stringify(record)),/人工复核/)
 assert.equal(JSON.parse(s.get(key)).engineering.payments[0].amountAOA,92000)
 assert(s.history(key,{q:'写入失败'}).length)
 engineering.payments[0].amountAOA=92000
 const a={...common,id:'a',paymentId:'x',billId:'b',cents:6000,created:new Date().toISOString()}
 engineering.allocations=[a];save()
 engineering.allocations=[];assert.throws(save,/撤销核销/)
 a.voided=new Date().toISOString();a.reason='测试撤销';engineering.allocations=[a];record.batches=[];save()
 const json=s.exportJSON(),original=JSON.parse(json)
 assert.match(original.auditTrail.proofs[0].body,/123.45/)
 assert.equal(other.preview(json).logs,original.auditTrail.logs.length)
 other.replace(json,'完整导入','test.json','迁移验证')
 assert.equal(other.businessJSON(),s.businessJSON())
 const find=()=>other.history(key,{q:'迁入 · '}).filter(x=>x.kind==='逐笔核销')
 assert.equal(find().length,2)
 other.replace(json);assert.equal(find().length,2)
 assert(other.history(key,{q:'test.json'}).length)
 original.auditTrail.logs[0].actor='tampered'
 assert.throws(()=>other.replace(JSON.stringify(original)),/校验/)
 assert.equal(other.history('exampleV1').length,0)
 s.copy('manual');const file=s.list().find(r=>r.type==='manual').name
 s.recover(file,'测试恢复');assert(s.history(key,{q:file}).length)
 console.log('PASS unknown currency, AOA parity, one-sided balances, duplicates, restore validation, failure log, reversal, migration, provenance, archive integrity')
}finally{s.db.close();other.db.close();fs.rmSync(root,{force:true,recursive:true})}
