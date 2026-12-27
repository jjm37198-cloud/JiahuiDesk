'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const pkg=require('./package.json')
const index=fs.readFileSync('index.html','utf8'),eng=fs.readFileSync('engineering.html','utf8')
const fusion=fs.readFileSync('fusion.js','utf8'),app=fs.readFileSync('app.js','utf8')
const events=fs.readFileSync('ui-events.js','utf8'),main=fs.readFileSync('main.cjs','utf8'),store=fs.readFileSync('store.cjs','utf8')

// ===== 静态约束：版本、主题、导航、导入收口、嵌入源码一致 =====
assert.equal(pkg.version,'2.0.0-beta.11')
assert(pkg.scripts.test.includes('beta10-tests.cjs'))
assert(store.includes("version='2.0.0-beta.11'"))
assert(main.includes('paths:()=>({app:app.getAppPath(),data:path.dirname(store.dbPath),version:app.getVersion()})'),'paths op')
assert(main.includes("querySelector('#ntoday').click()")&&!main.includes("querySelector('#n1')"),'桌面冒烟导航按钮')
assert(eng.includes(fs.readFileSync('finance.js','utf8')),'finance.js 嵌入不一致')
assert(eng.includes(fs.readFileSync('input.js','utf8')),'input.js 嵌入不一致')

