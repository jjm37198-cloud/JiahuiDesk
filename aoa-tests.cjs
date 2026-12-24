'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),vm=require('node:vm')
const assert=require('node:assert/strict'),Store=require('./store.cjs'),WorkbookIO=require('./workbook.js')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'jm-automation-'))
let db=new Store(dir,'1.3.0')
const k='deskV1',el={},get=id=>el[id]??={showModal(){this.open=true},close(){this.open=false},classList:{add(){},remove(){}}}
const ctx=vm.createContext({document:{getElementById:get},crypto,WorkbookIO,console,alert:m=>{throw Error(m)},confirm:()=>true,setInterval(){},FormData:class extends Map{constructor(f){super(f?.values||[])}},
 desk:(op,key,v)=>{switch(op){case 'read':return db.get(key);case 'write':return db.set(key,v);case 'manual':return db.copy('manual');case 'info':return {items:db.list()};default:throw Error(op)}}})
const run=s=>vm.runInContext(s,ctx)
const js=fs.readFileSync(path.join(__dirname,'input.js'),'utf8')+'\n;'+fs.readFileSync(path.join(__dirname,'app.js'),'utf8')
function assertEq(src,value){assert.deepEqual(JSON.parse(JSON.stringify(run(src))),value,src)}
async function main(){
 ctx.Angola=require('./aoa.js')
 run(js);run('go(7);aoReset(true);render()')
 const sample=ctx.Angola.sample()
 for(const [i,s] of sample.entries()){
 const bytes=WorkbookIO.workbook([s])
 if(process.env.AOA_SAMPLE)fs.writeFileSync('../'+s.name+'-练习.xlsx',bytes)
 ctx.file={name:s.name+'.xlsx',arrayBuffer:async()=>bytes}
 await run('aoFile('+i+',file)')
 assert(run('!!aoPair['+i+']'),run('aoMsg'))
 }
 assert.equal(run('aoResult.length'),8)
 assert(run("aoResult.every(r=>r[4]==='一致')"))
 run('aoCommit();load()')
 db.db.close();db=new Store(dir)
 run('load();aoHistory(0)')
 assert.equal(run('aoResult.length'),8)
 run('aoRead=false;aoCommit()')
 assert.equal(run('batches.length'),2)
 run("aoPair=structuredCopy(aoPair)".replace('structuredCopy(aoPair)','JSON.parse(JSON.stringify(aoPair))'))
 run("aoPair[1].records[0].dr='100.000001';aoPreview();aoCommit()")
 assert.equal(run('batches.length'),2)
 assert.match(run('aoMsg'),/异常/)
 assert.equal(run('aoResult[0][12]'),'-0.000001')
 run(`aoHistory(0);aoRead=false;aoPair=JSON.parse(JSON.stringify(aoPair))
 const revised=aoPair[1].records.at(-1),rawRow=JSON.parse(revised.source)
 rawRow[10]=revised.summary=revised.summary+'（复核）';revised.source=JSON.stringify(rawRow)
 aoPreview();aoCommit()`)
 assert.equal(run('batches.length'),4)
 const rows=sample[0].rows.map((r,i)=>({number:i+1,cells:r.map(t=>({text:String(t)}))}))
 rows.at(-1).cells[25].text='平'
 assert.throws(()=>ctx.Angola.parse(rows,0),/方向/)
 rows.at(-1).cells[25].text='借'
 const big=ctx.Angola.parse([...rows,...Array(16839).fill(rows.at(-1))],0)
 assert.equal(big.records.length,16843)
 console.log('PASS AOA dual XLSX, 4 currencies, direction, 16843 rows, SQLite restart, revisions and exact differences')
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{db.db.close();fs.rmSync(dir,{recursive:true,force:true})})
