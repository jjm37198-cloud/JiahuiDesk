'use strict'
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),os=require('os'),F=require('./finance.js'),Store=require('./store.cjs')
const root=fs.mkdtempSync(path.join(os.tmpdir(),'beta4-')),db=new Store(root),key='deskV1'
const co={projectId:'p',supplierId:'s',currency:'AOA'},a={...co,id:'x',contractId:'c',amount:100,status:'已付清'}
const eng={projects:[{id:'p'}],suppliers:[{id:'s'}],contracts:[{...co,id:'c'}],payments:[a],payables:[{...a,id:'b'}],progress:[],transfers:[],assets:[],assetChanges:[],projectSuppliers:[],documents:[],cip:[{id:'i',projectId:'p',amount:114,currency:'AOA',taxMode:'含税',taxRate:14,amountNetAOA:100}]}
const initial={data:[],engineering:eng}
try{
 db.set(key,JSON.stringify(initial))
 const before=db.businessJSON()
 function reject(edit,re){
  const v=structuredClone(initial);edit(v.engineering,v)
  const raw=JSON.stringify(v)
  for(const fn of [()=>db.preview(raw),()=>db.replace(raw),()=>db.set(key,raw)])assert.throws(fn,re)
  assert.equal(db.businessJSON(),before)
 }
 for(const x of [-1,0,0.001,'NaN',null,true,'1e50'])reject(e=>e.payments[0].amount=x,/金额|精度/)
 reject(e=>e.transfers=[{id:'t',amount:100.01,fromProjectIds:['p']}],/转固/)
 reject(e=>e.cip[0].amountNetAOA=114,/不含税/)
 reject(e=>e.payables[0].currency='USD',/冲突/)
 reject(e=>e.projects.push({id:1},{id:'1'}),/编号/)
 reject(e=>e.progress=['a','b'].map(id=>({id,month:'2026-01',projectId:'p',stage:'工程'})),/同月/)
 for(const k of ['projects','suppliers','contracts'])reject(e=>e[k]=[],/引用/)
 reject((e,v)=>v.batches=[{id:'b',kind:1,name:'修订',sheet:'明细',date:'2026-12-01',time:'12:00',count:2,records:[{code:'2202',period:'2026-12',company:'测试',currency:'AOA',line:'1',voucher:'记1',debit:'100'},{code:'1002',period:'2026-12',company:'测试',currency:'AOA',line:'2',voucher:'记1',credit:'99.99'}]}],/借贷不平/)
 const doc={id:'d',title:'凭证',filename:'凭证.pdf',size:2,category:'财务',tags:'',note:'',link:'',hash:'a'.repeat(64),updated:'2026-11-30',star:true}
 assert.throws(()=>db.preview(JSON.stringify({...initial,docs:[doc]})),/凭证.pdf/)
 const assets=[{id:'a',cardNo:'A',originalValue:150}],changes=[{id:'u',cardNo:'A',applied:true}]
 db.set(key,JSON.stringify({data:[],engineering:{...eng,assets,assetChanges:changes}}))
 assert.throws(()=>db.set(key,JSON.stringify({...initial})),/生效/)
 const pool={cip:[eng.cip[0],{...eng.cip[0],projectId:'q'}],transfers:[{amount:100,fromProjectIds:['p','q']},{amount:100,fromProjectIds:['p']}]}
 F.capacity(pool);pool.transfers.push({amount:0.01,fromProjectIds:['q']});assert.throws(()=>F.capacity(pool),/转固/)
 assert(fs.readFileSync('engineering.html','utf8').includes(fs.readFileSync('finance.js','utf8')))
 console.log('PASS Beta4 money, transfer pool, CIP, journal, IDs, references, restoration, applied changes, missing files, duplicate periods')
}finally{db.db.close();fs.rmSync(root,{recursive:true,force:true})}
