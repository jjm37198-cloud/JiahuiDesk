const {app,BrowserWindow,ipcMain,shell,dialog,powerMonitor,Notification}=require('electron')
const path=require('node:path'),Store=require('./store.cjs'),gate=require('./gate.cjs'),Rules=require('./rules.cjs')
const profiles=require('./profile.cjs')
const smoke=process.argv.includes('--desk-test')
if(smoke)app.setPath('userData',require('node:fs').mkdtempSync(path.join(app.getPath('temp'),'desk-')))
let copies
let win,store,problem=''
const uninstall=process.argv.includes('--desk-uninstall-check')
if(!app.requestSingleInstanceLock({uninstall}))app.exit(uninstall?2:0)
else{
app.on('second-instance',()=>{if(win){win.restore();win.focus()}})
app.whenReady().then(async()=>{
 if(process.platform==='win32')app.setAppUserModelId(profiles.identity.appId)
 const root=smoke?app.getPath('userData'):path.join(process.env.LOCALAPPDATA||app.getPath('userData'),'JMAccountingDesk')
 copies=new (require('./documents-temp.cjs'))(app.getPath('userData'))
 const install=path.dirname(process.execPath)
 const guard=file=>{if(app.isPackaged)require('./lifecycle.cjs').separate(install,file)}
 if(app.isPackaged)require('./lifecycle.cjs').protect(install,smoke?root:root+profiles.identity.suffix,copies.root)
 if(uninstall){app.exit(copies.clean(true)?3:0);return}
 const cleanup=()=>copies.clean()?'旧附件副本清理失败，请关闭占用文件，稍后将自动重试。':''
 problem=cleanup()
 store=smoke?new Store(root):profiles.open(root,sources=>{
  const buttons=sources.map((_,i)=>'复制旧库 '+(i+1))
  const answer=dialog.showMessageBoxSync({message:'发现旧版工作台数据，请选择要复制的来源',detail:sources.map((dir,i)=>(i+1)+' · '+dir).join('\n')+'\n将复制并校验数据库与库内附件，原目录保持不变。',buttons:[...buttons,'使用空白库','取消启动'],defaultId:0,cancelId:sources.length+1})
  if(answer<sources.length)return sources[answer]
  if(answer===sources.length&&dialog.showMessageBoxSync({message:'确认使用空白库？下次启动将直接使用这个新库。',buttons:['取消','确认使用空白库'],defaultId:0,cancelId:0})===1)return false
  return null
 })
 if(!store){app.exit(0);return}
 function organizeShortcuts(){
  if(process.platform!=='win32'||!app.isPackaged||smoke)return '请在 Windows 安装版中整理桌面入口。'
  return require('./shortcuts.cjs').organize(app.getPath('desktop'),process.execPath,shell,(keep,links)=>
   dialog.showMessageBoxSync(win,{message:'将旧快捷方式移入桌面归档文件夹？',detail:'保留 '+keep+'\n将移动以下快捷方式，不卸载程序或更改数据。\n'+links.join('\n'),buttons:['取消','移动旧入口'],defaultId:0,cancelId:0})===1)
 }

 if(!smoke)store.review=(items,source,reviewed)=>{
  const groups=Rules.reviewGroups(items)
  if(!reviewed)for(const [i,g] of groups.entries()){
   if(dialog.showMessageBoxSync(win,{type:'warning',title:'逐页复核',
    message:g.category+' · 第 '+(i+1)+' / '+groups.length+' 页',
    detail:g.lines.join('\n'),buttons:['取消','本页已核对'],defaultId:0,cancelId:0})!==1)return false
  }
  const ok=dialog.showMessageBoxSync(win,{
   type:'warning',title:'财务数据复核',message:source+' · '+items.length+' 项复核'+(reviewed?' · 异常已逐项核对':'')+(items.some(x=>x.startsWith('疑似重复'))?'（含疑似重复，请先核实）':''),
   detail:items.slice(0,6).map(s=>s.slice(0,120)).join('\n')+(items.length>6?'\n其余 '+(items.length-6)+' 项请返回预览核查。':'')+'\n请核对来源、金额、币种、合同及批次范围。未核对请取消。',
   buttons:['取消，返回检查','我已核对，确认保存'],defaultId:0,cancelId:0
  })===1
  return ok
  }
 const pendingReview=store.inspection('deskV1')
 if(pendingReview&&!smoke)dialog.showErrorBox('历史数据需复核',pendingReview+'。请先备份并修正，复核前请勿使用相关统计。')
 const safety=new (require('./safety.cjs'))(store,guard)
 try{if(!safety.state.first)safety.patch({first:Date.now()})}catch(e){safety.state.error=e.message}
 async function tick(){
  if(busy)return
  busy=true
  try{
   const t=Date.now(),folder=safety.state.folder,notes=[]
   const clean=cleanup();if(clean)notes.push(clean)
   let real
   if(folder)try{guard(folder);real=require('node:fs').realpathSync(folder)}
   catch(e){notes.push('第二目录不可用 · '+e.message)}
   if(store.dueTypes(t).length||real){
    const result=await require('./maintenance.cjs')(store,'scheduled',t,{folder:real?folder:null,real,checked:safety.checked})
    if(result.problem)notes.push(result.problem)
    safety.state=result.state;safety.checked=result.checked
   }
   problem=notes.join(' · ')
  }catch(e){problem=e.message}finally{busy=false}
 }
 let busy=false
 ipcMain.handle('desk-maintain',async(e,op,k,v)=>{
  if(e.sender!==win.webContents||e.senderFrame!==win.webContents.mainFrame)throw Error('无权访问')
  if(op==='scheduled')throw Error('无效维护操作')
  if(busy)throw Error('已有后台操作，请稍后重试')
  busy=true
  try{
   if(op==='auditYear'){
    if(!/^(19|20|21)[0-9]{2}$/.test(String(k)))throw Error('请选择年度')
    const dest=await dialog.showSaveDialog(win,{title:'年度操作日志 · 不含完整业务库',defaultPath:'佳慧审计-'+k+'-'+Date.now()+'.json',filters:[{name:'JSON',extensions:['json']}]})
    if(dest.canceled||!dest.filePath)return false
    guard(dest.filePath)
    const receipt=await require('./maintenance.cjs')(store,op,dest.filePath,k)
    store.event('deskV1','年度日志归档',receipt)
    return receipt
   }
   if(op==='verifyYear'){
    const pick=await dialog.showOpenDialog(win,{title:'选择年度日志归档文件',properties:['openFile'],filters:[{name:'JSON',extensions:['json']}]})
    if(pick.canceled||!pick.filePaths[0])return false
    return await require('./maintenance.cjs')(store,op,pick.filePaths[0])
   }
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
 if(!smoke)tick();setInterval(tick,60000);powerMonitor.on('resume',tick)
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
 win.webContents.on('will-prevent-unload',event=>{
  const choice=dialog.showMessageBoxSync(win,{type:'warning',message:'有未提交的表格、未保存的月报或打开的窗口',detail:'退出将丢弃尚未保存的修改。',buttons:['返回工作台','放弃并退出'],defaultId:0,cancelId:0})
  if(choice===1)event.preventDefault()
 })
 win.on('focus',()=>win.flashFrame(false))
 ipcMain.on('desk',(e,op,k,v,source,evidence)=>{
 try{
 if(e.sender!==win.webContents||e.senderFrame!==win.webContents.mainFrame)throw Error('无权访问')
 if(busy&&['apply16','restore','import','manual','pin16','op16','secondFolder','stopSecond','restoreRecord'].includes(op))throw Error('后台操作尚未完成')
 if(['personal','exampleV1'].includes(k)&&['read','readState','write','reportOnly','draft16','openDocument','history'].includes(op))throw Error('正式版仅支持个人库')
 const applyRestore=()=>{
  if(!v?.reason?.trim()||!v.hash||!v.currentHash)throw Error('缺少恢复原因或未预览')
  const file=op==='restore'?k:path.basename(v.file||'JSON')
  const value=op==='restore'?store.backupData(k):k
  if(require('node:crypto').createHash('sha256').update(value).digest('hex')!==v.hash)throw Error('来源已变化，请重新预览')
  store.replace(value,op==='restore'?'备份恢复':'完整导入',file,v.reason.trim().slice(0,300),v)
 }
 const readState=()=>({body:store.get(k),stamp:store.batchStamp(k)})
 const reviewState=()=>{
  const baseline=store.get('deskV1')||'{}',prev=JSON.parse(baseline),raw=store.expand('deskV1',v,prev)
  const items=gate.changes(JSON.parse(raw),prev,source)
  return {items:items.slice(0,6),groups:Rules.reviewGroups(items),evidenceRequired:Rules.evidenceRequired(items),reviewHash:items.length?store.reviewHash('deskV1',baseline,raw):undefined}
 }
 const ops={organizeShortcuts,readState,inspection:()=>store.inspection(k),safety:safetyInfo,secondFolder,stopSecond:()=>safety.configure(''),history:()=>store.history(k,v),testing:()=>smoke,op16:()=>store.checkpoint(),headerId:()=>{if(typeof v!=='string'||v.length>65536)throw Error('表头过长');return require('node:crypto').createHash('sha256').update(v).digest('hex')},reportOnly:()=>store.reportOnly(k,v),draft16:()=>store.draftOnly(k,v),stats:()=>store.stats(),pin16:()=>store.snaps.pin(k,v),plan16:()=>store.retention(k),apply16:()=>store.retention(k,v,true),openDocument:()=>openDocument(k,v),attention:()=>attention(k),read:()=>store.get(k),write:()=>store.set(k,v,['工程导入','工程恢复','清空工程','重置工程','撤销导入','表格导入','双表导入'].includes(source)?source:undefined,undefined,evidence),checkReview:reviewState,periods:()=>store.periodLockInfo(),lockPeriod:()=>store.lockPeriod(k,v),unlockPeriod:()=>store.unlockPeriod(k,v),reconcile:()=>store.reconcile(),upgradeDiff:()=>store.lastUpgrade,recordHistory:()=>store.recordHistory(k,v),restoreRecord:()=>store.restoreRecord(k,v?.id,v?.seq,v?.which,v?.reason),info:()=>({items:store.list(),problem:[problem,safety.state.manualError,safety.state.problem,safety.state.error].filter(Boolean).join(" · ")}),paths:()=>({app:app.getAppPath(),data:path.dirname(store.dbPath),version:app.getVersion()}),manual,restore:applyRestore,import:applyRestore,folder:()=>{shell.openPath(store.dir).then(s=>{if(s)dialog.showErrorBox('打开失败',s)})}}
 if(!Object.hasOwn(ops,op))throw Error('无效操作')
 e.returnValue={value:ops[op]()}
 }catch(err){
 e.returnValue={error:err.message}}
 })
 await win.loadFile('index.html')
 if(smoke){
 const result=await win.webContents.executeJavaScript(require('node:fs').readFileSync(path.join(__dirname,'desktop-smoke.js'),'utf8'))
 app.exit(result&&!problem?0:1)
 }
}).catch(e=>{if(!smoke&&!uninstall)dialog.showErrorBox('启动失败，未覆盖原有数据',e.message);console.error(e);app.exit(1)})
app.on('window-all-closed',()=>app.quit())
app.on('will-quit',()=>{
 try{store?.db.close()}finally{copies?.clean(true)}
})
}
