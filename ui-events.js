'use strict'
// Only named actions are accepted. Attribute values are never evaluated as JavaScript.
;(()=>{
 const calls={organizeShortcuts,archiveYear,verifyYear,reviewLog,focusAt,riskAt,switchMode,startTrial,memberEdit,memberState,personTasks,tabAt,csv,edit,teamTasks,delegateTask,projectAt,act,agenda,go,fromMeeting,projectInfo,docEditor,showReminder,openRule,scanRules,toggleRule,removeRule,aoExport,aoCommit,aoHistory,importTemplate,trySample,exportIssues,applyImport,batchDetails,exportBatch,removeLedgerBatch,regenerateReport,copyReport,textReport,xlsxReport,viewDoc,monthJump,configReminder,exportChecklist,closeTools,resolveDeadline,finishReminder,toggleDoc,docFilter,groupDoc,openDoc,saveDocCopy,deleteDoc,health16,reconcile16,pin16,assign,deskHandle,deskTab,exportAudit,backToSource,jump,logPage,protectDesk,source,task,apExport,apChange,fusionRiskTab,openSelfTest,exportTestTemplates,dropFile,clearImport,clearDocFile}
 const click={
  'pop.close()':()=>$('pop').close(),
  'showArchive=!showArchive;render()':()=>{showArchive=!showArchive;render()},
  'f.more=!f.more;render()':()=>{f.more=!f.more;render()},
  'f={focus:f.focus};render()':()=>{f={focus:f.focus};render()},
  'reportMonth=prevMonth(day());go(8)':()=>{checkMonth=reportMonth=prevMonth(day());go(8)},
  "page=2;selectedProject='';tabAt(-1)":()=>{page=2;selectedProject='';tabAt(-1)},
  'aoReset(true);render()':()=>{
   if(aoOpen){
    if(pendingImport()&&!confirm('清除当前双表选择并重新开始？'))return
    aoReset(true)
   }else aoOpen=true
   render()
  },
  'aoReset();render()':()=>{aoOpen=false;render()},
  'importState.onlyIssues=!importState.onlyIssues;importState.previewPage=0;render()':()=>{importState.onlyIssues=!importState.onlyIssues;importState.previewPage=0;render()},
  'setMonth(prevMonth(reportMonth))':()=>setMonth(prevMonth(reportMonth)),
  'setMonth(prevMonth(reportMonth,1))':()=>setMonth(prevMonth(reportMonth,1)),
  'setMonth(day().slice(0,7))':()=>setMonth(day().slice(0,7)),
  'changeCheck(prevMonth(checkMonth))':()=>changeCheck(prevMonth(checkMonth)),
  'changeCheck(prevMonth(checkMonth,1))':()=>changeCheck(prevMonth(checkMonth,1)),
  "apChange('query',document.getElementById('apQ').value)":()=>apChange('query',$('apQ').value)
 }
 function run(action){
  if(action==='previousView()')return previousView()
  if(Object.hasOwn(click,action))return click[action]()
  let m
  if((m=/^page=([13]);tabAt\((-?\d+)\)$/.exec(action))){page=+m[1];return tabAt(+m[2])}
  if((m=/^(pageSlice|importState\.previewPage)=(\d+);render\(\)$/.exec(action))){
   if(m[1]==='pageSlice')pageSlice=+m[2];else importState.previewPage=+m[2]
   return render()
  }
  if((m=/^document\.getElementById\("(memberDialog|alert15)"\)\.close\(\)$/.exec(action)))return $(m[1]).close()
  if((m=/^document\.getElementById\("(importFile|ao[01])"\)\.click\(\)$/.exec(action)))return $(m[1]).click()
  if((m=/^changeCheck\(checkMonth,(\d+)\)$/.exec(action)))return changeCheck(checkMonth,+m[1])
  if((m=/^toggleDoc\((\d+)\);closeTools\(\)$/.exec(action))){toggleDoc(+m[1]);return closeTools()}
  m=/^(\w+)\((.*)\)$/.exec(action)
  if(!m||!Object.hasOwn(calls,m[1]))throw Error('未注册的工作台操作')
  const args=JSON.parse('['+m[2].replace(/'([a-zA-Z0-9_-]*)'/g,'"$1"')+']')
  if(args.some(a=>a!==null&&typeof a==='object'))throw Error('操作参数无效')
  return calls[m[1]](...args)
 }
 function changeField(el,a){
  const value=el.value
  let m
  if((m=/^f\.(project|module|owner|status|priority|date|start|end|q)=/.exec(a))){f[m[1]]=value;return render()}
  if((m=/^change\((-?\d+),/.exec(a)))return change(+m[1],el.selectedIndex)
  if((m=/^aoFile\(([01]),/.exec(a)))return aoFiles(+m[1],Array.from(el.files))
  if((m=/^(mapColumn|apChange)\('([\w.-]+)',/.exec(a)))return (m[1]==='mapColumn'?mapColumn:apChange)(m[2],value)
  if((m=/^if\(this.checked\)importState.ignored.add\((\d+)\)/.exec(a))){
   if(el.checked)importState.ignored.add(+m[1]);else importState.ignored.delete(+m[1])
   return render()
  }
  switch(a){
   case 'checkPerson=this.value;pageSlice=0;render()':checkPerson=value;pageSlice=0;return render()
   case 'checkModule=this.value;pageSlice=0;render()':checkModule=value;pageSlice=0;return render()
   case 'openImport(this.files[0])':return openImport(el.files[0])
   case 'readSheet(Number(this.value))':return readSheet(Number(value))
   case 'remap(Number(this.value),null)':return remap(Number(value),null)
   case 'remap(null,Number(this.value))':return remap(null,Number(value))
   case 'changeCheck(this.value)':return changeCheck(value)
   case 'setMonth(this.value)':return setMonth(value)
   case "changeRisk(this.value);summary('risk')":changeRisk(value);return summary('risk')
   default:throw Error('未注册的字段操作')
  }
 }
 const dropZone=e=>{const t=e.target;return t&&t.closest?t.closest('[data-drop]'):null}
 const fileOf=e=>{const t=e.dataTransfer;if(!t)return null;if(t.files&&t.files[0])return t.files[0];if(t.items&&t.items[0]&&t.items[0].getAsFile)return t.items[0].getAsFile();return null}
 for(const event of ['dragover','dragleave','drop']){
  document.addEventListener(event,e=>{
   const el=dropZone(e)
   if(!el)return
   if(event==='dragover'){e.preventDefault();if(e.dataTransfer)e.dataTransfer.dropEffect='copy';el.classList.add('dragging');return}
   if(event==='dragleave'){el.classList.remove('dragging');return}
   e.preventDefault();el.classList.remove('dragging')
   const file=fileOf(e)
   if(!file)return
   const spec=el.getAttribute('data-drop')||''
   const [kind,arg]=spec.split(':')
   if(e.dataTransfer.files?.length>1){
    if(kind==='ao')return aoFiles(Number(arg),Array.from(e.dataTransfer.files))
    return alert('此处一次处理一份文件。余额表和明细账请到安哥拉双表一起导入。')
   }
   dropFile(kind,arg==null||arg===''?null:arg,file)
  },false)
 }
 for(const event of ['click','change','input','keydown','toggle']){
  const attr='data-ui-'+event
  document.addEventListener(event,e=>{
   const el=e.target.closest?.('['+attr+']')
   if(!el||el.disabled)return
   const a=el.getAttribute(attr)
   if(event==='click')return run(a)
   if(event==='change')return changeField(el,a)
   if(event==='input')return a==='storeReport()'?storeReport():findDoc(el.value)
   if(event==='keydown'&&e.key==='Enter')return apChange('query',el.value)
   if(event==='toggle'&&importState)importState.mapOpen=el.open
  },event==='toggle')
 }
})()
