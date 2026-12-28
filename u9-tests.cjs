'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const A=require('./aoa.js'),W=require('./workbook.js'),G=require('./gate.cjs'),Store=require('./store.cjs')
const root=fs.mkdtempSync(path.join(os.tmpdir(),'jh-u9-'))
async function test(){
 const names=['美元','人民币','欧元','宽扎'],codes=['C009','C001','C005','C019']
 const h=[
 ['会计科目1级','','会计科目末级','','原币','','供应商','会计年度','会计期间','','摘要','凭证类型','凭证号','单价','借方','','贷方','','余额','',''],
 ['编码','名称','编码','名称','编码','名称','名称','','','','','','','','原币','本币','原币','本币','方向','原币','本币']]
 for(const margin of [0,1,2]){
  const pair=[]
  for(const k of [0,1]){
   const headers=k?h:A.sample()[0].rows.slice(3,5).map(r=>r.slice(1))
   const rows=[[k?'明细账':'发生额及余额表'],['期间：2024-01～2026-11','本币名称：宽扎'],...headers]
   if(!k)rows.push(['2202','应付账款'])
   for(let i=0;i<4;i++){
    const vendor='测试单位'+i
    if(k){
     rows.push(['2202','应付账款','220201','应付明细',codes[i],names[i],vendor,'2024','09','','采购','记','001','',0,0,25,25,'贷',25,25])
     for(const s of ['当前合计','当前累计','本期合计','本年累计'])rows.push([...Array(10).fill(''),s,'','','',0,0,25,25,'贷',25,25])
    }else rows.push(['220201','应付明细',codes[i],'',names[i],'','','','V'+i,vendor,...Array(7).fill(''),'平',0,0,0,0,25,25,'贷',25,25])
   }
   if(k)rows.push(['核算单位：测试'],['账簿：测试'])
   const wb=await W.openWorkbook(W.workbook([{name:'U9',rows:rows.map(r=>[...Array(margin).fill(''),...r])}]),'u9.xlsx')
   const sheet=await wb.rows(0),b=A.parse(sheet,k)
   assert.equal(b.records.length,4);assert.equal(b.skipped,k?18:1)
   assert.deepEqual(b.records.map(r=>r.currency),['USD','CNY','EUR','AOA'])
   pair.push({...b,name:'u9.xlsx',sheet:'U9',aoa:true,group:'g',revision:1,id:'b'+k,kind:2-k,date:'2026-11-30',time:'10:00',count:4})
   const bad=(j,value,reason)=>{const copy=structuredClone(sheet);copy[k?4:5].cells[j+margin]={text:value};assert.throws(()=>A.parse(copy,k),reason)}
   bad(k?4:2,'C001',/冲突/);bad(k?6:9,'',/供应商/)
   if(k){bad(8,'13',/期间/);bad(12,'',/凭证/);bad(7,'2023',/期间/)}
  }
  G.ledgers(pair)
  const list=pair[1].records
  assert.equal(list[0].date,'2024-09')
  for(const a of A.datedCredits(list,pair[1].end).values())assert.equal(a[2],A.money('25'))
  const db=new Store(path.join(root,String(margin)))
  try{db.set('deskV1',JSON.stringify({data:[],batches:pair}));G.ledgers(JSON.parse(db.get('deskV1')).batches)}finally{db.db.close()}
  list[0].date='2025-09';assert.throws(()=>G.ledgers(pair),/日期/)
 }
 console.log('PASS U9 monthly XLSX, currency, totals, source checks, aging, SQLite')
}
test().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>fs.rmSync(root,{recursive:true,force:true}))
