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
 const ui={}
 A.document.addEventListener=(name,fn)=>ui[name]=fn
 for(const f of ['vendor/sax.js','workbook.js','aoa.js','input.js','legacy-demo.fixture.js','app.js','fusion.js','ui-events.js'])A.run(fs.readFileSync(f,'utf8'))
 A.get('engineering').child.contentWindow=E
 E.run(fs.readFileSync('legacy-engineering.fixture.js','utf8'));runHtml(E,fs.readFileSync('engineering.html','utf8').replace('DB=initial||blankDB();',"DB=initial||(example?seedDB():blankDB());if(!initial&&example)DB.progress[2].confirmStatus='待确认'"));run()
 const dispatch=(event,action,value)=>ui[event]({target:{closest:()=>({value,getAttribute:()=>action})}})
 assert.equal(A.run(`esc("a'b<>&")`),"a&#39;b&lt;&gt;&amp;")
 dispatch('click','go(1)');assert.equal(A.run('page'),1)
 dispatch('click','page=1;tabAt(2)');assert.equal(A.run('dailyTab'),2)
 dispatch('change','f.q=this.value;render()','audit');assert.equal(A.run('f.q'),'audit')
 A.run(`globalThis.oldRows=data;globalThis.originalDownload=download
 data=['2026-11-30','2026-12-01','2026-12-31','2027-01-01',''].map((due,i)=>({id:String(i),title:'DateCase'+i,module:mods[2],priority:'高',status:'进行中',due}))
 download=value=>globalThis.exported=value;f={}`)
 dispatch('change','f.start=this.value;render()','2026-12-01')
 dispatch('change','f.end=this.value;render()','2026-12-31')
 dispatch('click','csv()')
 assert.equal(A.run("rows().map(t=>t.id).join(',')"),'1,2')
 assert.equal(A.run("exported.match(/DateCase[0-9]/g).join(',')"),'DateCase1,DateCase2')
 A.run('data=oldRows;download=originalDownload;f={}')
 assert.throws(()=>dispatch('click','constructor()'),/未注册/)
 dispatch('click',"jump('home')")
 if(demo)require('./gate.cjs').validate({data:[],engineering:JSON.parse(E.run('JSON.stringify(DB)'))})
 console.log('ready',demo,A.get('fh').innerHTML.length,E.api.info().projects)
 if(!demo){
  const home=()=>A.get('fh').innerHTML
  assert(home().includes('导出 JSON')&&home().includes('备份测试告警')&&home().includes('新增已达 30 条'))
  A.run(`data=[{title:'测试逾期',id:'1',due:day(-1),owner:'我',module:'审核'},{title:'测试今日',id:'2',due:day(),owner:'我',module:'审核'},{title:'已办测试',id:'3',due:day(),status:'已完成'}]
  engineering={projects:[],suppliers:[],contracts:[{id:'c',endDate:day(30),status:'履行中'}],payments:[{id:'p',amount:12,status:'已付清',invoiceStatus:'未开票',payDate:day(-30)}],payables:[{id:'b',amount:12,confirmDate:day(),dueDate:day(7)}],progress:[]};jump('home')`)
  assert(home().includes('合同到期核查')&&home().includes('应付到期核查')&&home().includes('核查发票'))
  assert(home().includes('测试今日')&&!home().includes('已办测试'))
  A.deskTab(1);assert(home().includes('逾期 1'))
  A.deskTab(4);assert(home().includes('待核销 1'))
  A.run("engineering.allocations=[{paymentId:'p',billId:'b',cents:1200}];jump('home')")
  assert(!home().includes('应付到期核查')&&home().includes('待核销 0'))
  A.run('engineering=undefined;data=[]')
 }
 A.jump('center');run();assert(A.get('fh').innerHTML.includes('当前库检查'))
 A.jump('audit');assert(A.get('fh').innerHTML.includes('导出筛选日志'))
 for(let k of 'dashboard projects documents progress payments payables cip transfer assets assetChanges suppliers projectSuppliers contracts data risk home'.split(' ')){A.jump(k);run()}
 if(demo){A.assign(0);A.get('editor').onsubmit({preventDefault(){}});A.jump('risk');assert(A.get('fh').innerHTML.includes('查看待办'))}
