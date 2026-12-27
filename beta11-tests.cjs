'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const Store=require('./store.cjs'),A=require('./aoa.js'),W=require('./workbook.js'),gate=require('./gate.cjs'),Rules=require('./rules.cjs')
const root=fs.mkdtempSync(path.join(os.tmpdir(),'jh11-')),key='deskV1'
const store=new Store(root)
async function pair(month,factor){
 const result=[]
 for(const [i,s] of A.sample().entries()){
  s.rows=JSON.parse(JSON.stringify(s.rows).replaceAll('2026-11',month))
  for(const j of i?[15,16,20,21]:[21,22,26,27])s.rows.at(-4)[j]*=factor
  const wb=await W.openWorkbook(W.workbook([s]),'sample.xlsx')
  const raw=A.parse(await wb.rows(0),i)
  result.push({...raw,id:month+i,kind:2-i,aoa:true,group:month,revision:1,
   date:'2026-12-01',time:'10:00',name:'sample',sheet:s.name,count:raw.records.length})
 }
 return result
}
async function run(){
 const nov=await pair('2026-11',1),dec=await pair('2026-12',1),changed=await pair('2026-12',2)
 const state=batches=>JSON.stringify({data:[],batches})
 store.set(key,state(nov));store.lockPeriod('2026-11')
 const old=store.get(key)
 assert.throws(()=>store.set(key,state([...changed,...nov])),/已锁定/)
 assert.equal(store.get(key),old)
 store.set(key,state([...dec,...nov]))
 store.lockPeriod('2026-12')
 const bad=structuredClone(nov),r=bad[1].records[0],raw=JSON.parse(r.source)
 raw[7]=raw[8]='';r.source=JSON.stringify(raw)
 assert.throws(()=>gate.ledgers(bad),/币种/)
 const batch=period=>({batches:[{id:'same',records:[{period}]}]})
 assert.throws(()=>gate.checkLocked(batch('2026-12'),batch('2026-11'),['2026-11']),/锁定/)
 const row=(id,fxRate,day='01')=>({id,payDate:'2026-11-'+day,fxRate,currency:'USD'})
 const flags=(before,after)=>Rules.warnings({payments:[...before,after]},{payments:before})
 const refs=[row('a',900),row('b',1800)]
 assert.deepEqual(flags(refs,row('c',900,'02')),flags([...refs].reverse(),row('c',900,'02')))
 assert(flags(refs,row('c',900,'02')).some(x=>x.includes('分歧')))
 assert(!flags([row('old',900),row('future',1800,'10')],row('c',900,'02')).length)
 for(let b=80000;b<120000;b+=5)for(const side of [4,6])for(const d of [-1,0,1]){
  const notes=flags([row('old',b/100)],row('new',(b*side/5+d)/100,'02'))
  assert.equal(notes.length,Number(side===4?d<0:d>0))
 }
 console.log('PASS Beta11 locked cumulative XLSX, restore guards, source currencies, chronological references and 48000 boundaries')
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{store.db.close();fs.rmSync(root,{recursive:true,force:true})})
