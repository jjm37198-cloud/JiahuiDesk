const {app,BrowserWindow,ipcMain,shell,dialog,powerMonitor,Notification}=require('electron')
const path=require('node:path'),Store=require('./store.cjs'),gate=require('./gate.cjs'),Rules=require('./rules.cjs')
const smoke=process.argv.includes('--desk-test')
if(smoke)app.setPath('userData',require('node:fs').mkdtempSync(path.join(app.getPath('temp'),'desk-')))
let copies
let win,store,problem=''
const uninstall=process.argv.includes('--desk-uninstall-check')
if(!app.requestSingleInstanceLock({uninstall}))app.exit(uninstall?2:0)
else{
app.on('second-instance',()=>{if(win){win.restore();win.focus()}})
app.whenReady().then(async()=>{
 if(process.platform==='win32')app.setAppUserModelId('com.jm.accountingdesk.trial18')
 const root=smoke?app.getPath('userData'):path.join(process.env.LOCALAPPDATA||app.getPath('userData'),'JMAccountingDesk')
 copies=new (require('./documents-temp.cjs'))(app.getPath('userData'))
 const install=path.dirname(process.execPath)
 const guard=file=>{if(app.isPackaged)require('./lifecycle.cjs').separate(install,file)}
 if(app.isPackaged)require('./lifecycle.cjs').protect(install,smoke?root:root+'-Trial18',copies.root)
 if(uninstall){app.exit(copies.clean(true)?3:0);return}
 const cleanup=()=>copies.clean()?'旧附件副本清理失败，请关闭占用文件，稍后将自动重试。':''
 problem=cleanup()
 const source=[root+'-Trial17',root+'-Trial16',root].find(d=>require('node:fs').existsSync(path.join(d,'accounting.sqlite')))||root
 store=smoke?new Store(root):require('./trial.cjs')(root+'-Trial18',source,()=>dialog.showMessageBoxSync({message:'复制已有数据到独立试用库？',detail:'来源：'+source+'。仅复制数据库及库内附件，之后两份数据互不影响。',buttons:['使用空白试用库','复制并验证'],defaultId:0,cancelId:0})===1)

 if(!smoke)store.review=(items,source)=>{
  const warn=items.filter(x=>String(x).startsWith('复核预警'))
  const extra=items.filter(x=>/^(复核预警|疑似重复)/.test(x))
  for(let i=0;i<extra.length;i+=8){
   if(dialog.showMessageBoxSync(win,{type:'warning',title:'逐页复核',
    message:'请核查异常 '+(i+1)+'–'+Math.min(i+8,extra.length)+' / '+extra.length,
    detail:extra.slice(i,i+8).join('\n'),buttons:['取消','本页已核对'],defaultId:0,cancelId:0})!==1)return false
  }
  const ok=dialog.showMessageBoxSync(win,{
   type:'warning',title:'财务数据复核',message:source+' · '+items.length+' 项复核'+(items.some(x=>x.startsWith('疑似重复'))?'（含疑似重复，请先核实）':''),
   detail:items.slice(0,6).map(s=>s.slice(0,120)).join('\n')+(items.length>6?'\n其余 '+(items.length-6)+' 项请返回预览核查。':'')+'\n请核对来源、金额、币种、合同及批次范围。未核对请取消。',
   buttons:['取消，返回检查','我已核对，确认保存'],defaultId:0,cancelId:0
  })===1
  return ok
  }
 const pendingReview=store.inspection('deskV1')
 if(pendingReview&&!smoke)dialog.showErrorBox('历史数据需复核',pendingReview+'。请先备份并修正，复核前请勿使用相关统计。')
 const safety=new (require('./safety.cjs'))(store,guard)
 try{if(!safety.state.first)safety.patch({first:Date.now()})}catch(e){safety.state.error=e.message}
 function tick(){
  try{store.tick();problem=cleanup()}catch(e){problem=e.message}
  try{safety.tick()}catch(e){problem+=' '+e.message}
 }
 let busy=false
 ipcMain.handle('desk-maintain',async(e,op,k,v)=>{
  if(e.sender!==win.webContents||e.senderFrame!==win.webContents.mainFrame)throw Error('无权访问')
  if(busy)throw Error('已有后台操作，请稍后重试')
  busy=true
  try{
   if(op==='exportLocal'){
    const {canceled,filePath}=await dialog.showSaveDialog(win,{title:'导出个人库 · 请使用新文件名',defaultPath:'佳慧备份-'+Date.now()+'.json',filters:[{name:'JSON',extensions:['json']}]})
    if(canceled||!filePath)return false
    guard(filePath)
    const seq=await require('./maintenance.cjs')(store,op,filePath)
    safety.patch({last:Date.now(),seq,error:''})
    store.event('deskV1','导出完整备份',{file:path.basename(filePath)})
    return true
   }
   const value=await require('./maintenance.cjs')(store,op,k,v)
   if(op==='manual')safety.patch({manualError:''})
   return value
  }catch(err){
   if(op==='manual')safety.patch({manualError:'手动备份失败 · '+err.message})
   if(op==='exportLocal')safety.patch({error:'导出失败 · '+err.message})
   if(['preview','exportLocal'].includes(op))try{store.event('deskV1',op==='preview'?'恢复预检失败':'导出失败',{reason:err.message.slice(0,120)})}catch{}
   throw err
  }finally{busy=false}
 })
 function secondFolder(){
  const dirs=dialog.showOpenDialogSync(win,{title:'选择本机其他磁盘或移动硬盘，请勿选择云盘',properties:['openDirectory']})
  if(dirs?.length)safety.configure(dirs[0])
 }
 function manual(){
  try{store.copy('manual');safety.patch({manualError:''})}
  catch(e){safety.patch({manualError:'手动备份失败 · '+e.message});throw e}
 }
 function safetyInfo(){
  const latest=store.list().find(r=>['hour','day','week','month'].includes(r.type))
  return {...safety.info(),stats:store.stats(),auto:latest?.time,problem:[problem,safety.state.manualError,safety.state.problem].filter(Boolean).join(' · ')}
 }
 tick();setInterval(tick,60000);powerMonitor.on('resume',tick)
 win=new BrowserWindow({width:1380,height:900,minWidth:860,minHeight:620,show:!smoke,autoHideMenuBar:true,webPreferences:{backgroundThrottling:false,preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}})
 const frameURL=require('node:url').pathToFileURL(path.join(__dirname,'engineering.html')).href
 win.webContents.session.webRequest.onBeforeRequest((details,done)=>{
  done({cancel:details.webContentsId===win.webContents.id&&details.resourceType==='subFrame'&&details.url!==frameURL})
 })
 win.webContents.on('will-navigate',e=>e.preventDefault())
 win.webContents.setWindowOpenHandler(({url})=>{if(/^https?:\/\//i.test(url)&&dialog.showMessageBoxSync(win,{message:'使用系统浏览器打开链接？',detail:url,buttons:['取消','打开']})===1)shell.openExternal(url);return {action:'deny'}})
 function openDocument(space,id){
  const {ext,bytes}=store.file(space,id)
  if(dialog.showMessageBoxSync(win,{message:'用系统默认程序打开归档副本？',detail:'仅打开可信来源的 '+ext+' 文件。临时副本的修改不会写回资料库，请另存后重新归档。',buttons:['取消','打开副本'],cancelId:0,defaultId:0})!==1)return false
  const target=copies.create(ext,bytes)
  shell.openPath(target).then(msg=>{if(msg)dialog.showErrorBox('无法打开，请使用另存副本',msg)}).catch(err=>dialog.showErrorBox('无法打开',err.message))
  return true
 }
 function attention(kind){
  if(win.isFocused()||smoke)return
  win.flashFrame(true)
  if(Notification.isSupported()){
   const n=new Notification({title:'佳慧个人工作台',body:kind==='deadline'?'有工作已到截止时间，请打开工作台查看。':kind==='test'?'测试提醒已触发。':'月度检查时间到了，请查看未完成清单。'})
   n.on('click',()=>{if(!win.isDestroyed()){win.restore();win.show();win.focus()}})
   n.show()
  }
 }
 win.on('close',e=>{if(busy){e.preventDefault();dialog.showErrorBox('请稍候','后台操作完成后再关闭工作台')}})
 win.on('focus',()=>win.flashFrame(false))
 ipcMain.on('desk',(e,op,k,v,source,evidence)=>{
 try{
 if(e.sender!==win.webContents||e.senderFrame!==win.webContents.mainFrame)throw Error('无权访问')
 if(busy&&['apply16','restore','import','manual'].includes(op))throw Error('后台操作尚未完成')
 const applyRestore=()=>{
  if(!v?.reason?.trim()||!v.hash||!v.currentHash)throw Error('缺少恢复原因或未预览')
  const file=op==='restore'?k:path.basename(v.file||'JSON')
  const value=op==='restore'?store.backupData(k):k
  if(require('node:crypto').createHash('sha256').update(value).digest('hex')!==v.hash)throw Error('来源已变化，请重新预览')
  store.replace(value,op==='restore'?'备份恢复':'完整导入',file,v.reason.trim().slice(0,300),v)
 }
 const ops={inspection:()=>store.inspection(k),safety:safetyInfo,secondFolder,stopSecond:()=>safety.configure(''),history:()=>store.history(k,v),testing:()=>smoke,op16:()=>store.checkpoint(),draft16:()=>store.draftOnly(k,v),stats:()=>store.stats(),pin16:()=>store.snaps.pin(k,v),plan16:()=>store.retention(k),apply16:()=>store.retention(k,v,true),openDocument:()=>openDocument(k,v),attention:()=>attention(k),read:()=>store.get(k),write:()=>store.set(k,v,['工程导入','工程恢复','清空工程','重置工程','撤销导入','表格导入','双表导入'].includes(source)?source:undefined,undefined,evidence),checkReview:()=>{const prev=JSON.parse(store.get('deskV1')||'{}'),next=JSON.parse(v),items=gate.changes(next,prev,source);return {items,evidenceRequired:Rules.evidenceRequired(items)}},periods:()=>store.periodLockInfo(),lockPeriod:()=>store.lockPeriod(k,v),unlockPeriod:()=>store.unlockPeriod(k,v),reconcile:()=>store.reconcile(),upgradeDiff:()=>store.lastUpgrade,recordHistory:()=>store.recordHistory(k,v),restoreRecord:()=>store.restoreRecord(k,v?.id,v?.seq,v?.which,v?.reason),info:()=>({items:store.list(),problem:[problem,safety.state.manualError,safety.state.problem,safety.state.error].filter(Boolean).join(" · ")}),paths:()=>({app:app.getAppPath(),data:path.dirname(store.dbPath),version:app.getVersion()}),manual,restore:applyRestore,import:applyRestore,folder:()=>{shell.openPath(store.dir).then(s=>{if(s)dialog.showErrorBox('打开失败',s)})}}
 if(!Object.hasOwn(ops,op))throw Error('无效操作')
 e.returnValue={value:ops[op]()}
 }catch(err){
 e.returnValue={error:err.message}}
 })
 await win.loadFile('index.html')
 if(smoke){
 const result=await win.webContents.executeJavaScript(`(async()=>{
   await fusionCheck()
   if(!await window.deskAsync('manual'))throw Error('后台备份失败')
   if(!Number.isInteger(await window.deskAsync('health16')))throw Error('后台完整性检查失败')
   document.querySelector('#ntoday').click()
   if(page!==1)throw Error('导航事件绑定失败')
   go(1);tabAt(2);edit()
   const ledger=document.getElementById('editor')
   ledger.elements.book.value='105.50';ledger.elements.actual.value='100.25'
   ledger.elements.actual.dispatchEvent(new Event('input',{bubbles:true}))
   if(ledger.elements.diff.value!=='-5.25')return false
   document.getElementById('cancel').click()
   go(2);projectInfo()
   const projectForm=document.getElementById('projectForm')
   projectForm.elements.namedItem('name').value='验收项目'
   projectForm.requestSubmit()
   if(!document.body.innerText.includes('验收项目'))return false
   go(3);memberEdit()
   const profile=document.getElementById('profile')
   profile.elements.personName.value='验收员'
   profile.requestSubmit()
   if(!JSON.parse(window.desk('read','deskV1')).members.some(m=>m.name==='验收员'))return false
   edit();let form=document.getElementById('editor')
   form.elements.title.value='验收'
   form.elements.owner.value='验收员'
   if(form.elements.owner.value!=='验收员')return false
   form.elements.flow.value='待我复核'
   form.requestSubmit()
   if(!JSON.parse(window.desk('read','deskV1')).data.length)return false
   go(0);agenda(2)
   if(!document.body.innerText.includes('去复核'))return false
   act(0)
   const approval=document.getElementById('actionForm')
   approval.elements.op.value='pass'
   approval.elements.opinion.value='已核对'
   approval.requestSubmit()
   if(!JSON.parse(window.desk('read','deskV1')).data[0].history.includes('复核通过'))return false
   go(6)
   if(!document.body.innerText.includes('周期规则'))return false
   openRule(-1,2)
   if(!document.getElementById('cyclePreview').textContent.includes('计划截止日'))return false
   document.getElementById('memberDialog').close()
   go(7)
   const xw=await WorkbookIO.openWorkbook(WorkbookIO.workbook(template14(true)),'smoke.xlsx')
   const sheetData=await xw.rows(1)
   const result14=precheck({kind:1,wb:xw,raw:sheetData,header:0,map:autoMapping(sheetData[0],1)})
   if(result14.ok.length!==2)return false
   go(8)
   if(!document.getElementById('reportText').value.includes('工作概况'))return false
   go(9);if(!document.body.innerText.includes('未设截止日'))return false
   const smokeTask={...data[0],id:'deadline-test',status:'进行中',done:'',due:day(-1),clock:'00:30'}
   data.push(smokeTask)
   if(!checkDeadlines()||!document.getElementById('deadlineDialog').open)return false
   resolveDeadline(false)
   if(checkDeadlines())return false
   go(10);docEditor()
   const df=document.getElementById('docForm')
   df.elements.title.value='财务手册';df.elements.note.value='测试资料'
   df.requestSubmit()
   if(!JSON.parse(window.desk('read','deskV1')).docs.length)return false
   go(5);return document.body.innerText.includes('立即备份')&&JSON.parse(window.desk('read','deskV1')).data[0].status==='已完成'})()`)
 app.exit(result&&!problem?0:1)
 }
}).catch(e=>{if(!smoke&&!uninstall)dialog.showErrorBox('启动失败，未覆盖原有数据',e.message);console.error(e);app.exit(1)})
app.on('window-all-closed',()=>app.quit())
app.on('will-quit',()=>{
 try{store?.db.close()}finally{copies?.clean(true)}
})
}
