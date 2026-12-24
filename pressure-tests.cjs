'use strict'
const {spawnSync}=require('node:child_process'),Store=require('./store.cjs'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict')
const count=Number(process.argv[2])
if(!count){
 for(const n of [50000,100000])for(let i=1;i<=3;i++){
  const p=spawnSync(process.execPath,[__filename,String(n)],{stdio:'inherit'})
  assert.equal(p.status,0)
 }
}else{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'desk-load-')),s=new Store(dir),key='deskV1'
 try{
  const records=Array.from({length:count},(_,i)=>({period:'2026-11',company:'测试',code:'2202',voucher:'V'+Math.floor(i/2),line:String(i%2+1),currency:'AOA',vendor:'单位'+i%500,[i%2?'credit':'debit']:'100.01'}))
  const state={data:[],batches:[{id:'b',name:'模拟',kind:1,date:'2026-11-30',time:'12:00',sheet:'明细',count,records}]}
  const time=fn=>{const start=performance.now();fn();return Math.round(performance.now()-start)}
  const write=()=>s.set(key,JSON.stringify(state))
  const times=[time(write),time(()=>assert.equal(JSON.parse(s.get(key)).batches[0].records.length,count)),time(()=>assert.equal(s.db.prepare("select count(*) n from ledger where space=? and json_extract(body,'$.period')='2026-11' and json_extract(body,'$.code')='2202'").get(key).n,count))]
  state.data.push({id:'1',title:'检查',module:'台账核对',priority:'高',status:'进行中'})
  times.push(time(write),time(()=>assert(s.exportJSON().length>count)))
  console.log(JSON.stringify({count,times,peakMiB:Math.ceil(process.resourceUsage().maxRSS/1024)}))
 }finally{s.db.close();fs.rmSync(dir,{recursive:true,force:true})}
}
