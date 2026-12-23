'use strict'
const assert=require('node:assert/strict'),Store=require('./store.cjs'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),Angola=require('./aoa.js')
const pair=Angola.sample().map((s,i)=>Angola.parse(s.rows.map((r,n)=>({number:n+1,cells:r.map(t=>({text:String(t)}))})),i).records)
function check(b,l){const errors=[],rows=Angola.reconcile(b,l,errors);return {errors,rows}}
const b=pair[0][0],line=pair[1][0]
const one={...line,dr:'60.01',drBase:'54009',close:'60.01',closeBase:'54009',line:'18'}
const two={...line,dr:'39.99',drBase:'35991',line:'21'}
assert.equal(check([b],[one,two]).errors.length,0)
const bad=check([b],[{...one,closeBase:'54008'},two])
assert.equal(bad.rows[0][4],'一致')
assert.match(bad.rows[1][4],/逐行异常/)
assert.deepEqual(bad.errors.map(x=>[x[0],x[13]]),[['18','-1.00'],['21','1.00']])
assert.match(check([b],[{...line,close:'100.0000000001'}]).rows[0][4],/明细期末/)
assert(check([b],[one,{...two,date:'2026-01-01'}]).errors.some(x=>x.includes('日期逆序')))
const opening={...one,age:'账龄待确认',dr:'0',drBase:'0'}
assert.equal(check([{...b,openDir:'借',open:'60.01',openBase:'54009',dr:two.dr,drBase:two.drBase}],[opening,two]).errors.length,0)
assert(check([b],[opening,opening]).errors.some(x=>x.includes('重复期初')))
assert.equal(check(...pair).errors.length,0)
const root=fs.mkdtempSync(path.join(os.tmpdir(),'p0-')),k='deskV1'
let db=new Store(root)
try{
 const common={projectId:'p',contractId:'c',supplierId:'s',currency:'USD'}
 const e={projects:[{id:'p'}],suppliers:[{id:'s'}],contracts:[{...common,id:'c'}],projectSuppliers:[],assets:[],cip:[],documents:[],assetChanges:[],transfers:[],progress:[],
  payments:[{...common,id:'x',amount:100,fxRate:920,status:'已付清'}],payables:[{...common,id:'a',amount:60},{...common,id:'b',amount:40}],allocations:[]}
 const write=()=>db.set(k,JSON.stringify({data:[],engineering:e}))
 write()
 const a={...common,id:'i',paymentId:'x',billId:'a',cents:6000,created:new Date().toISOString()}
 e.allocations.push(a,{...a,id:'j',billId:'b',cents:4000});write()
 const history=()=>db.history(k,{q:'逐笔核销'})
 assert.equal(history().length,2);assert.equal(history()[0].tx,history()[1].tx)
 assert.equal(db.history('exampleV1').length,0)
 const snap=db.businessJSON()
 for(const diff of [{id:'j'},{contractId:'wrong'},{currency:'AOA'},{supplierId:'unknown'},{projectId:'other'},{billId:'xx'},{cents:0},{cents:1.5},{cents:6001},{voided:'invalid'}]){
  e.allocations[0]={...a,...diff};assert.throws(write);assert.equal(db.businessJSON(),snap)
 }
 e.allocations[0]=a
 e.payments[0].amount=99;assert.throws(write);e.payments[0].amount=100
 e.payments[0].status='未付款';assert.throws(write);e.payments[0].status='已付清'
 assert.equal(history().length,2)
 db.db.close();db=new Store(root);assert.equal(db.businessJSON(),snap)
 a.voided=new Date().toISOString();a.reason='原单错误';write()
 assert.equal(history()[0].action,'撤销核销');assert.equal(JSON.parse(history()[0].current).reason,a.reason)
 e.payables.shift();write()
 const removed=db.history(k,{q:'删除'})[0];assert.equal(JSON.parse(removed.prior).amount,60);assert.equal(removed.current,null)
 db.replace(snap);assert.equal(db.businessJSON(),snap)
 assert(db.history(k,{q:'完整导入'}).length>0);assert(db.history(k,{q:'删除'}).length>0)
 assert.throws(()=>db.db.exec('DELETE FROM audit'),/只读/)
 db.db.exec("CREATE TEMP TRIGGER fail_log BEFORE INSERT ON audit BEGIN SELECT RAISE(ABORT,'test failure'); END")
 assert.throws(write,/test failure/);assert.equal(db.businessJSON(),snap)
 console.log('PASS running balances, direction, opening, source rows, payment limits, audit isolation, reversal, restore, atomic failure')
}finally{db.db.close();fs.rmSync(root,{recursive:true,force:true})}