// 统一蓝白主题、浅色侧栏、版本徽标
assert(index.includes('v2.0.0-beta.11')&&index.includes('class=ver'))
assert(index.includes('/* Beta 10: blue-white unified theme + light sidebar */'))
assert(/\n#side\{background:#fff;/.test(index),'浅色侧栏覆盖深蓝')
assert(index.includes('#side button.on{background:#eff6ff;color:#1d4ed8;box-shadow:inset 3px 0 0 #2563eb'))
assert(index.includes('.wizard{')&&index.includes('.wizard-step.done{')&&index.includes('.demo-banner{'))
assert(index.includes('.file-card.error{')&&index.includes('.file-drop.dragging{')&&index.includes('.tabs{'))

// 12 个导航与旧 key 映射
const navKeys=['home','risk','projects','contracts','progress','payments','assets','today','monthly','vault','import','backup']
for(const k of navKeys)assert(fusion.includes("{k:'"+k+"'"),'nav '+k)
assert(fusion.includes("const VERSION='2.0.0-beta.11'"))
assert(fusion.includes('旧入口请从桌面删除'))
for(const old of ['today','monthly','vault','import','backup'])assert(fusion.includes("if(k==='"+old+"')return jump("),'jump '+old)

// 无内联事件属性（主窗口 CSP）
for(const [name,src] of [['index.html',index],['app.js',app],['fusion.js',fusion]]){
 assert(!/\son\w+="/.test(src),name+' 存在内联事件')
}

// 工程页：导入锁定/模板、核心列与历史、数据中心折叠
assert(eng.includes("locked:!!target,file:null,fileError:''"),'导入锁定')
assert(eng.includes('导入目标已锁定：'))
assert(eng.includes('下载当前台账模板 .xlsx')&&eng.includes('导出工程测试模板包')||eng.includes('导出全部模板'))
assert(eng.includes("if(['projects','suppliers','contracts','payments','payables','progress','cip','assets','documents'].includes(entKey))"),'导入白名单')
assert(eng.includes('CORE_COLS={')&&eng.includes('openRecordHistory(')&&eng.includes('>历史</button>'))
assert(eng.includes('<details class="danger-zone">')&&eng.includes('<details class="note-fold">'))
const dataView=eng.slice(eng.indexOf('function viewData(){'),eng.indexOf('function viewData(){')+3500)
assert(!dataView.includes('手工录入'),'数据中心不再提供手工录入')
assert(eng.includes("if(m.action==='exportAllTemplates'){exportAllTemplates();return}"),'模板包消息转发')
assert(eng.includes("data-dropfile"),'工程表单拖入')
assert(eng.includes("function setImportFile")&&eng.includes("function importFail")&&eng.includes('已选择但读取失败'))

// 主窗口：拖拽、文件回显、页签、路径信息
for(const token of ['dragover','dragleave','drop','data-drop','[[data-drop]]'])assert(events.includes(token)||events.includes('[data-drop]'),'ui-events '+token)
for(const name of ['fusionRiskTab','openSelfTest','exportTestTemplates','dropFile','clearImport','clearDocFile'])assert(events.includes(name),'calls '+name)
assert(app.includes('function dropFile(kind,arg,file)')&&app.includes('function clearImport()'))
assert(app.includes('已选文件：')&&app.includes('file-card')&&app.includes('data-drop="import"')&&app.includes("data-drop=\"ao:'+i+'\"")&&app.includes('data-drop="doc"'))
assert(app.includes('function appTabs(page)')&&app.includes('function applyDocFile(file)'))
assert(app.includes("desk('paths')")&&app.includes('旧快捷方式')||app.includes('旧版快捷方式'))
for(const token of ['periodPanel','reconcile16','baselineDiff','stateJSON'])assert(app.includes(token),'app '+token)

// ===== 运行时：渲染 12 导航、首页 4 步向导、自测与风险对账页签、导入锁定弹窗 =====
function mock(){
 const els={},get=k=>els[k]??={value:'',innerHTML:'',textContent:'',dataset:{},style:{},
  classList:{add(){},remove(){},toggle(){},contains(){return false}},appendChild(){},replaceChildren(f){this.child=f},setAttribute(){},getAttribute(){return ''},addEventListener(){},removeEventListener(){},querySelectorAll:()=>[],querySelector:get,showModal(){this.open=true},close(){this.open=false},remove(){},click(){},focus(){}}
 const msgListeners=[]
 const docListeners={}
 const ctx=vm.createContext({queueMicrotask,scrollTo(){},innerWidth:1280,crypto,console,alert:()=>{},confirm:()=>true,Blob,TextEncoder,TextDecoder,atob,btoa,
  URL:{createObjectURL:()=>'blob:test',revokeObjectURL(){}},
  document:{getElementById:get,createElement:get,querySelector:get,querySelectorAll:()=>[],body:get('body'),addEventListener(k,f){docListeners[k]=f}},
  setInterval(){},setTimeout(){},clearTimeout(){},
  addEventListener(k,f){if(k==='message')msgListeners.push(f)},FormData:class extends Map{constructor(){super()}}})
 ctx.window=ctx.self=ctx;ctx.run=s=>vm.runInContext(s,ctx);ctx.get=get
 return {ctx,get,msgListeners,docListeners,run:s=>vm.runInContext(s,ctx)}
}
function runHtml(ctx,s){for(const m of s.matchAll(/<script>([\s\S]*?)<\/script>/g))ctx.run(m[1])}
for(const demo of [true,false]){
 const A=mock(),E=mock(),events=[]
 A.ctx.desk=(op,k)=>{
  if(op==='read')return k==='personal'?(demo?'0':'1'):null
  if(op==='info')return {items:[]}
  if(op==='safety')return {stats:{db:1,auto:1,full:1,free:100},rows:30,remind:true,problem:'备份测试告警'}
  if(op==='paths')return {app:'/Applications/佳慧.app',data:'/Users/test/JMAccountingDesk',version:pkg.version}
  if(op==='reconcile')return {ok:true,summary:{passedRules:7,totalRules:7,failedCount:0,warningCount:0},discrepancies:[],checkedAt:'2026-12-25T00:00:00.000Z'}
  if(op==='stats')return {}
  if(op==='history')return []
  return null
 }
 A.ctx.addEventListener=(k,f)=>{if(k==='message')A.msgListeners.push(f)}
 E.ctx.addEventListener=(k,f)=>{if(k==='message'){E.ctx._msgListeners=E.ctx._msgListeners||[];E.ctx._msgListeners.push(f)}}
 E.ctx.parent={postMessage:m=>events.push(()=>A.msgListeners.forEach(f=>f({data:m,source:E.ctx})))}
 E.ctx.postMessage=m=>events.push(()=>{(E.ctx._msgListeners||[]).forEach(f=>f({data:m,source:E.ctx.parent}))})
 const flush=()=>{while(events.length)events.shift()()}
 for(const f of ['vendor/sax.js','workbook.js','aoa.js','input.js','app.js','fusion.js','ui-events.js'])A.run(fs.readFileSync(f,'utf8'))
 A.get('engineering').child.contentWindow=E.ctx
 runHtml(E.ctx,eng);flush()

 // 12 导航与版本
 const side=A.get('side').innerHTML
 for(const k of navKeys)assert(side.includes('id="n'+k+'"'),'侧栏 '+k)
 assert(side.includes('融合试用版 v2.0.0-beta.11')&&side.includes('旧入口请从桌面删除'))

 // 首页 4 步向导、自测与示例库提示
 const home=()=>A.get('fh').innerHTML
 assert(home().includes('4 步开始使用'),'首页向导')
 assert(home().includes('功能自测与版本信息')&&home().includes('导出工程测试模板包'))
 if(demo){assert(home().includes('当前展示的是示例数据')&&home().includes('切换到我的数据'))}
 if(!demo){
  assert(home().includes('导出 JSON')&&home().includes('备份测试告警')&&home().includes('新增已达 30 条'))
 }

 // 风险页签：异常与财务对账/会计期间
 A.run("jump('risk');fusionRiskTab('recon')")
 assert(home().includes('fusionReconcileOut')&&home().includes('财务对账（七项勾稽）'))
 assert(home().includes('periods16'))
 assert(home().includes('class="on" data-ui-click="fusionRiskTab(\'recon\')"'),'对账页签高亮')

 // 12 导航跳转映射到个人页
 for(const [k,p] of [['today',1],['monthly',9],['vault',10],['import',7],['backup',5]]){
  A.run("jump('"+k+"')");assert.equal(A.run('page'),p,'jump '+k+' → page '+p)
 }
 A.run("jump('home')");assert(home().includes('4 步开始使用'))

 // Beta 11 shared navigation survives independent content containers.
 for(const k of ['7','center','data','ao','7','center','7']){
  A.run("jump('"+k+"')");flush()
  const bar=A.get('sectionNav').innerHTML
  for(const label of ['工作与财务表格','工程数据中心','安哥拉双表'])assert(bar.includes(label),k+' '+label)
  assert.equal(A.run('fusionActiveKey()'),k)
  assert.equal((bar.match(/aria-current="page"/g)||[]).length,1)
 }
 for(const k of ['1','0','2','3','4','6','8','9','5','audit','projects','suppliers','projectSuppliers','progress','documents','payments','payables','ap','assets','cip','transfer','assetChanges']){
  A.run("jump('"+k+"')");flush()
  assert.equal(A.run('fusionActiveKey()'),k)
  assert(A.get('sectionNav').innerHTML.includes("jump('"+k+"')"))
 }
 A.run("jump('home')");flush()
 A.run("jump('7');importState={name:'样例.xlsx',error:true};jump('center');jump('7')")
 assert.equal(A.run('importState.name'),'样例.xlsx')
 A.run("importState=null;jump('home')")
 E.run(`openImportWizard('payments');IMPORT.entKey='projects';commitImport()`)
 assert.match(E.run('lastInputIssues'),/目标已变化/)
 E.run(`const w11=XLSX.utils.aoa_to_sheet([['金额'],[100]]);w11.A2.f='50+60'
 IMPORT={wb:{SheetNames:['付款'],Sheets:{付款:w11}},sheet:0};selectSheet()`)
 assert(!E.run('IMPORT.rows'))
 assert.throws(()=>A.run("toRecord({cells:[{text:'¥10'},{text:'USD'},{text:'2026-11'},{text:'V1'},{text:'1'},{text:'2202'}]},1,{debit:0,currency:1,period:2,voucher:3,line:4,code:5},false)"),/币种不一致/)
 // 导入锁定弹窗与文件失败回显
 E.run("openImportWizard('projects')")
 assert.equal(E.run('IMPORT.locked'),true)
 assert.equal(E.run('IMPORT.entKey'),'projects')
 const mod=E.get('#modalBody').innerHTML
 assert(mod.includes('导入目标已锁定：项目台账'),'锁定提示')
 assert(!mod.includes('id="impEnt"'),'锁定后不显示目标下拉')
 assert(mod.includes('下载当前台账模板 .xlsx')&&mod.includes('id="impDrop"'))
 E.run("IMPORT.file={name:'坏表.xlsx',size:4096};IMPORT.fileError='读取失败：不是有效表格';showImportModal()")
 const bad=E.get('#modalBody').innerHTML
 assert(bad.includes('已选择但读取失败')&&bad.includes('坏表.xlsx')&&bad.includes('读取失败：不是有效表格'))
 E.run("openImportWizard()")
 assert.equal(E.run('IMPORT.locked'),false)
 assert(E.get('#modalBody').innerHTML.includes('id="impEnt"'),'未锁定时显示目标下拉')
 E.run("IMPORT={step:1,entKey:'projects',headers:[],rows:[],map:{},fileName:'',autoCreate:false,created:{},locked:true,file:null,fileError:''}")

 // 模板包与核心列
 assert(E.run("CORE_COLS.projects.includes('name')&&!CORE_COLS.contracts.includes('remark')"))
 assert(E.run("typeof exportAllTemplates")==='function'&&E.run("typeof downloadEntityTemplate")==='function')
 assert(E.run("importFileCardHTML({name:'台账.xlsx',size:2048},'')").includes('✓ 已选文件：台账.xlsx'))
 assert(E.run("importFileCardHTML({name:'坏.xlsx',size:2048},'格式错误')").includes('已选择但读取失败'))

 // 合并显示旧视图仍可打开
 const pageViews=['dashboard','projects','documents','progress','payments','payables','cip','transfer','assets','assetChanges','suppliers','projectSuppliers','contracts','data']
 for(const v of pageViews){
  E.run("renderView('"+v+"')")
  assert(typeof E.get('content').innerHTML==='string')
 }
 console.log('PASS Beta10',demo?'demo':'personal','theme, 12-nav, wizard, tabs, locked import and file card')
}
console.log('PASS Beta10 unified experience and regression guard')