if(!demo){
 E.assert=assert
 E.run(`
 const common={supplierId:'s',projectId:'p',currency:'USD'}
 DB.projects=[{id:'p',name:'Project'}];DB.suppliers=[{id:'s',name:'Vendor'}]
 DB.contracts=['A','B'].map(id=>({...common,id,name:id,contractNo:'HT-'+id}))
 const bill={...common,id:'v',amount:100,contractId:'A'}
 const payment={...common,id:'x',payee:'Vendor',amount:100,contractId:'B',status:'已付清',fxRate:920,bookAmount:92000,amountAOA:92000}
 DB.payables=[bill];DB.payments=[payment]
 const before=JSON.stringify(DB)
 assert.equal(payableCompareRows().length,2)
 assert(!payableCompareRows().some(r=>r.level==='ok'))
 assert.equal(historyQA().filter(r=>r[0].includes('旧口径合计')).length,2)
 assert.equal(historyQA().filter(r=>r[0].includes('误报')).length,1)
 assert.equal(JSON.stringify(DB),before)
 assert(!viewDashboard().includes('账面确认金额大于实付金额'))
 payment.bookAmount++;assert(viewDashboard().includes('账面确认金额大于实付金额'))
 payment.contractId='A'
 assert.equal(payableCompareRows()[0].status,'金额相符')
 // The two bills total 100, but no allocation exists for either bill.
 DB.payables=[{...bill,id:'a1',amount:60},{...bill,id:'a2',amount:40}]
 const group=payableCompareRows()
 assert.equal(group.length,1)
 assert.equal(group[0].status,'金额相符')
 assert(group[0].tip.includes('未逐笔核销'))
 const [first,second]=DB.payables
 assert.throws(()=>allocate(first,payment,'60.01',''))
 allocateDialog(0)
 $('#matchPay').value='0';$('#matchSum').value='60';$('#matchNote').value='核销1'
 modalOnConfirm()
 assert.equal(payableCompareRows()[0].status,'部分核销')
 assert(viewPayables().includes('分配付款'))
 assert(inUse('payments','x'))
 allocate(second,payment,'40','核销2')
 assert.equal(payableCompareRows()[0].status,'已逐笔核销')
 assert.throws(()=>allocate(second,payment,'1',''))
 reverseMatch(0);$('#reverseReason').value='测试撤销';modalOnConfirm()
 assert.equal(availableFor(second).length,1)
 const next={...payment,id:'y',amount:15,status:'部分付款'}
 DB.payments.push(next)
 allocate(second,next,'15','')
 allocate(second,payment,'25','')
 assert.equal(allocationTotals().bills.get('a2'),4000)
 assert.equal(allocationTotals().payments.get('x'),8500)
 DB.allocations=[];DB.payments=[payment]
 DB.payables=[bill]
 payment.status='未付款';assert.equal(payableCompareRows()[0].paid,0);assert.equal(paidBase(payment),0)
 payment.status='部分付款';payment.amount=40;assert.equal(payableCompareRows()[0].diff,60)
 payment.contractId=bill.contractId='';assert(payableCompareRows().every(r=>r.status==='待匹配'))
 assert(!viewPayables().includes('编辑应付'))
 payment.currency='EUR';assert.equal(payableCompareRows().length,2)
 assert(badRow('payments',{currency:'USD',fxRate:0,amount:2}))
 DB.payables=[];DB.payments=[]
 IMPORT={entKey:'payables',map:{supplierId:0,projectId:1,contractId:2,currency:3,amount:4,confirmDate:5},rows:[['Vendor','Project','HT-A','USD',100,'2026-10-01']],autoCreate:true}
 const realSave=saveState
 saveState=(protect,source,receipt)=>{if(receipt)entityCommit.finish(false)}
 commitImport();assert.equal(DB.payables.length,0)
 saveState=(protect,source,receipt)=>{if(receipt)entityCommit.finish(true)}
 commitImport();assert.equal(DB.payables.length,1);assert.equal(DB.payables[0].contractId,'A')
 const savedImport=IMPORT
 const sample7={projectId:'Project',month:'2026-11',stage:'Beta7',currency:'USD',fxRate:950,bookCurrency:'AOA',bookFxRate:1,amountMode:'截至本月累计',planAmount:2.01,actualAmount:2.01,bookAmount:10.50,taxMode:'不含税'}
 IMPORT={entKey:'progress',map:Object.fromEntries(Object.keys(sample7).map((k,i)=>[k,i])),rows:[Object.values(sample7)]}
 commitImport();assert.equal(DB.progress[0]?.planAmountAOA,1910)
 const imported7=DB.progress.shift()
 for(const [key,value] of Object.entries({...sample7,projectId:'p'}))$('#f_'+key,$('#modalBody')).value=String(value)
 wireProgressFields()
 for(const k of Object.keys(Finance.progressFields(imported7)))assert.equal(Number($('#f_'+k,$('#modalBody')).value),imported7[k],k)
 IMPORT=savedImport
 const input8={projectId:'p',payee:'Vendor',amount:' 2.01 ',currency:'美元',fxRate:'950',status:'已付清',payDate:'2026/12/1'}
 const manual8=prepareBusinessRow('payments',input8)
 const confirm8=confirmBox
 confirmBox=()=>false
 appendBusinessJSON(JSON.stringify({entity:'payments',rows:[input8]}))
 assert.equal(DB.payments.length,0)
 confirmBox=confirm8
 appendBusinessJSON(JSON.stringify({entity:'payments',rows:[{id:'json8',...input8}]}))
 const json8=DB.payments.shift()
 assert.equal(json8.id,'json8')
 for(const k of Object.keys(manual8))assert.equal(json8[k],manual8[k],k)
 assert.equal(json8.amountAOA,1909.5)
 const grid8={...input8,projectId:'Project'}
 const tab8=String.fromCharCode(9)
 IMPORT={entKey:'payments',map:Object.fromEntries(Object.keys(grid8).map((k,i)=>[k,i])),rows:pasteGrid(Object.values(grid8).join(tab8))}
 commitImport()
 const pasted8=DB.payments.shift()
 for(const k of Object.keys(manual8))assert.equal(pasted8[k],manual8[k],k)
 const wb8=XLSX.utils.book_new()
 XLSX.utils.book_append_sheet(wb8,XLSX.utils.aoa_to_sheet([['所属项目','收款方','付款金额','付款币种','汇率','付款状态','付款日期'],['Project','Vendor',2.01,'美元',950,'已付清','2026/12/1']]),'付款')
 IMPORT={entKey:'payments',sheet:0,wb:XLSX.read(XLSX.write(wb8,{type:'array',bookType:'xlsx'}),{type:'array',cellNF:true})}
 selectSheet();commitImport()
 const excel8=DB.payments.shift()
 assert(excel8,$('#impIssues').textContent)
 for(const k of Object.keys(manual8))assert.equal(excel8[k],manual8[k],k)
 const old8=JSON.stringify(DB)
 appendBusinessJSON(JSON.stringify({entity:'payments',rows:[input8,{...input8,amountAOA:1909},{...input8,payDate:'2026/02/29'}]}))
 assert.equal(JSON.stringify(DB),old8)
 assert(lastInputIssues.includes('源行 2')&&lastInputIssues.includes('源行 3'))
 assert.throws(()=>appendBusinessJSON(JSON.stringify({data:[],engineering:DB})),/追加/)
 assert.throws(()=>appendBusinessJSON(JSON.stringify({entity:'payments',rows:[{...input8,id:'a'},{...input8,id:'a'}]})),/编号/)
 assert.equal(JSON.stringify(DB),old8)
 IMPORT=savedImport
 console.log('PASS Beta8 engineering form, XLSX, paste and JSON parity, cancellation and invalid batch rollback')
 const snap=JSON.stringify(DB)
 IMPORT.rows.unshift(['Other','Project','HT-B','USD',200,'2026-10-01'])
 commitImport();assert.equal(JSON.stringify(DB),snap)
 const wb19=XLSX.utils.book_new()
 XLSX.utils.book_append_sheet(wb19,XLSX.utils.aoa_to_sheet([['封面']]),'封面')
 const sheet19=XLSX.utils.aoa_to_sheet([['发票号','应付金额','确认日期'],['003',123.45,45292]])
 sheet19.B2.z='0';sheet19.C2.z='m/d/yy'
 XLSX.utils.book_append_sheet(wb19,sheet19,'应付')
 IMPORT={entKey:'payables',sheet:1,wb:XLSX.read(XLSX.write(wb19,{type:'array',bookType:'xlsx'}),{type:'array',cellNF:true})}
 selectSheet()
 assert.equal(IMPORT.rows[0][2],'2024-01-01')
 assert.equal(IMPORT.rows[0][1],'123.45')
 assert.equal(IMPORT.rows[0][0],'003')
 const headings=['流水号','合同编号','应付金额','发票号','应付确认币种(原币)']
 const grid=[['11月汇总'],headings,['001','HT-A','121.55','A1']]
 IMPORT={entKey:'payables'}
 prepareGrid(grid)
 assert.equal(IMPORT.headerRow,2)
 assert.equal(IMPORT.map.amount,2)
 assert.equal(IMPORT.map.contractId,1)
 IMPORT.identity=0
 commitImport()
 assert.equal(DB.payables[0].amount,100)
 grid[2].push('USD')
 prepareGrid(grid);IMPORT.identity=0;commitImport()
 assert.equal(DB.payables[0].amount,121.55)
 assert.equal(DB.payables[0].currency,'USD')
 assert.equal(DB.payables[0].supplierId,'s')
 const count=DB.payables.length
 grid.push(['002','HT-A','125','A2','USD'])
 prepareGrid(grid)
 assert(IMPORT.reused);assert.equal(IMPORT.identity,-1);IMPORT.identity=0
 commitImport()
 assert.equal(DB.payables.length,count+1)
 commitImport()
 assert.equal(DB.payables.length,count+1)
 grid[2][2]='88'
 grid.push(['003','HT-A','126','A3','USD'])
 prepareGrid(grid);IMPORT.identity=0;commitImport()
 assert.equal(DB.payables.length,count+1)
 assert($('#impIssues').textContent.includes('121.55 → 88'))
 assert.equal(pasteGrid('编号'+String.fromCharCode(9)+'金额'+String.fromCharCode(10)+'001'+String.fromCharCode(9)+'100')[1][0],'001')
 assert.equal(autoMapHeaders(['未付金额','已付金额'],'payments').amount,undefined)
 assert.equal(autoMapHeaders(['应付金额','应付金额'],'payables').amount,undefined)
 assert.equal(autoMapHeaders(['供应商编号','供应商名称'],'suppliers').name,1)
 assert.equal(autoMapHeaders(['供应商编号','供应商名称'],'suppliers').code,0)
 for(const x of ['1,23','100%','1 2','1.000,00'])assert.throws(()=>toNum(x))
 assert.equal(toNum('1,234.56'),1234.56)
 assert.equal(toDate('2026-12-310'),null)
 assert.equal(toDate('2026-02-29'),null)
 assert.equal(toDate('2024-02-29'),'2024-02-29')
 grid[2][2]='121.55'
 DB.payables[0].amount=666
 commitImport()
 assert($('#impIssues').textContent.includes('本地有修改'))
 assert.equal(DB.payables.length,count+1)
 deleteEntity('payables',DB.payables[0].id)
 commitImport()
 assert($('#impIssues').textContent.includes('本地已删除'))
 assert.equal(DB.payables.length,count)
 IMPORT={entKey:'payments'}
 prepareGrid([['合同编号','未付金额','已付金额','付款状态','付款币种','汇率'],['HT-A','900','100','部分付款','USD',920]])
 commitImport()
 assert.equal(DB.payments.length,0)
 assert($('#impIssues').textContent.includes('人工复核'))
 IMPORT.ignored.add(1);IMPORT.map.amount=2;commitImport()
 assert.equal(DB.payments[0].amount,100)
 saveState=realSave
 console.log('PASS Excel layout, contract lookup, append, unchanged, changed and paste')
 DB.assets=[{id:'01',cardNo:'01',originalValue:100,accumulatedDepreciation:20}]
 DB.assetChanges=[{id:'c',changeType:'卡片拆分',cardNo:'01',newCardNo:'02',afterValue:150}]
 applyAssetChange('c');assert.equal(DB.assets.length,1);assert.equal(DB.assets[0].originalValue,100)
 DB.assetChanges[0].afterValue=40;applyAssetChange('c');applyAssetChange('c')
 assert.equal(DB.assets.length,2);assert.equal(DB.assets[0].originalValue,60);assert.equal(DB.assets[0].accumulatedDepreciation,12);assert.equal(DB.assets[1].accumulatedDepreciation,8)
 assert.equal(DB.assets[1].originalValue,40)
 deleteEntity('assetChanges','c');assert.equal(DB.assetChanges.length,1)
 DB.assets=[{id:'active',cardNo:'A',originalValue:100,accumulatedDepreciation:20,status:'在用',transferDate:'2024-01-01',depreciationMonths:100},{id:'closed',cardNo:'C',originalValue:900,accumulatedDepreciation:600,status:'已处置',transferDate:'2020-01-01',depreciationMonths:60},{id:'missing',cardNo:'M',originalValue:80,accumulatedDepreciation:10,status:'停用',depreciationMonths:60}]
 FILTER.status='在用';FILTER.project=FILTER.search=FILTER.currency=''
 assert.equal(currentRows('assets').length,1)
 const assetsPage=viewAssets()
 assert(assetsPage.includes('stat-value">'+fmtMoney(100)+'<')&&assetsPage.includes('stat-value">'+fmtMoney(80)+'<'))
 assert.equal(depreciationInfo(DB.assets[1]).monthly,0)
 recalcAllDepreciation();assert.equal(DB.assets[1].accumulatedDepreciation,600);assert.equal(DB.assets[2].accumulatedDepreciation,10)
 FILTER.status='';FILTER.month='2026-01'
 DB.progress=[{month:'2026-01'},{month:'2026-02'}]
 assert.equal(currentRows('progress').length,1);assert.equal(currentRows('progress')[0].month,'2026-01')
 assert(paidRecord({amount:100,status:'已付清',payDate:today()}));assert(!paidRecord({amount:100,status:'已付清',payDate:'2199-12-31'}))
 DB.payables=[bill];bill.contractId='A';bill.currency='USD';DB.allocations=[]
 for(const [k,id] of [['projects','p'],['suppliers','s'],['contracts','A']]){
  const count=DB[k].length;k==='projects'?deleteProject(id):deleteEntity(k,id);assert.equal(DB[k].length,count)
  const row=DB[k].find(r=>r.id===id)
  const save=saveState,refresh=refreshAll
  try{
   refreshAll=()=>{};saveState=()=>{throw Error('disk')}
   assert.throws(()=>toggleArchive(k,id),/disk/);assert(!row.archivedAt)
   saveState=()=>{};toggleArchive(k,id);assert(row.archivedAt);toggleArchive(k,id);assert(!row.archivedAt)
  }finally{saveState=save;refreshAll=refresh}
 }
 console.log('PASS asset status and depreciation, immutability, deletion, cutoff and CSV scope')
 `)
}
}
// Exercise rejected submissions in the real editor and iframe message handlers.
{
 const A=mock(),E=mock(),events=[],listeners=new Map()
 let fail=true,writes=0
 A.desk=(op,k)=>{if(op==='read')return k==='personal'?'1':null
  if(op==='checkReview')return {items:[],evidenceRequired:false}
  if(op==='write'){if(fail)throw Error('database is locked');writes++}
  if(op==='info')return {items:[]}
  if(op==='safety')return {stats:{db:1,auto:1,full:1,free:100}}
 }
 A.alert=()=>{}
 for(const c of [A,E])c.addEventListener=(k,f)=>{if(k==='message')listeners.set(c,f)}
 E.parent={postMessage:m=>events.push(()=>listeners.get(A)({data:m,source:E}))}
 E.postMessage=m=>events.push(()=>listeners.get(E)({data:m,source:E.parent}))
 const flush=()=>{while(events.length)events.shift()()}
 for(const file of ['vendor/sax.js','workbook.js','aoa.js','input.js','legacy-demo.fixture.js','app.js','fusion.js'])A.run(fs.readFileSync(file,'utf8'))
 A.get('engineering').child.contentWindow=E
 E.run(fs.readFileSync('legacy-engineering.fixture.js','utf8'));runHtml(E,fs.readFileSync('engineering.html','utf8').replace('DB=initial||blankDB();',"DB=initial||(example?seedDB():blankDB());if(!initial&&example)DB.progress[2].confirmStatus='待确认'"));flush()
 A.FormData=class extends Map{constructor(){super([['title','保留输入'],['status','进行中'],['module','账务审核']])}}
 A.run('edit()')
 const submit=()=>A.get('editor').onsubmit({preventDefault(){}})
 submit()
 assert(A.get('pop').open);assert.equal(A.run('draft.title'),'保留输入');assert.equal(A.run('data.length'),0)
 fail=false;submit()
 assert.equal(A.run('data.length'),1);assert.equal(A.run('data[0].title'),'保留输入')
 fail=true
 E.run(`collectForm=()=>({name:'保留工程'});validateForm=()=>true;openEntityForm('projects');modalOnConfirm()`)
 flush()
 assert.equal(E.run('DB.projects.length'),0)
 assert.equal(E.run('typeof modalOnConfirm'),'function')
 assert.equal(E.run('entityCommit'),null)
 fail=false;E.run('modalOnConfirm()');flush()
 assert.equal(E.run('DB.projects.length'),1);assert.equal(E.run('DB.projects[0].name'),'保留工程')
 assert.equal(E.run('modalOnConfirm'),null)
 console.log('PASS task and project input preserved, single retry commit')
}
console.log('PASS contract isolation, currency, status, duplicate batch rollback, split and depreciation')
