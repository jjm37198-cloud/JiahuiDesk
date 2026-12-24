'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict')
const Store=require('./store.cjs'),Safety=require('./safety.cjs')
const root=fs.mkdtempSync(path.join(os.tmpdir(),'jh-safety-')),store=new Store(root)
try{
 let a=new Safety(store)
 const v={data:[]},write=()=>store.set('deskV1',JSON.stringify(v)),file=path.join(root,'test.json')
 const add=()=>v.data.push({id:String(v.data.length),title:'工作',module:'检查',priority:'中',status:'进行中'})
 const t=new Date(2026,11,23,12).getTime()
 a.patch({first:t})
 for(let i=0;i<29;i++)add()
 write();assert(!a.info(t).remind)
 add();write();assert(a.info(t).remind)
 assert.equal(a.exportTo(null),false);assert(a.info(t).remind)
 assert(a.exportTo(file,t));assert.equal(fs.readFileSync(file,'utf8'),store.exportJSON())
 assert(!a.info(t).remind);assert(a.info(t+604800000).remind)
 assert.throws(()=>a.exportTo(file,t+1));assert.equal(a.info(t).last,t)
 a=new Safety(store);assert(a.info(t).error);a.exportTo(path.join(root,'test2.json'),t)
 assert(!a.info(t).error)
 v.batches=[{id:'b',kind:1,name:'明细',sheet:'凭证',count:30,date:'2026-12-01',time:'10:00',records:Array.from({length:30},(_,i)=>({code:'2202',period:'2026-12',company:'测试',currency:'AOA',voucher:String(i>>1),line:String(i),[i%2?"credit":"debit"]:"1"}))}]
 write();assert(a.info(t).remind)
 a.configure(root);let folder=a.state.folder
 assert(a.info().size>0)
 const first=fs.readdirSync(folder)[0]
 assert.equal(fs.readFileSync(path.join(folder,first),'utf8'),store.exportJSON())
 fs.renameSync(folder,folder+'-offline')
 a.tick();assert(a.info().problem)
 fs.renameSync(folder+'-offline',folder);a.tick();assert(!a.info().problem)
 a.tick(Date.now()+86400000);assert.equal(fs.readdirSync(folder).length,2)
 a.configure('');a.tick();assert(fs.existsSync(path.join(folder,first)))
 console.log('PASS local export, 30 records, 7 days, cancellation, restart, daily second folder and reconnection')
}finally{store.db.close();fs.rmSync(root,{recursive:true,force:true})}
