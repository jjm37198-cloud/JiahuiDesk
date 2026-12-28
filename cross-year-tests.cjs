'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const A=require('./aoa.js'),W=require('./workbook.js'),G=require('./gate.cjs'),Store=require('./store.cjs')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'jh-crossyear-'))
const id=JSON.stringify(['220201','甲','AOA'])
async function test(){
 const period={start:'2024-01',end:'2026-11',confirmed:true,base:'AOA'}
 const cols=[{1:0,10:1,5:2,18:3,19:4,20:5,21:6,22:7,23:8,24:9,25:10,26:11,27:12},
 {5:0,9:1,8:2,date:3,10:4,13:5,15:6,16:7,17:8,18:9,19:10,20:11,21:12}]
 const data=[[['220201','甲','AOA','贷',5,5,0,0,150,150,'贷',155,155]],
 [['','期初余额','',0,5],['2024-02-29','材料','1',100,105],['2025-01-01','上年结转','',0,105],['2026-11-02','服务','2',50,155]]
 .map(([d,s,v,c,b])=>['220201','甲','AOA',d,s,v,0,0,c,c,'贷',b,b])]
 const pair=[],sheets=[]
 for(const k of [0,1]){
  const wb=await W.openWorkbook(W.workbook([{name:'无表头',rows:data[k]}]),'raw.xlsx')
  const rows=await wb.rows(0);sheets.push(rows)
  assert.throws(()=>A.parse(rows,k),/表头/)
  const b=A.parse(rows,k,{...period,columns:cols[k]})
  pair.push({...b,aoa:true,count:b.records.length,name:'raw.xlsx',sheet:'无表头',date:'2026-11-30',time:'11:00',group:'g',id:'g'+k,kind:2-k,revision:1})
 }
 G.ledgers(pair)
 const detail=pair[1].records
 assert.equal(detail[1].date,'2024-02-29')
 assert.equal(detail[2].carry,'2025')
 assert.deepEqual(A.datedCredits(detail,period.end).get(id).map(A.fmt),['50.00','0.00','100.00','0.00','0.00','0.00','5.00'])
 const partial={...detail[3],dr:'10',cr:'0',close:'-145'}
 assert.equal(A.datedCredits([...detail,partial],period.end).get(id).at(-1),A.money('145'))
 assert.equal(A.datedCredits([{...detail[1],date:'2021-11-30',close:'-100'}],period.end).get(id)[5],A.money('100'))
 const tamper=(fn,match)=>{const x=structuredClone(pair);fn(x);assert.throws(()=>G.ledgers(x),match)}
 tamper(x=>x[1].records[1].date='2026-02-28',/日期/)
 tamper(x=>x[0].manual.columns[5]=0,/重复/)
 tamper(x=>x[0].start=x[0].manual.start='2023-01',/期间/)
 tamper(x=>x[0].manual.confirmed=false,/复核/)
 const parse=(patch={},rows=sheets[1])=>A.parse(rows,1,{...period,columns:cols[1],...patch})
 assert.throws(()=>parse({confirmed:false}),/人工复核/)
 assert.throws(()=>parse({columns:{...cols[1],date:null,month:3,day:4,10:13}}),/年份/)
 const serial=structuredClone(sheets[1])
 serial[1].cells[3].text='45351'
 assert.equal(parse({},serial).records[1].date,'2024-02-29')
 assert.throws(()=>parse({start:'2024-03'}),/期间/)
 assert.throws(()=>parse({start:'2027-01'}),/起止/)
 const bad=structuredClone(sheets[1]);bad[2].cells[11].text='104'
 assert(A.reconcile(pair[0].records,parse({},bad).records).some(r=>r[4]!=='一致'))
 assert.throws(()=>G.checkLocked({batches:pair},{batches:[]},['2024-02']),/锁定/)
 const db=new Store(dir)
 try{db.set('deskV1',JSON.stringify({data:[],batches:pair}))}finally{db.db.close()}
 const reopened=new Store(dir)
 try{
  const saved=JSON.parse(reopened.get('deskV1')).batches
  G.ledgers(saved);assert.equal(saved[1].records[1].original,detail[1].original)
 }finally{reopened.db.close()}
 for(const [k,s] of A.sample().entries()){
  const rows=s.rows.map((r,n)=>({number:n+1,cells:r.map(x=>({text:String(x).replace('2026-01～','2024-03～')}))}))
  if(k){
   assert.throws(()=>A.parse(rows,k),/年份/)
   for(const row of rows.slice(-4))row.cells[0].text='2025'
  }
  assert.equal(A.parse(rows,k).start,'2024-03')
 }
 console.log('PASS headerless XLSX, dates, annual carry, aging, lock, source verification and SQLite reopen')
}
test().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>fs.rmSync(dir,{recursive:true,force:true}))
