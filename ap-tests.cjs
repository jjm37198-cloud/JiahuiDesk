const vm=require('vm'),fs=require('fs'),assert=require('assert')
function mock(){
const els={},get=k=>els[k]??={value:'',innerHTML:'',style:{},appendChild(){},setAttribute(){},replaceChildren(f){this.child=f},classList:{add(){},remove(){},toggle(){}},showModal(){this.open=true},close(){},addEventListener(){},querySelectorAll:()=>[],querySelector:get}
const ctx=vm.createContext({queueMicrotask,scrollTo(){},innerWidth:1280,crypto,console,alert:console.log,confirm:()=>true,Blob,TextEncoder,TextDecoder,atob,btoa,URL,document:{getElementById:get,createElement:get,querySelector:get,querySelectorAll:()=>[],body:get('body'),addEventListener(){}},setInterval(){},setTimeout(){},clearTimeout(){},addEventListener(){},FormData:class extends Map{constructor(){super()}}})
ctx.window=ctx.self=ctx;ctx.run=s=>vm.runInContext(s,ctx);ctx.get=get;return ctx}
const outer=mock()
function runHtml(ctx,s){for(const m of s.matchAll(/<script>([\s\S]*?)<\/script>/g))ctx.run(m[1])}
for(let demo of [true,false]){
 const A=mock(),E=mock(),events=[],listeners=new Map()
 A.desk=(op,k,v)=>op==='read'?(k==='personal'?(demo?'0':'1'):null):op==='info'?{items:[]}:op==='safety'?{stats:{db:1,auto:1,full:1,free:100},rows:30,remind:true,problem:'备份测试告警'}:null
 for(let c of [A,E])c.addEventListener=(k,f)=>{if(k==='message')listeners.set(c,f)}
 E.parent={postMessage:m=>events.push(()=>listeners.get(A)({data:m,source:E}))}
 E.postMessage=m=>events.push(()=>listeners.get(E)({data:m,source:E.parent}))
 const run=()=>{while(events.length)events.shift()()}
 for(const f of ['vendor/sax.js','workbook.js','aoa.js','input.js','legacy-demo.fixture.js','app.js','fusion.js'])A.run(fs.readFileSync(f,'utf8'))
 A.get('engineering').child.contentWindow=E
 E.run(fs.readFileSync('legacy-engineering.fixture.js','utf8'));runHtml(E,fs.readFileSync('engineering.html','utf8').replace('DB=initial||blankDB();',"DB=initial||(example?seedDB():blankDB());if(!initial&&example)DB.progress[2].confirmStatus='待确认'"));run()
 console.log('ready',demo,A.get('fh').innerHTML.length,E.api.info().projects)
 A.jump('ap');run()
 assert(!A.get('fh').hidden&&A.get('fh').innerHTML.includes('应付账款分析'))
 A.run(`
 const commonAP={supplierId:'s',projectId:'p',currency:'USD',contractId:'A'}
 engineering={suppliers:[{id:'s',name:'测试单位'}],projects:[{id:'p',name:'项目'}],contracts:[{...commonAP,id:'A',contractNo:'HT-A'}],payables:[{...commonAP,id:'b',amount:100,dueDate:day(-1),confirmDate:day(-31)},{...commonAP,id:'d',amount:20,currency:'EUR'}],allocations:[{billId:'b',cents:2500},{billId:'b',cents:1000,voided:'2020-01-01'}]}
 apChange('mode','project')
 `)
 const checkAP=s=>assert(A.get('fh').innerHTML.includes(s),s)
 checkAP('75.00');checkAP('逾期 1 天');checkAP('31–60天');checkAP('20.00')
 A.apChange('status','逾期');assert(!A.get('fh').innerHTML.includes('20.00'))
 A.run(`
 batches=Angola.sample().map((s,i)=>({...Angola.parse(s.rows.map((r,n)=>({number:n+1,cells:r.map(t=>({text:String(t)}))})),i),aoa:true,kind:2-i,group:'g1',revision:1}))
 batches.push(...batches.map(b=>({...b,group:'g2',revision:2})))
 apChange('mode','ledger')
 `)
 checkAP('练习供应商1');checkAP('第2版');checkAP('账面贷方账龄')
 assert.equal(A.run("exportWorkbook=(n,s)=>window.sheets=s;apExport();window.sheets[3].rows.find(r=>r[0]==='CNY')[1]"),200)
 A.apChange('group','g1');checkAP('第1版')
 A.run('exportWorkbook=(n,s)=>window.out=WorkbookIO.workbook(s);apExport()')
 assert(A.out.length>1000);fs.writeFileSync(require('os').tmpdir()+'/jh-check-ap.xlsx',A.out)
 A.run(`
 exportWorkbook=(n,s)=>window.sheets=s
 engineering.payables[0].confirmDate=day(1)
 apChange('mode','project');apExport()
 `)
 assert.equal(A.sheets[0].rows.length,1)
 assert.equal(A.sheets.at(-1).name,'已排除明细')
 checkAP('未来确认');checkAP('确认日待核')
 A.run(`
 engineering.payables[0].confirmDate=day()
 engineering.payments=[{id:'f',payDate:day(1)}]
 engineering.allocations[0].paymentId='f'
 apChange('mode','project');apExport()
 `)
 assert.equal(A.sheets[0].rows[1][3],100)
 A.run(`
 batches[0].records[0].close='999'
 apChange('mode','ledger');apExport()
 `)
 assert(!A.sheets[0].rows.some(x=>x[0]==='USD'))
 assert.equal(A.sheets.at(-1).name,'已排除明细')
 console.log('PASS AP tabs, ledger revisions, separate currencies, partial and void, overdue, export')
if(!demo){
 E.assert=assert
 E.run(`
 const common={supplierId:'s',projectId:'p',currency:'USD'}
 DB.projects=[{id:'p',name:'Project'}];DB.suppliers=[{id:'s',name:'Vendor'}]
 DB.contracts=['A','B'].map(id=>({...common,id,name:id,contractNo:'HT-'+id}))
 const bill={...common,id:'v',amount:100,contractId:'A'}
 const payment={...common,id:'x',payee:'Vendor',amount:100,contractId:'B',status:'已付清',fxRate:920,bookAmount:92000,amountAOA:92000}
 assert.equal(paidBase({...payment,amountAOA:1}),0)
 DB.payments=[];DB.payables=[]
 const hdr=['合同编号','付款金额','付款状态','付款币种','汇率','折合宽扎金额','付款日期']
 IMPORT={entKey:'payments'}
 prepareGrid([hdr,['HT-A',100,'已付清','USD',920,1,'2026-01-01']],1)
 commitImport();assert.equal(DB.payments.length,0);assert($('#impIssues').textContent.includes('人工复核'))
 IMPORT={entKey:'payments'}
 prepareGrid([hdr,['HT-A',100,'已付清','USD',920,92000,'2026-01-01']],1)
 commitImport();assert.equal(paidBase(DB.payments[0]),92000)
 const sheet=XLSX.utils.aoa_to_sheet([['合同编号','应付金额','发票号'],['HT-A',100,'x'],['HT-A',500,'y']]);sheet['!rows']=[{},{},{hidden:true}]
 const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,sheet,'sheet')
 IMPORT={entKey:'payables',sheet:0,wb:XLSX.read(XLSX.write(wb,{type:'array',bookType:'xlsx',cellStyles:true}),{type:'array',cellNF:true,raw:true,cellStyles:true})}
 selectSheet();assert(IMPORT.blocked);commitImport();assert.equal(DB.payables.length,0)
 console.log('PASS incorrect FX blocked, correct FX accepted, hidden row stopped')
`)
}}
const root=fs.mkdtempSync(require('path').join(require('os').tmpdir(),'ap-test-')),Store=require('./store.cjs')
try{
 let s=new Store(root+'/old'),a=new(require('./safety.cjs'))(s)
 a.configure(root);const folder=a.state.folder,f=folder+'/'+fs.readdirSync(folder)[0]
 fs.writeFileSync(f,'broken');a.tick();assert(a.info().problem);assert.equal(fs.readFileSync(f,'utf8'),s.exportJSON())
 s.set('deskV1',JSON.stringify({data:[{id:'1',title:'test',module:'审核',priority:'中',status:'进行中'}]}));s.db.close()
 fs.mkdirSync(root+'/new')
 let t=require('./trial.cjs')(root+'/new',root+'/old',()=>true)
 assert.equal(JSON.parse(t.get('deskV1')).data[0].title,'test');t.db.close()
 t=require('./trial.cjs')(root+'/new',root+'/old',()=>assert.fail());t.db.close()
 console.log('PASS second backup repair and empty directory migration, existing database preserved')
}finally{fs.rmSync(root,{recursive:true,force:true})}
