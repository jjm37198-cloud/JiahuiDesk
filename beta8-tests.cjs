'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const I=require('./input.js'),F=require('./finance.js'),Store=require('./store.cjs'),gate=require('./gate.cjs')
const html=fs.readFileSync('engineering.html','utf8')
assert(html.includes(fs.readFileSync('input.js','utf8')))
assert(fs.readFileSync('index.html','utf8').includes('<script src="input.js"></script><script src="app.js">'))
for(const field of ['files','asarUnpack'])assert(require('./package.json').build[field].includes('input.js'))
const pay={id:'p1',projectId:'p',payee:'Vendor',amount:2.01,currency:'USD',fxRate:950,status:'已付清',payDate:'2026-12-01'}
const expected=I.checked(F,'payments',pay,true)
for(const amount of ['2.01',' ２.０１０ ','+02.0100',2.01]){
 const candidate={...pay,currency:' US$ ',payDate:'2026年12月1日',amount,fxRate:'950.00'}
 assert.deepEqual(I.checked(F,'payments',candidate,true),expected)
 assert.equal(I.fingerprint('payments',candidate),I.fingerprint('payments',pay))
}
assert.equal(expected.amountAOA,1909.5)
assert.equal(I.currency('Ｋｚ'),'AOA')
assert.equal(I.date('2026/2/29'),null)
assert.equal(I.date('2024/2/29'),'2024-02-29')
assert.equal(I.number('1,234.56'),1234.56)
for(const amount of ['1.001','1,23','1e2','2.0100000000000001','90071992547409.91',true,Infinity])assert.equal(I.inspect(F,'payments',{...pay,amount}).level,'error',String(amount))
assert.throws(()=>I.checked(F,'payments',{...pay,fxGainLoss:2,contractRate:950}),/汇兑/)
assert.throws(()=>I.checked(F,'contracts',{...pay,amountNet:1}),/不含税/)
assert.throws(()=>I.checked(F,'progress',{...pay,planAmount:2.01,planAmountAOA:1909}),/进度折算金额/)
assert.equal(I.ledgerKey({company:' A ',voucher:'Ｖ',line:'01'},1),I.ledgerKey({company:'a',voucher:'v',line:'1'},1))
const manual={id:'t',title:'手工凭证',company:'公司',period:'2026-01',code:'1001',voucher:'V1',line:'01'}
const ledger={data:[manual],batches:[{id:'b',kind:1,name:'账本',records:[{...manual,line:'1'}]}]}
assert.equal(I.ledgerWarnings(ledger,{}).length,1)
assert.equal(I.ledgerWarnings(ledger,ledger).length,0)
assert.equal(I.ledgerWarnings(ledger,{data:[manual]}).length,1)
const eng={...Object.fromEntries(Object.keys(I.labels).map(k=>[k,[]])),projects:[{id:'p',name:'项目'}],payments:[expected]}
const draft={data:[],engineering:eng},raw=JSON.stringify(draft),k='deskV1'
const root=fs.mkdtempSync(path.join(os.tmpdir(),'jh-beta8-')),db=new Store(root)
try{
 db.set(k,raw)
 const before=db.get(k)
 const changed=structuredClone(draft)
 changed.engineering.payments.push({...expected,id:'other',payee:' ＶＥＮＤＯＲ '})
 const duplicate=JSON.stringify(changed)
 let prompted=0
 db.review=items=>{prompted++;assert.match(items[0],/疑似重复.*p1.*other/);return false}
 assert.throws(()=>db.set(k,duplicate,'工程导入'),/取消/)
 assert.equal(prompted,1);assert.equal(db.get(k),before)
 db.review=()=>true
 for(const x of [{amountAOA:1909},{payDate:'2026-02-29'},{fxRate:0},{projectId:'missing'}]){
  const data=structuredClone(draft);Object.assign(data.engineering.payments[0],x)
  const text=JSON.stringify(data)
  for(const op of [()=>db.set(k,text),()=>db.preview(text),()=>db.replace(text)])assert.throws(op)
  assert.equal(db.get(k),before)
 }
 db.set(k,duplicate,'工程导入')
 assert.equal(JSON.parse(db.get(k)).engineering.payments.length,2)
 assert.deepEqual(gate.changes(changed,changed,'日常保存'),[])
 assert.equal(db.inspection(k),'')
 console.log('PASS Beta8 shared precision, duplicate review, atomic rejection and restore parity')
}finally{db.db.close();fs.rmSync(root,{recursive:true,force:true})}
