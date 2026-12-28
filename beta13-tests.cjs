'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const Store=require('./store.cjs'),W=require('./workbook.js'),Angola=require('./aoa.js')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'jh13-')),k='deskV1'
const db=new Store(dir),A=require('./ui-mock.cjs').mock(),{ctx,run,get}=A
const memory=new Map(),alerts=[]
let fail=false
ctx.localStorage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)}
ctx.alert=x=>alerts.push(x)
ctx.deskAsync=async()=>{}
ctx.desk=(op,key,v,source)=>{
 if(op==='readState')return {body:db.get(key),stamp:db.batchStamp(key)}
 if(op==='read')return key==='personal'?'1':db.get(key)
 if(op==='info')return {items:[]}
 if(op==='write'){if(fail)throw Error('模拟写入失败');return db.set(key,v,source)}
 if(op==='reportOnly')return db.reportOnly(key,v)
 if(op==='headerId')return require('node:crypto').createHash('sha256').update(v).digest('hex')
}
const file=(name,b)=>({name,size:b.length,arrayBuffer:async()=>b})
async function test(){
 db.set(k,'{"data":[]}')
 for(const f of ['input.js','app.js','fusion.js','ui-events.js'])run(fs.readFileSync(f,'utf8'))
 Object.assign(ctx,{WorkbookIO:W,Angola})
 run("jump('1');f.owner='我';dailyTab=2;jump('9');changeCheck('2025-08');jump('8')")
 assert.equal(run('reportMonth'),'2025-08')
 const beforeReport=db.get(k),oldReview=db.reviewHash(k,beforeReport,beforeReport)
 for(const text of ['核','核对','核对完毕']){get('reportText').value=text;run('storeReport()')}
 const afterReport=db.get(k)
 assert.throws(()=>db.set(k,beforeReport,'工程导入',undefined,{reviewHash:oldReview}),/复核后/)
 assert.equal(db.get(k),afterReport)
 assert.notEqual(db.reviewHash(k,afterReport,beforeReport),db.reviewHash('exampleV1',afterReport,beforeReport))
 const currentReview=db.reviewHash(k,afterReport,afterReport)
 assert.throws(()=>db.set(k,beforeReport,'工程导入',undefined,{reviewHash:currentReview}),/复核后/)
 assert.equal(db.get(k),afterReport)
 db.set(k,afterReport,'工程导入',undefined,{reviewHash:currentReview})
 const state=JSON.parse(db.get(k))
 assert.equal(state.reports[0].text,'核对完毕')
 assert.throws(()=>db.reportOnly(k,{expected:null,entry:state.reports[0]}),/变化/)
 assert.throws(()=>db.set(k,db.get(k),'工程导入',undefined,{reviewHash:'stale'}),/复核后/)
 run("jump('1')")
 assert.equal(run("f.owner==='我'&&dailyTab===2"),true)
 run("jump('ao')")
 run("jump('center');previousView()")
 assert.equal(run("fusionActiveKey()"),'ao')
 const pair=Angola.sample().map((s,i)=>file(i+'.xlsx',W.workbook([s])))
 ctx.files=pair
 await run('aoFiles(0,[files[1],files[0]])')
 assert.equal(run("aoPair[0]?.name"),'0.xlsx',run('aoMsg'))
 let release
 ctx.lateFile={name:'late.xlsx',arrayBuffer:()=>new Promise(resolve=>{release=resolve})}
 const delayed=run('aoFile(0,lateFile)')
 await run("aoFile(0,{name:'bad.xls'})")
 release(await pair[0].arrayBuffer());await delayed
 assert(!run('aoPair[0]||aoResult.length||aoBusy'))
 await run('Promise.all(files.map((f,i)=>aoFile(i,f)))')
 assert(run('aoResult.length&&!aoBusy'))
 fail=true;run('aoCommit()')
 assert(run('!batches.length&&aoPair[0]&&aoResult.length'))
 fail=false;run('aoCommit();aoCommit()')
 assert.equal(JSON.parse(db.get(k)).batches.length,2,alerts.join())
 run("jump('7')")
 ctx.sample=file('工作.xlsx',W.workbook([run('template14(true)[0]')]))
 await run('openImport(sample)')
 assert.equal(run('importState.info.ok.length'),2)
 assert(run('const oldInfo=importState.info;render();oldInfo===importState.info'))
 fail=true;run('applyImport()');assert(run('!data.length&&importState.raw'))
 fail=false;run('applyImport();applyImport()')
 assert.equal(JSON.parse(db.get(k)).data.length,2,alerts.join())
 assert.equal(memory.size,1)
 assert(run('JSON.parse(stateJSON().body).batches.filter(b=>b.aoa).every(b=>b.records===null)'))
 assert(run('Object.isFrozen(batches.find(b=>b.aoa).records[0])'))
 ctx.sample=file('财务.xlsx',W.workbook([run('template14(true)[1]')]))
 await run('openImport(sample)')
 db.db.exec("CREATE TEMP TRIGGER test_bad AFTER INSERT ON ledger BEGIN UPDATE ledger SET body='{}' WHERE batch=NEW.batch; END")
 const before=db.get(k)
 run('applyImport()')
 assert.equal(db.get(k),before)
 assert(alerts.at(-1).includes('入库明细不一致'),alerts.join())
 db.db.exec('DROP TRIGGER test_bad')
 run('applyImport()')
 assert.equal(JSON.parse(db.get(k)).batches[0].records.length,2)
 assert.equal(JSON.parse(db.get(k)).reports.find(r=>r.month==='2025-08').text,'核对完毕')
 if(process.argv.includes('--bench'))await bench()
 console.log('PASS Beta13 SQLite report, stale reviews, navigation, file races, XLSX, mapping, retry, double submit, injected corruption rollback')
}
async function bench(){
 const records=Array.from({length:100000},(_,i)=>({period:'2026-11',company:'测试',code:'2202',voucher:'V'+Math.floor(i/2),line:String(i%2+1),currency:'AOA',[i%2?'credit':'debit']:'100.01'}))
 const state={data:[],batches:[{id:'b',name:'模拟',kind:1,date:'2026-11-30',time:'12:00',sheet:'明细',count:records.length,records}]}
 db.set(k,JSON.stringify(state))
 run("load();jump('8')")
 const t=performance.now()
 for(const ch of '核对完毕。'){get('reportText').value+=ch;run('storeReport()')}
 console.log('100k report 5 edits ms',performance.now()-t)
 assert(JSON.parse(db.get(k)).reports[0].text.endsWith('核对完毕。'))
 run("jump('7')")
 const sheet=run('template14(true)[1]')
 const rows=sheet.rows.slice(1)
 sheet.rows=[sheet.rows[0],...Array.from({length:10000},(_,i)=>{
  const r=rows[i%2].slice();r[r.indexOf('记-0001')]='记-'+Math.floor(i/2);return r
 })]
 ctx.big=file('测试.xlsx',W.workbook([sheet]))
 ctx.requestAnimationFrame=()=>{}
 ctx.setTimeout=setTimeout
 await run('openImport(big)')
 assert.equal(run('importState.info?.ok.length'),10000)
 const start=performance.now()
 run('for(let i=0;i<10;i++){importState.previewPage=i;render()}')
 console.log('10k 10 page changes ms',performance.now()-start)
 const parsed=Angola.sample().map((s,i)=>Angola.parse(s.rows.map((r,j)=>({number:j+1,cells:r.map(x=>({text:String(x)}))})),i))
 const ledger=parsed[1]
 ledger.records=Array.from({length:50000},(_,i)=>({...ledger.records[i%ledger.records.length],line:i+1}))
 ctx.parsed=parsed.map((p,i)=>({...p,kind:2-i,group:'test',aoa:true,revision:1}))
 run("batches=parsed;jump('ap');apChange('mode','ledger')")
 const a=performance.now()
 run("for(let i=0;i<2;i++)for(const cur of ['USD','EUR','CNY','AOA',''])apChange('currency',cur)")
 console.log('50k 10 AP currency changes ms',performance.now()-a)
}
test().finally(()=>{db.db.close();fs.rmSync(dir,{recursive:true,force:true})})
