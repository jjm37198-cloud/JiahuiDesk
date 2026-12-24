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
 const sample=ctx.Angola.sample(),paths=process.argv.slice(2)
 for(const i of [0,1]){
  const bytes=paths.length?fs.readFileSync(paths[i]):WorkbookIO.workbook([sample[i]])
  ctx.file={name:'test.xlsx',arrayBuffer:async()=>bytes}
  await run('aoFile('+i+',file)')
  assert(run('!!aoPair['+i+']'),run('aoMsg'))
 }
 const n=paths.length?1600:8
 assert.equal(run('aoResult.length'),n)
 assert(run("aoResult.every(x=>x[4]==='一致')"))
 console.time('save')
 run('aoCommit();load();aoHistory(0)')
 console.timeEnd('save')
 run('aoRead=false;aoCommit()')
 assert.equal(run('batches.length'),2)
 run("aoPair=JSON.parse(JSON.stringify(aoPair));aoPair[1].records[0].drBase=String(+aoPair[1].records[0].drBase+1);aoPreview();aoCommit()")
 assert.equal(run('aoResult.filter(x=>x[4]!=="一致").length'),1)
 assert.equal(run('aoResult[0][12]'),'-1.00')
 assert.equal(run('batches.length'),2)
 assert.match(run('aoMsg'),/异常/)
 run(`aoHistory(0);aoRead=false;aoPair=JSON.parse(JSON.stringify(aoPair))
 const revised=aoPair[1].records.at(-1),rawRow=JSON.parse(revised.source)
 rawRow[10]=revised.summary=revised.summary+'（复核）';revised.source=JSON.stringify(rawRow)
 aoPreview();aoCommit()`)
 assert.equal(run('batches.length'),4)
 for(const i of [0,1]){
  const sheet=JSON.parse(JSON.stringify(sample[i]).replaceAll('2026-11','2026-12'))
  const bytes=WorkbookIO.workbook([sheet])
  ctx.file={name:'dec.xlsx',arrayBuffer:async()=>bytes}
  await run('aoFile('+i+',file)')
 }
 run('aoCommit();load()')
 db.db.close();db=new Store(dir);run('load()')
 assert.equal(run('batches.length'),6)
 for(const [i,end,rev,num,bad] of [[0,'2026-12',1,8,0],[2,'2026-11',2,n,0],[4,'2026-11',1,n,0]]){
  run('aoHistory('+i+')')
  assert.equal(run('aoPair[0].end'),end);assert.equal(run('aoPair[1].revision'),rev)
  assert.equal(run('aoResult.length'),num)
  assert.equal(run('aoResult.filter(x=>x[4]!=="一致").length'),bad)
 }
 console.log('PASS period isolation, duplicate import, revision history, restart',n,'groups, peak MiB',process.resourceUsage().maxRSS/1024)
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{db.db.close();fs.rmSync(dir,{recursive:true,force:true})})
