;(()=>{
const home=$('fh'),box=$('engineering'),side=$('side')
const groups={'总览':{home:'综合首页',risk:'异常检查中心'},'个人工作':{0:'工作事项总览',1:'日常工作',2:'SAP 与项目协作',3:'团队管理'},'工程管理':{dashboard:'工程总览',projects:'项目档案',documents:'工程资料',progress:'进度监控',payments:'付款管理'},'财务核算':{ap:'应付账款分析',payables:'供应商应付比对',cip:'在建工程构成',transfer:'转固管理',assets:'固定资产',assetChanges:'资产变更记录'},'基础资料':{suppliers:'供应商',projectSuppliers:'项目供应商匹配',contracts:'合同台账'},'数据管理':{center:'数据中心',ao:'安哥拉双表核对',7:'工作与财务导入',data:'工程数据与导入'},'工作助手':{9:'月度检查',10:'固定资料库',6:'周期工作',8:'工作月报',4:'工作复盘',5:'数据备份',audit:'操作日志'}}
const names=Object.assign({},...Object.values(groups)),icons=['M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z','M12 3 2 21h20zM12 9v5m0 2v2','M4 3h16v18H4zM7 8h10M7 12h10M7 16h6','M3 20V4m0 16h18M7 16V9m5 7V4m5 12v-5','M2 6h8l3 3h9v11H2z','M4 7h16l-4-4M20 17H4l4 4']
Object.assign(names,{today:'日常工作待办',monthly:'月度检查与月报',vault:'固定资料库',import:'统一表格导入',backup:'数据备份与日志'})
const VERSION=deskVersion
window.organizeShortcuts=()=>{
 try{alert(desk('organizeShortcuts'))}catch(e){alert('快捷方式整理未完成 · '+e.message)}
}
const navItems=[
 {k:'home',l:'工作台首页',g:'开始',i:0},{k:'risk',l:'异常与对账中心',g:'开始',i:1},
 {k:'projects',l:'项目与供应商',g:'业务台账',i:2},{k:'contracts',l:'合同台账',g:'业务台账',i:3},
 {k:'progress',l:'进度与工程资料',g:'业务台账',i:4},{k:'payments',l:'应付与付款核销',g:'业务台账',i:3},
 {k:'assets',l:'在建工程与资产',g:'业务台账',i:5},
 {k:'today',l:'日常工作待办',g:'个人与工具',i:0},{k:'monthly',l:'月度检查与月报',g:'个人与工具',i:2},
 {k:'vault',l:'固定资料库',g:'个人与工具',i:4},{k:'import',l:'统一表格导入',g:'个人与工具',i:5},
 {k:'backup',l:'数据备份与日志',g:'个人与工具',i:2}
]
function navOf(k){
 k=String(k)
 if(k==='risk')return 'risk'
 if(['projects','suppliers','projectSuppliers'].includes(k))return 'projects'
 if(k==='contracts')return 'contracts'
 if(['progress','documents'].includes(k))return 'progress'
 if(['payments','payables','ap'].includes(k))return 'payments'
 if(['cip','transfer','assets','assetChanges'].includes(k))return 'assets'
 if(['0','1','2','3','4','6','today'].includes(k))return 'today'
 if(['8','9','monthly'].includes(k))return 'monthly'
 if(k==='10')return 'vault'
 if(['center','ao','7','data','import'].includes(k))return 'import'
 if(['5','audit','backup'].includes(k))return 'backup'
 return k==='home'?'home':'home'
}
const trail=[]
let returning=false
function previousView(){
 const prev=trail.at(-1)
 if(!prev)return
 returning=true
 try{
  jump(prev)
  if(active===prev){trail.pop();mark(active)}
 }finally{returning=false}
}
window.previousView=previousView
let returnPoint=null
let engineeringModal=false
let frame,info,active='home',pending,issues=[],filter='all',routeToken=0
let riskTab='issues',lastWizardStep=0
let lastGroup=''
side.innerHTML='<div class="row brand"><i id=logo>'+icon(0)+'</i>佳慧个人工作台</div>'+navItems.map(n=>{
 const head=n.g!==lastGroup?'<small>'+n.g+'</small>':'';lastGroup=n.g
 return head+'<button id="n'+n.k+'" title="'+n.l+'" data-ui-click="jump(\''+n.k+'\')">'+icon(n.i)+n.l+'</button>'
}).join('')+'<div class="version"><small>正式版 v'+esc(VERSION)+'</small><button type="button" data-ui-click="organizeShortcuts()">整理旧快捷方式</button></div>'
const sections={
 today:['1','0','2','3','6','4'],monthly:['9','8'],backup:['5','audit'],
 import:['7','center','ao'],payments:['payments','payables','ap'],
 projects:['projects','suppliers','projectSuppliers'],progress:['progress','documents'],
 assets:['cip','transfer','assets','assetChanges']
}
const tabTitles={'7':'工作与财务表格',center:'工程数据中心',ao:'安哥拉双表','5':'备份与恢复'}
function sectionNav(nav,k){
 const bar=$('sectionNav'),items=sections[nav]||[]
 if(!bar)return
 const selected=k==='data'?'center':k
 const back=returnPoint&&['projects','payments','progress','assets','contracts'].includes(nav)
 const prev=trail.at(-1)
 const previous=!back&&prev?'<button data-ui-click="previousView()">← 返回'+esc(tabTitles[prev]||names[prev])+'</button>':''
 bar.hidden=!items.length&&!back&&!previous
 bar.innerHTML=previous+(back?'<button data-ui-click="backToSource()">← 返回'+(returnPoint.origin==='risk'?'异常列表':'工作台首页')+'</button>':'')+items.map(id=>'<button type="button" class="'+(id===selected?'on':'')+'" aria-current="'+(id===selected?'page':'false')+'" data-ui-click="jump(\''+id+'\')">'+(tabTitles[id]||names[id])+'</button>').join('')
}
function mark(k){
 if(!returning&&active!==String(k)&&Object.hasOwn(names,active)){
  trail.push(active)
  if(trail.length>20)trail.shift()
 }
 active=String(k)
 const nav=navOf(active)
 sectionNav(nav,active)
 side.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.id==='n'+nav))
 const parentTitle=sections[nav]?navItems.find(n=>n.k===nav)?.l:''
 $('crumb').textContent=(demo?'示例库':'个人库')+' / '+(parentTitle?parentTitle+' / ':'')+(tabTitles[k]||names[k]||'')
}
window.hasEngineeringModal=()=>engineeringModal
window.fusionActiveKey=()=>active
function show(k){
 const work=/^\d+$/.test(k)||k==='ao'
 $('app').hidden=!work
 home.hidden=!['home','risk','audit','ap','center'].includes(k)
 box.hidden=work||!home.hidden
 if(box.hidden&&frame?.contentWindow)frame.contentWindow.postMessage({action:"cancelRead"},"*")
 mark(k)
}
window.fusionPersonal=i=>{show(i===7&&aoOpen?'ao':i);queueMicrotask(()=>mark(active))}
window.fusionRiskTab=t=>{riskTab=t==='recon'?'recon':'issues';if(typeof summary==='function')summary('risk')}
function dataCenter(){
 let problem=''
 try{problem=desk('inspection',key())}catch(e){problem='检查未完成 · '+e.message}
 const card=(id,title,desc)=>'<article><h3>'+title+'</h3><p>'+desc+'</p>'+button('打开 →',"jump('"+id+"')",'primary')+'</article>'
 home.innerHTML='<h1>数据中心</h1><p>选择数据来源。保存前请核对原表、期间、币种及关联关系。</p>'+
 '<article><h3>当前库检查</h3><p>'+esc(problem?'需复核 · '+problem:'未发现违反入库规则的数据。请另行核对原始单据。')+'</p>'+button('查看操作与复核记录',"jump('audit')")+'</article>'+
 '<div class=split>'+card('7','工作与财务表格','事项、凭证明细、科目余额。财务表须填主体及币种，余额按借正贷负填写。')+
 card('ao','安哥拉双表核对','起止月一致的余额表与明细账，支持无表头单独选表。差异可导出，修正后重新提交。')+'</div>'+
 '<div class=split>'+card('data','工程台账导入','先建项目和供应商，再录合同、进度、应付与付款。')+
 card('5','备份与恢复','恢复会替换个人库，请先预览、核对变动并填写原因。')+'</div>'+
 '<article><h3>批量表格导入</h3><p>所有台账统一从对应业务页右上角「导入 Excel / 粘贴」进入；也可以先到统一导入页选择目标台账。系统会锁定当前台账，避免导错表。</p><div class=row>'+button('统一表格导入',"jump('import')",'primary')+button('工程数据与导入',"jump('data')")+button('导出工程导入模板包',"exportTestTemplates()")+'</div></article>'
}
const positions=new Map()
function jump(k,pid,record){
 k=String(k)
 if(!Object.hasOwn(names,k))return
 if(page===7&&(aoBusy||importState?.working)&&active!==k){alert('正在读取表格，请等待读取完成再切换。');return}
 if(engineeringModal&&!box.hidden){alert('请先保存或关闭当前工程窗口，再切换页面。');return}
 if(!returning&&['home','risk'].includes(k))returnPoint=null
 if(k==='today')return jump('1')
 if(k==='monthly')return jump('9')
 if(k==='vault')return jump('10')
 if(k==='import')return jump('7')
 if(k==='backup')return jump('5')
 if(reportFailed){if(!allowLeave())return;reportFailed=false}
 positions.set(active,window.scrollY||0)
 pending=null
 if(k==='center'){show(k);dataCenter()}
 else if(k==='7'){aoOpen=false;go(7)}
 else if(/^\d+$/.test(k))go(+k)
 else if(k==='ao'){if(page!==7)go(7);aoOpen=true;render()}
 else if(k==='ap'){show(k);apView()}
 else if(k==='audit'){show(k);logPage()}
 else if(k==='home'||k==='risk'){
  show(k)
  if(info)summary(k);else home.textContent='正在读取工程数据…'
 }else{
  show(k);pending={action:'view',view:k,pid,record}
  if(info)frame.contentWindow.postMessage(pending,'*')
 }
 if(active===k)window.scrollTo(0,record?0:positions.get(k)||0)
}
window.fusionLoad=()=>{
 trail.length=0;positions.clear();focusPage=riskPage=0;filter='all';lastFaults=null;query='';pages=[0];queue='全部';riskTab='issues'
 engineeringModal=false;returnPoint=null
 apMode=apGroup=apQ=apCur=apStatus='';apPage=0;apSheets=[]
 info=null;pending=null
 frame=document.createElement('iframe')
 frame.title='工程财务'
 frame.setAttribute('sandbox','allow-scripts allow-modals allow-downloads')
 frame.src='engineering.html'
 box.replaceChildren(frame)
 const current=frame
 setTimeout(()=>{if(frame===current&&!info)home.textContent='工程页加载失败，请重启工作台。'},18000)
}
function evidenceDialog(groups,source,onOk,onCancel){
 const modal=document.createElement('dialog')
 modal.style.cssText='width:min(760px,92vw);padding:24px;border:0;border-radius:16px'
 modal.innerHTML='<h2>逐项复核</h2><p>'+esc(source||'工程保存')+' · 请对照凭证和合同，发现错误请返回修改。</p><div role=status></div><form><section style="display:block;max-height:42vh;overflow:auto"></section><label>复核依据（必填）<input required maxlength="240" style="width:100%"></label><label>凭证或合同编号（选填）<input maxlength="120" style="width:100%"></label><div class=line><button type=button>返回修改</button><button type=button>上一页</button><button type=submit class=primary></button></div></form>'
 const form=modal.querySelector('form'),body=form.querySelector('section')
 const [cancel,prev,next]=form.querySelectorAll('button'),[reason,ref]=form.querySelectorAll('input')
 const checked=groups.map(()=>new Set())
 let page=0,done=false
 const total=groups.reduce((n,x)=>n+x.lines.length,0)
 function progress(){
  const n=checked.reduce((v,x)=>v+x.size,0)
  modal.querySelector('[role=status]').textContent=groups[page].category+' · 第 '+(page+1)+' / '+groups.length+' 页 · 已核对 '+n+' 项，待核对 '+(total-n)+' 项'
  next.disabled=checked[page].size!==groups[page].lines.length
 }
 function draw(){
  body.innerHTML=groups[page].lines.map((line,i)=>'<label style="display:block;padding:10px;overflow-wrap:anywhere"><input type=checkbox '+(checked[page].has(i)?'checked':'')+'> '+esc(line)+'</label>').join('')
  body.querySelectorAll('input').forEach((el,i)=>el.onchange=()=>{if(el.checked)checked[page].add(i);else checked[page].delete(i);progress()})
  body.scrollTop=0;prev.disabled=!page
  reason.required=page===groups.length-1
  next.textContent=reason.required?'提交复核，继续保存':'下一页'
  progress()
 }
 cancel.onclick=()=>modal.close()
 prev.onclick=()=>{if(page){page--;draw()}}
 form.onsubmit=e=>{
  e.preventDefault()
  if(next.disabled)return
  if(page+1<groups.length){page++;draw();return}
  if(!reason.value.trim()||groups.some((g,i)=>checked[i].size!==g.lines.length)){reason.focus();return}
  done=true;modal.close();onOk({reason:reason.value.trim(),voucherRef:ref.value.trim(),reviewedCount:total})
 }
 document.body.appendChild(modal)
 modal.onclose=()=>{modal.remove();if(!done)onCancel()}
 draw();modal.showModal()
}
addEventListener('message',event=>{
 if(event.source!==frame.contentWindow||!event.data)return
 const m=event.data
 if(m.action==='modal'){engineeringModal=!!m.open;return}
 if(m.action==='start')return frame.contentWindow.postMessage({action:'init',db:engineering,demo,smoke:desk('testing')},'*')
 if(m.action==='route'){if(!box.hidden&&Object.hasOwn(names,m.view)&&(!pending||m.view===pending.view)){mark(m.view);pending=null}return}
 if(m.action==='commit'){
  const reply=ok=>{if(m.receipt)event.source.postMessage({action:'committed',receipt:m.receipt,ok},'*')}
  if(!demo&&engineering&&(m.protect||['cip','transfers','assetChanges','suppliers','projectSuppliers','projects','payments','assets','progress','contracts','payables','documents'].some(k=>engineering[k]?.length>m.db[k]?.length))){
   try{desk('op16')}catch(err){alert('操作前备份失败，已回退。'+err.message);if(m.receipt)return reply(false);fusionLoad();jump('home');return}
  }
  const previous=engineering
  const finish=evidence=>{
   if(engineering!==previous){alert('工程数据已更新，请重新核对');reply(false);return}
   engineering=m.db
   if(!save(m.source,m.receipt?()=>{engineering=previous}:undefined,evidence)){
    if(m.receipt)return reply(false)
    jump('home');return
   }
   reply(true)
  }
  if(!demo){
   let check=null
   try{if(typeof pruneDeadlineLog==='function')pruneDeadlineLog();check=desk('checkReview',key(),stateJSON(m.db),m.source);if(!check||!Array.isArray(check.items))throw Error('未收到校验结果')}catch(err){
    engineering=previous;alert('复核检查失败，未保存。'+err.message)
    if(m.receipt)reply(false);else {fusionLoad();jump('home')}
    return
   }
   if(check?.groups?.length)return evidenceDialog(check.groups,m.source,e=>finish({...e,reviewHash:check.reviewHash}),()=>{if(m.receipt)reply(false);else{fusionLoad();jump('home')}})
  }
  finish()
 }else if(m.action==='recordHistory'){
  try{event.source.postMessage({action:'recordHistoryResult',requestId:m.requestId,entity:m.entity,id:m.id,value:desk('recordHistory',m.entity,m.id)},'*')}
  catch(err){event.source.postMessage({action:'recordHistoryError',requestId:m.requestId,error:err.message},'*')}
  return
 }else if(m.action==='reconcile'){
  try{event.source.postMessage({action:'reconcileResult',requestId:m.requestId,value:desk('reconcile')},'*')}
  catch(err){event.source.postMessage({action:'reconcileError',requestId:m.requestId,error:err.message},'*')}
  return
 }else if(m.action==='open'){
  if(Object.hasOwn(names,m.key))jump(m.key)
  return
 }else if(m.action==='exportAllTemplates'){
  if(frame?.contentWindow)frame.contentWindow.postMessage({action:'exportAllTemplates'},'*')
  return
 }else if(m.action==='restoreRecord'){
  try{
   desk('restoreRecord',m.entity,{id:m.id,seq:m.seq,which:m.which,reason:m.reason})
   const fresh=JSON.parse(desk('read','deskV1')||'{}')
   if(fresh.engineering)engineering=fresh.engineering
   if(frame?.contentWindow)frame.contentWindow.postMessage({action:'reload',db:engineering},'*')
   event.source.postMessage({action:'restoreRecordResult',requestId:m.requestId,ok:true},'*')
  }catch(err){event.source.postMessage({action:'restoreRecordResult',requestId:m.requestId,ok:false,error:err.message},'*')}
  return
 }else if(m.action!=='ready')return
 info=m.info
 if(!home.hidden&&!['audit','center'].includes(active))summary(active)
 if(m.action==='ready'&&pending)frame.contentWindow.postMessage(pending,'*')
})
let query='',pages=[0],auditRows=[]
const fieldsCN={evidence:'复核依据及对应记录',summary:'复核摘要',digest:'数据校验值',result:'复核结果',count:'数量',amount:'原币金额',amountAOA:'宽扎金额',cents:'核销金额（分）',supplierId:'供应商编号',contractId:'合同编号',projectId:'项目编号',currency:'币种',id:'记录编号',invoiceNo:'单号',payee:'收款人',payDate:'付款日期',billRef:'应付单',paymentRef:'付款单',status:'状态',note:'备注',title:'标题',name:'名称',owner:'负责人',reason:'原因',voided:'撤销时间',created:'创建时间',count:'数量',records:'批次校验值'}
function auditDetail(row){
 const a=JSON.parse(row.prior)||{},b=JSON.parse(row.current)||{}
 const fmt=x=>x==null?'—':esc(typeof x==='object'?JSON.stringify(x):String(x))
 return '<p>事务 '+esc(row.tx)+' · '+esc(row.rid)+'</p><table style="table-layout:fixed;width:100%;overflow-wrap:anywhere;white-space:normal"><tr><th>字段</th><th>变更前</th><th>变更后</th></tr>'+[...new Set([...Object.keys(a),...Object.keys(b)])].filter(k=>JSON.stringify(a[k])!==JSON.stringify(b[k])).map(k=>'<tr><td>'+esc(Object.hasOwn(fieldsCN,k)?fieldsCN[k]:k)+'</td><td style="white-space:pre-wrap">'+fmt(a[k])+'</td><td style="white-space:pre-wrap">'+fmt(b[k])+'</td></tr>').join('')+'</table>'
}
function logPage(action){
 if(action==='search'){query=$('auditQuery').value.trim();pages=[0]}
 if(action==='next'&&auditRows.length>50)pages.push(auditRows[49].seq)
 if(action==='prev'&&pages.length>1)pages.pop()
 auditRows=desk('history',key(),{q:query,before:pages.at(-1)})||[]
 home.innerHTML=`<div class=line><b><h1>操作日志</h1></b><button data-ui-click="jump('backup')">返回备份与日志</button></div><p class="muted">按本机账户记录保存成功的业务变更。点击记录查看前后值，同一事务代表一次保存。日志从本版开始，恢复备份保留本机历史。草稿、查询和附件正文不入日志，导入明细按批次记录。完整 JSON 备份包含个人库日志和本版起变更或删除的批次明细，迁入历史保留原事务号，标记来源。</p>
 <article><div class="line"><input style="flex:1" id="auditQuery" maxlength="150" placeholder="搜索单号、金额、模块、记录编号或事务" value="${esc(query)}"><button data-ui-click="logPage('search')">查询</button><button data-ui-click="exportAudit()">导出筛选日志</button></div>
 ${demo?'':'<p>按本机年度归档操作日志，保留原日志。恢复业务数据请使用完整 JSON 备份。</p><div class=line><input aria-label="归档年度" id="auditYear" type=number min=1900 max=2199 value="'+new Date().getFullYear()+'"><button data-ui-click="archiveYear()">归档年度日志</button><button data-ui-click="verifyYear()">核验归档文件</button><button data-ui-click="reviewLog()">查看人工复核</button></div>'}
 ${auditRows.slice(0,50).map((r,i)=>{
 const v=JSON.parse(r.current||r.prior)||{}
 return '<details style="padding:14px 0;border-bottom:1px solid #eee"><summary style="cursor:pointer">#'+r.seq+'　'+esc(new Date(r.stamp).toLocaleString())+'　'+esc(r.actor)+'　<b>'+esc(r.kind)+' · '+esc(r.action)+'</b>　'+esc(v.invoiceNo||v.name||v.title||v.billRef||v.payee||r.rid)+'　'+esc(r.source)+'</summary>'+auditDetail(r)+'</details>'
 }).join('')||'<p>没有匹配的操作</p>'}
 <div class="line"><button data-ui-click="logPage('prev')" ${pages.length===1?'disabled':''}>上一页</button>第 ${pages.length} 页<button data-ui-click="logPage('next')" ${auditRows.length<=50?'disabled':''}>下一页</button></div></article>`
 $('auditQuery').onkeydown=e=>{if(e.key==='Enter')logPage('search')}
}
function exportAudit(){
 const result=[]
 let before=0
 for(;;){
  const list=desk('history',key(),{q:query,before})
  for(const r of list.slice(0,50))result.push({...r,prior:JSON.parse(r.prior),current:JSON.parse(r.current)})
  if(list.length<=50)break
  before=list[49].seq
 }
 saveFile14('操作日志-'+day()+'.json',JSON.stringify(result,null,2),'application/json')
}
async function annualLog(verify){
 if(demo)return
 try{
  const result=await background(verify?'verifyYear':'auditYear',$('auditYear').value)
  if(result)alert((verify?'与本机归档校验值一致':'已归档并记录校验值')+' · '+result.year+' 年 · '+result.count+' 条')
  if(active==='audit')logPage()
 }catch(e){alert('日志操作未完成 · '+e.message)}
}
Object.assign(window,{logPage,exportAudit,archiveYear:()=>annualLog(false),verifyYear:()=>annualLog(true),reviewLog(){query='人工复核';pages=[0];logPage()}})

function task(i){jump(0);edit(i)}
function source(i){
 const v=issues[i]
 if(!v)return
 const origin=active
 const state={origin,filter,riskTab,queue,focusPage,riskPage,inner:$('priorityRows')?.scrollTop||0,scroll:window.scrollY||0}
 jump(v.view,v.pid,v.record)
 if(active===v.view&&['risk','home'].includes(origin)){
  returnPoint=state
  mark(active)
 }
}
function backToSource(){
 if(!returnPoint)return
 const old=returnPoint
 returning=true
 try{jump(old.origin)}finally{returning=false}
 if(active!==old.origin)return
 const from=trail.lastIndexOf(old.origin)
 if(from>=0)trail.length=from
 returnPoint=null
 filter=old.filter;riskTab=old.riskTab;queue=old.queue;focusPage=old.focusPage;riskPage=old.riskPage
 summary(active);mark(active);window.scrollTo(0,old.scroll)
 if($('priorityRows'))$('priorityRows').scrollTop=old.inner
}
function assign(i){
 const v=issues[i],n=data.findIndex(t=>t.fusionId===v.key&&!t.done)
 jump(1)
 if(n>=0)return edit(n)
 edit(null,false,{module:'台账核对',title:v.title,priority:'高',note:v.note,project:v.project,fusionId:v.key})
}
function safetyPanel(){
 if(demo)return '<article>示例库 · 请返回个人库管理备份</article>'
 try{
 const s=desk('safety')
 if(!s)return ''
 const stamp=t=>t?new Date(t).toLocaleString('zh-CN',{hour12:false}):'暂无'
 const a=s.stats
 return `<article style="margin:10px 0;padding:12px 16px"><div class=line><b>本机备份</b><button data-ui-click="protectDesk('manual')">立即备份</button><button class="primary" data-ui-click="protectDesk('exportLocal')">导出 JSON</button><button data-ui-click="protectDesk('secondFolder')">${s.folder?'更换':'设置'}第二目录</button>${s.folder?'<button data-ui-click="protectDesk(\'stopSecond\')">停用第二目录</button>':''}</div>
 ${[s.problem,s.error,s.remind?'请导出独立 JSON · '+(s.rows>=30?'新增已达 30 条':'已满 7 天'):'',a.over?'自动快照超出配额，最新和锁定快照将保留':'',a.free<a.db*2+16777216?'可用空间偏低，下一次快照可能失败，请先释放空间':'',a.config&&a.auto>=a.config.mb*1048576*0.85?'自动快照占用已达配额的 85%，可在备份页预览保留策略':''].filter(Boolean).map(x=>'<p role="alert" style="color:#b91c1c;font-weight:bold">'+esc(x)+'</p>').join('')}
 <small>最近自动快照 ${stamp(s.auto)}　手动导出 ${stamp(s.last)}　新增约 ${s.rows} 条</small>
 <small>业务库 ${prettyBytes(a.db)}　备份目录 ${prettyBytes(a.full+a.auto)}　主盘剩余 ${prettyBytes(a.free)}　${a.config?("快照配额 "+a.config.mb+" MB"):""}</small>
 ${s.folder?'<small style="overflow-wrap:anywhere">第二目录 '+esc(s.folder)+' · 最近写入 '+stamp(s.mirror)+' · 文件占用 '+prettyBytes(s.size||0)+' · 每天一份，需自行清理</small>':''}</article>`
 }catch(e){return '<article class="danger">读取备份状态失败 '+esc(e.message)+' <button data-ui-click="protectDesk(\'exportLocal\')">导出 JSON</button></article>'}
}
async function protectDesk(op){
 if(demo)return
 if(op==='secondFolder'&&!confirm('选择本地非同步目录。立即及以后每天首次运行时自动保存完整个人 JSON（含附件和审计日志，未加密）。不自动删除，建议使用受控的其他磁盘。继续？'))return
 if(op==='stopSecond'&&!confirm('停止第二目录备份？已保存文件会保留。'))return
 try{
  const ok=['manual','exportLocal'].includes(op)?await background(op):desk(op)
  if(op==='manual'||op==='exportLocal'&&ok)alert(op==='manual'?'本机完整备份成功':'JSON 已导出并校验')
 }catch(e){alert(e.message)}
 refresh();summary('home')
}
let queue='全部',entries=[],focusPage=0,riskPage=0
function pager(page,count,size,action){
 const pages=Math.ceil(count/size)
 return pages<=1?'':'<div class=line>'+ (page?button('上一页',action+'('+(page-1)+')'):'')+'<small>第 '+(page+1)+' / '+pages+' 页 · 共 '+count+' 项</small>'+(page+1<pages?button('下一页',action+'('+(page+1)+')'):'')+'</div>'
}
window.focusAt=i=>{focusPage=i;summary('home')}
window.riskAt=i=>{riskPage=i;summary('risk')}
function priorities(db,today){
 if(!db)return []
 const out=[],used=new Map(),paid=new Map()
 const futurePayments=new Set(db.payments.filter(p=>p.payDate>today).map(p=>p.id))
 for(const a of db.allocations||[])if(!a.voided&&!futurePayments.has(a.paymentId)){
  used.set(a.billId,(used.get(a.billId)||0)+a.cents)
  paid.set(a.paymentId,(paid.get(a.paymentId)||0)+a.cents)
 }
 const project=new Map(db.projects.map(x=>[x.id,x.name])),vendors=new Map(db.suppliers.map(x=>[x.id,x.name]))
 const offset=(date,days)=>new Date(Date.parse(date)+days*86400000).toISOString().slice(0,10)
 function add(r,view,tag,title,value,due,category='跟进'){
  const name=project.get(r.projectId)||'未关联项目'
  out.push({key:tag+':'+r.id,project:name,pid:r.projectId||'',view,record:r.id,title:title+' · '+(r.contractNo||r.invoiceNo||vendors.get(r.supplierId)||r.name||r.payee||r.id),note:name+' · '+(r.note||r.id),value,category,due})
 }
 for(const c of db.contracts)if(c.status==='履行中'&&validDate(c.endDate||'')&&c.endDate<=offset(today,30))add(c,'contracts','expiry','合同到期核查','履行中',c.endDate)
 for(const b of db.payables){
  if(!validDate(b.confirmDate||"")||b.confirmDate>today)continue
  const left=Math.round(b.amount*100)-(used.get(b.id)||0)
  if(left>0&&validDate(b.dueDate||'')&&b.dueDate<=offset(today,7))add(b,'payables','bill','应付到期核查','待核销 '+(left/100).toFixed(2)+' '+b.currency,b.dueDate)
 }
 for(const p of db.payments)if(!futurePayments.has(p.id)&&['已付清','部分付款'].includes(p.status)){
  const left=Math.round(p.amount*100)-(paid.get(p.id)||0)
  if(left>0)add(p,'payments','match','实付待核销',(left/100).toFixed(2)+' '+p.currency,'','待核销')
  if(['未开票','部分开票'].includes(p.invoiceStatus)&&validDate(p.payDate||'')&&p.payDate<=offset(today,-30))add(p,'payments','invoice','付款满 30 天 · 核查发票',p.invoiceStatus,'')
 }
 for(const p of db.progress)if(p.confirmStatus!=='已确认')add(p,'progress','confirm','进度待确认',p.month||'待复核','','待复核')
 return out
}

function focusList(open,date,clock){
 const list=[]
 for(const t of open){
  const due=t.due||'',over=due&&(due<date||due===date&&t.clock&&t.clock<clock)
  const labels=[]
  if(over)labels.push('逾期')
  else if(due===date)labels.push('今日到期')
  if(needsReview(t))labels.push('待复核')
  if(dueFollow(t)||exception(t))labels.push('跟进')
  if(labels.length)list.push({title:t.title,note:t.owner+' · '+t.module,date:due,clock:t.clock,labels,id:t.id})
 }
 for(const [i,x] of issues.entries()){
  const labels=[x.category||'异常']
  if(x.due&&x.due<date)labels.unshift('逾期')
  else if(x.due===date)labels.unshift('今日到期')
  list.push({title:x.title,note:x.note+' · '+x.value,labels,date:x.due,i})
 }
 const tabs=['全部','逾期','今日到期','待复核','待核销','跟进','异常']
 entries=list.filter(x=>queue==='全部'||x.labels.includes(queue)).sort((a,b)=>tabs.indexOf(a.labels[0])-tabs.indexOf(b.labels[0])||((a.date||'9999')+(a.clock||'23:59')).localeCompare((b.date||'9999')+(b.clock||'23:59')))
 focusPage=Math.min(focusPage,Math.max(0,Math.ceil(entries.length/6)-1))
 return '<article><div class=line style="flex-wrap:wrap"><b>优先处理</b>'+tabs.map((k,j)=>'<button style="'+(queue===k?'background:#2455bb;color:white':'')+'" data-ui-click="deskTab('+j+')">'+k+' '+list.filter(x=>!j||x.labels.includes(k)).length+'</button>').join('')+'</div><div id="priorityRows" style="max-height:245px;overflow:auto">'+(entries.slice(focusPage*6,focusPage*6+6).map((x,j)=>'<div class=entry><div><b>'+esc(x.title)+'</b><small>'+esc(x.note)+'</small></div><span style="color:'+(x.labels.includes('逾期')?'#c51d30':'#945500')+'">'+esc([x.date,x.clock,...x.labels].filter(Boolean).join(' · '))+'</span><button data-ui-click="deskHandle('+(focusPage*6+j)+')">'+(x.i==null?'办理':x.labels.includes('待核销')?'去核销':'查看')+'</button>'+(x.i==null?'':'<button data-ui-click="assign('+x.i+')">跟进</button>')+'</div>').join('')||'<p class=muted>当前没有待处理记录</p>')+'</div>'+pager(focusPage,entries.length,6,'focusAt')+'</article>'
}
Object.assign(window,{protectDesk,deskTab(j){focusPage=0;queue=['全部','逾期','今日到期','待复核','待核销','跟进','异常'][j];summary('home')},deskHandle(j){
 const x=entries[j]
 if(x.i!=null){
  const issue=issues[x.i]
  // 由 source 保留付款记录 ID 和原列表位置。
  return source(x.i)
 }
 jump(0);const i=data.findIndex(t=>t.id===x.id);if(i>=0)act(i)
}})
setInterval(()=>{if(active==='home'&&info&&!home.hidden){const pos=$('priorityRows')?.scrollTop;summary('home');if(pos&&$('priorityRows'))$('priorityRows').scrollTop=pos}},60000)

let apMode='',apGroup='',apQ='',apCur='',apStatus='',apPage=0,apSheets=[]
function apExcel(sheet,i){
 const cols=i===2||sheet.name==='已排除明细'?(apMode==='ledger'?[4,5,6,8,9]:[5,6,7]):sheet.rows[0].map((_,j)=>j).slice(i===1||i===3&&apMode!=='ledger'?2:1)
 return {...sheet,rows:sheet.rows.map((row,j)=>row.map((v,k)=>j&&cols.includes(k)&&/^-?\d+(?:\.\d+)?$/.test(v)&&String(v).replace(/[^0-9]/g,'').length<=15?Number(v):v))}
}
window.linkAnalysisMonth=()=>{apGroup='';apPage=0}
window.apExport=()=>exportWorkbook('应付账款分析-'+(apMode==='ledger'?apSheets[0].name:day()),apSheets.map(apExcel))
window.apChange=(key,value)=>{
 if(key==='mode'){apMode=value;apQ=apCur=apStatus=''}
 if(key==='group'){
  apGroup=value
  const selected=batches.find(b=>b.aoa&&b.group===value&&b.kind===2)
  if(selected&&selected.end<=day().slice(0,7))reportMonth=checkMonth=selected.end
 }
 if(key==='query')apQ=value.trim()
 if(key==='currency')apCur=value
 if(key==='status')apStatus=value
 apPage=key==='page'?value:0
 apView()
}
let lastFaults
function apFaultKeys(snap,detail){
 if(lastFaults?.snap===snap.records&&lastFaults.detail===detail?.records&&lastFaults.revision===importRevision)return lastFaults.keys
 const keys=new Set()
 if(detail)for(const r of Angola.reconcile(snap.records,detail.records))if(r[4]!=='一致')keys.add(JSON.stringify(r.slice(0,3)))
 lastFaults={snap:snap.records,detail:detail?.records,revision:importRevision,keys}
 return keys
}
function apView(){
 const snapshots=batches.filter(b=>b.aoa&&b.kind===2).sort((a,b)=>b.end.localeCompare(a.end)||b.revision-a.revision)
 const snap=snapshots.find(b=>b.group===apGroup)||snapshots.find(b=>b.end===checkMonth)||snapshots[0]
 if(!apMode)apMode=snap?'ledger':'project'
 const ledger=apMode==='ledger',now=day(),{money,fmt}=Angola
 const head=ledger?['供应商','末级科目','币种','期初方向','期初原币','累计借方','累计贷方','期末方向','期末原币','期末宽扎','复核','源行']:['供应商','项目','合同','单号','币种','确认金额','已核销','未核销','确认日','账龄','到期日','付款期限','匹配']
 const excluded=[];const rows=[],totals=new Map(),vendors=new Map(),ages=new Map()
 const plus=(map,key,list)=>{
  const prev=map.get(key)||list.map(()=>0n)
  map.set(key,list.map((x,i)=>prev[i]+x))
 }
 const match=(r,c,s)=>(!apCur||apCur===c)&&(!apStatus||s.includes(apStatus))&&r.join(' ').toLowerCase().includes(apQ.toLowerCase())
 const abs=x=>x<0n?-x:x
 if(ledger&&snap){
  const detail=batches.find(b=>b.group===snap.group&&b.kind===1)
  const faults=apFaultKeys(snap,detail)
  if(detail&&!lastFaults.credits)lastFaults.credits=Angola.datedCredits(detail.records,snap.end)
  const used=new Set()
  for(const t of snap.records){
   if(!/^2202/.test(t.code))continue
   const c=t.currency,n=money(t.close),base=money(t.closeBase),dir=t.closeDir
   let mismatch=false
   try{Angola.verify(t,0)}catch{mismatch=true}
   const check=mismatch||!detail||faults.has(JSON.stringify([t.code,t.vendor,c]))||['','Base'].some(k=>money(t['open'+k])+money(t['dr'+k])-money(t['cr'+k])!==money(t['close'+k]))?'待复核':'相符'
   const row=[t.vendor,t.code,c,t.openDir,fmt(abs(money(t.open))),t.dr,t.cr,dir,fmt(abs(n)),fmt(abs(base)),check,t.line]
   if(!match(row,c,[dir,check]))continue
   rows.push(row)
   if(check!=='相符'){excluded.push(row);continue}
   if(n<0n){
    const id=JSON.stringify([t.code,t.vendor,c]),parts=lastFaults.credits?.get(id)
    const split=parts&&!used.has(id)&&parts.reduce((a,b)=>a+b,0n)===-n?parts:[0n,0n,0n,0n,0n,0n,-n]
    used.add(id)
    plus(ages,c,split)
   }
   const v=[n<0n?-n:0n,n>0n?n:0n,base<0n?-base:0n,base>0n?base:0n]
   plus(totals,c,v);plus(vendors,JSON.stringify([t.vendor,c]),v)
  }
 }else if(!ledger&&engineering){
  const db=engineering,index=k=>new Map(db[k].map(x=>[x.id,x])),projects=index('projects'),suppliers=index('suppliers'),contracts=index('contracts'),used=new Map()
  const payments=new Map((db.payments||[]).map(p=>[p.id,p]))
  for(const x of db.allocations||[])if(!x.voided&&!(payments.get(x.paymentId)?.payDate>now))used.set(x.billId,(used.get(x.billId)||0n)+BigInt(x.cents))
  const days=d=>validDate(d||'')?(Date.parse(now)-Date.parse(d))/86400000:null
  const unit=100000000n
  for(const b of db.payables){
   const c=b.currency||'未知',v=suppliers.get(b.supplierId),p=projects.get(b.projectId),k=contracts.get(b.contractId)
   const ok=v&&p&&k&&k.projectId===p.id&&k.supplierId===v.id&&(!k.currency||k.currency===c)&&['USD','EUR','AOA','CNY'].includes(c)
   const amount=/^\d+(\.\d{1,2})?$/.test(String(b.amount))?money(String(b.amount)):0n
   const paid=(used.get(b.id)||0n)*unit,left=amount-paid,age=days(b.confirmDate),late=days(b.dueDate)
   const bad=amount<=0n||left<0n
   const bucket=age==null||age<0?'账龄待核':age<=30?'0–30天':age<=60?'31–60天':age<=90?'61–90天':age<=180?'91–180天':age<=365?'181–365天':'超过一年'
   const status=age==null?'确认日待核':age<0?'未来确认':bad?'金额待核':!left?'已核销':late==null?'期限未知':late>0?'逾期':late===0?'今日到期':late>=-7?'7天内到期':'未到期'
   const tag=ok?'已匹配':'待匹配'
   const row=[v?.name||'待核',p?.name||'待核',k?.contractNo||k?.name||'待核',b.invoiceNo||b.id,c,bad?'待核':fmt(amount),fmt(paid),bad?'待核':fmt(left),b.confirmDate||'—',bucket,b.dueDate||'—',status+(status==='逾期'?' '+late+' 天':''),tag]
   if(!match(row,c,[status,tag,bucket]))continue
   rows.push(row)
   if(bad||age==null||age<0){excluded.push(row);continue}
   if(left)plus(ages,JSON.stringify([c,bucket]),[left,late>0?left:0n])
   const values=[amount,paid,left,late>0?left:0n,late!==null&&late<=0&&late>=-7?left:0n,!ok?left:0n]
   plus(totals,c,values);plus(vendors,JSON.stringify([row[0],c,b.supplierId]),values)
  }
  rows.sort((a,b)=>(a[11].startsWith('逾期')?0:1)-(b[11].startsWith('逾期')?0:1)||a[10].localeCompare(b[10]))
 }
 const titles=ledger?['期末贷方原币','借方待查原币','贷方宽扎','借方待查宽扎']:['应付确认','已核销','尚未核销','其中逾期','今天至7天内','待匹配余额']
 const sums=[['币种',...titles],...Array.from(totals,([c,a])=>[c,...a.map(fmt)])]
 const byVendor=[['供应商','币种',...titles],...Array.from(vendors,([key,a])=>[...JSON.parse(key).slice(0,2),...a.map(fmt)])]
 const label=ledger?(snap?Angola.startOf(snap)+' 至 '+snap.end+' 第'+snap.revision+'版':'无快照'):'工程 '+now
 apSheets=[{name:label,rows:sums},{name:'供应商汇总',rows:byVendor},{name:'明细',rows:[head,...rows]}]
 const aging=ledger?[['原币',...Angola.bands,'合计'],...Array.from(ages,([c,a])=>[c,...a.map(fmt),fmt(a.reduce((x,y)=>x+y,0n))])]:[['币种','账龄','未核销','其中逾期'],...Array.from(ages,([key,a])=>[...JSON.parse(key),...a.map(fmt)])]
 if(!ledger||ages.size)apSheets.push({name:'账龄分布',rows:aging})
 if(excluded.length)apSheets.push({name:"已排除明细",rows:[head,...excluded]})
 const table=([h,...list])=>'<div style="overflow:auto;max-height:420px"><table style="white-space:nowrap;width:100%"><thead><tr>'+h.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+list.map(r=>'<tr>'+r.map(x=>'<td style="padding:10px;color:'+(/^(逾期|待复核|待匹配|金额待核)/.test(x)?'#be3541':'inherit')+'">'+esc(String(x??''))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
 const select=(key,choices,current)=>'<select style="max-width:230px" data-ui-change="apChange(\''+key+'\',this.value)">'+choices.map(([v,l])=>'<option value="'+esc(v)+'" '+(v===current?'selected':'')+'>'+esc(l)+'</option>').join('')+'</select>'
 const tab=(name,m)=>button(name,"apChange('mode','"+m+"')",apMode===m?'primary':'')
 const opts=ledger?['贷','借','平','待复核']:['未来确认','确认日待核','逾期','今日到期','7天内到期','未到期','期限未知','已核销','待匹配','金额待核','账龄待核','0–30天','31–60天','61–90天','91–180天','181–365天','超过一年']
 const pages=Math.max(1,Math.ceil(rows.length/100));apPage=Math.min(apPage,pages-1)
 home.innerHTML='<div class=line><h1>应付账款分析</h1>'+button(ledger?'导入或核对双表':'查看应付与核销',ledger?"jump('ao')":"jump('payables')")+(rows.length?button('导出筛选结果 Excel','apExport()','primary'):'')+'</div><article><div class=row>'+tab('财务账面 · 2202','ledger')+tab('工程应付 · 账龄与到期','project')+'</div><p>'+(ledger?'每次只取一期余额表。贷方与借方分列，借方余额需复核。核对按科目、供应商、币种进行。':'截至 '+now+'，按确认日算账龄，按约定付款日判断逾期。仅扣除有效核销，未分配付款不抵减。待匹配余额包含在总额内，金额待核行不计入。')+'</p><div class=row>'+(ledger&&snap?select('group',snapshots.map(b=>[b.group,b.end+' · 第'+b.revision+'版']),snap.group):'')+select('currency',[['','全部币种'],...['USD','CNY','EUR','AOA'].map(c=>[c,c])],apCur)+select('status',[['','全部状态'],...opts.map(v=>[v,v])],apStatus)+'<input id="apQ" style="max-width:210px" placeholder="供应商、科目或合同" value="'+esc(apQ)+'" data-ui-keydown="if(event.key===\'Enter\')apChange(\'query\',this.value)">'+button('查询',"apChange('query',document.getElementById('apQ').value)")+button('清空筛选',"apChange('mode','"+apMode+"')")+'</div></article>'+(rows.length?'<article><h3>分币种汇总 · '+esc(label)+'</h3>'+(excluded.length?'<p style="color:#b42318">已排除 '+excluded.length+' 条待复核或未来确认记录，见明细和导出清单。</p>':'')+table(sums)+'</article>'+(ages.size?'<article><h3>'+(ledger?'账面贷方账龄 · 截至 '+esc(snap.end)+' 月末':'未核销账龄分布')+'</h3>'+(ledger?'<p>按发生月份分档，满 12 个月进入下一档。期初来源不明或借方冲减后无法确定归属的余额列为待核实，不推定核销顺序。</p>':'')+table(aging)+'</article>':'')+'<article><details><summary>供应商汇总 · '+vendors.size+' 组</summary>'+table(byVendor)+'</details></article><article><div class=line><h3>明细 · '+rows.length+' 条</h3>'+(apPage?button('上一页',"apChange('page',"+(apPage-1)+")"):'')+(apPage+1<pages?button('下一页',"apChange('page',"+(apPage+1)+")"):'')+'</div>'+table([head,...rows.slice(apPage*100,apPage*100+100)])+'</article>':'<article><h3>'+(ledger&&!snap?'请先在安哥拉双表核对中保存两张表':!ledger&&!engineering?.payables?.length?'请先在供应商应付比对中导入应付确认记录':'没有符合条件的明细，请检查筛选和数据来源')+'</h3></article>')
}

function summary(k){
 if(k==='ap')return apView()
 if(k==='risk'&&riskTab==='recon'){
  let rec=null;try{rec=desk('reconcile')}catch(e){}
  const line=rec?('规则通过 '+rec.summary.passedRules+' / '+rec.summary.totalRules+'，错误 '+rec.summary.failedCount+' 项，提示 '+rec.summary.warningCount+' 项 · '+new Date(rec.checkedAt).toLocaleString('zh-CN')+'\n'+((rec.discrepancies||[]).slice(0,30).map(x=>'['+(x.severity==='error'?'错误':'提示')+'] '+x.rule+' · '+x.entity+' '+x.recordId+' · '+(x.message||'')).join('\n'))||'七项勾稽关系全部通过。'):'尚未执行对账，点击下方「执行财务对账」。'
  home.innerHTML='<div class=line><b><h1>异常与对账中心</h1></b></div><div class=muted>业务异常跟进后仍会保留；财务对账与会计期间锁定在这里统一处理。</div>'+riskTabs()+
   '<article><div class=line><b><h3>财务对账（七项勾稽）</h3></b><button class=primary data-ui-click="reconcile16()">执行财务对账</button><button data-ui-click="health16()">完整性检查</button></div><p class=muted>只读检查，不修改数据。存在硬错误时不能锁定会计期间。</p><pre id=fusionReconcileOut style="white-space:pre-wrap;max-height:180px;overflow:auto;font-size:12px">'+esc(line)+'</pre></article><div id=periods16 class="panel section14"></div>'
  if(typeof periodPanel==='function')periodPanel()
  window.scrollTo(0,0);return
 }
 const {sum,issues:list,projects,pending}=info,tasks=data.map((x,i)=>({...x,i})),open=tasks.filter(t=>!t.done&&t.status!=='已完成').sort((x,y)=>(x.due||'9999').localeCompare(y.due||'9999'))
 const now=new Date(),day=new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,10),late=open.filter(x=>x.due&&(x.due.slice(0,10)<day||x.due===day&&x.clock&&x.clock<now.toTimeString().slice(0,5))),risk=k==='risk'
 issues=[...list,...priorities(engineering,day)]
 const visible=issues.map((v,i)=>i).filter(i=>!risk||filter==='all'||issues[i].view===filter)
 riskPage=Math.min(riskPage,Math.max(0,Math.ceil(visible.length/25)-1))
 const metric=(label,n,h,to,c)=>'<button class=metric style="--c:'+c+'" data-ui-click="jump(\''+to+'\',\'\')">'+label+'<strong>'+n+'</strong><small>'+h+'　↗</small></button>'
 const bar=(label,n,c)=>'<div class=line><b>'+label+'</b>'+n+'%</div><div class=meter><div style="background:'+c+';width:'+Math.max(0,Math.min(100,n))+'%"></div></div>'
 home.innerHTML='<div class=line><b><h1>'+(risk?'异常检查中心':'佳慧，今天先处理什么？')+'</h1></b><span>'+now.toLocaleDateString('zh-CN',{dateStyle:'full'})+'</span></div><div class=muted>'+(risk?'全部工程 · 跟进完成后仍保留未消除的业务异常。':'工作与工程全局汇总 · 数据保存在本机。')+'</div>'+(risk?riskTabs():'<div class=line>'+button('新建事项','edit()','primary')+button('导入表格',"jump(7)")+button('月度检查',"jump(9)")+button('应付分析',"jump(\'ap\')")+'</div>'+focusList(open,day,now.toTimeString().slice(0,5))+safetyPanel()+'<details id="startGuide" '+(!data.length&&!batches.length&&!projects||$('startGuide')?.open?'open':'')+'><summary>入门指南</summary>'+wizardCard()+'</details>')+'<div class=grid>'+
 metric('未完成事项',open.length,late.length+' 项已逾期','0','#2563eb')+metric('工程形象进度',sum.a+'%',projects+' 个项目档案','progress','#00998a')+metric('账面确认进度',sum.b+'%',pending+' 条进度待确认','progress','#7450db')+metric('需核查异常',issues.length,issues.filter(x=>x.view==='payables').length+' 组应付风险','risk','#e38b23')+'</div>'+
 (risk?'':'<div class=split><article><div class=line><b><h3>近期工作</h3></b><button class=link data-ui-click="jump(0)">全部事项 →</button></div>'+ (open.slice(0,4).map(t=>'<div class=entry><div>'+esc(t.title)+'<small>'+esc(t.module)+' · '+esc(t.owner)+'</small></div><span class="'+(late.includes(t)?'flag':'')+'">'+esc(t.due||'未排期')+'</span><button data-ui-click="task('+t.i+')">办理</button></div>').join('')||'暂无待办')+'</article><article><div class=line><b><h3>工程与账面</h3></b><button class=link data-ui-click="jump(\'progress\',\'\')">进度监控 →</button></div><p class=muted>各工作项最新累计 · 按计划不含税宽扎加权，含待确认</p>'+bar('形象进度',sum.a,'#089b8d')+bar('账面进度',sum.b,'#7555de')+'<hr><div class=line><button data-ui-click="jump(\'ao\')">安哥拉双表核对</button><button data-ui-click="jump(\'payables\',\'\')">供应商应付比对</button></div></article></div>')+
 '<article><div class=line><b><h3>工程、资产与付款异常</h3></b>'+(risk?'<select id="kind" data-ui-change="changeRisk(this.value);summary(\'risk\')"><option value=all>全部异常</option><option value=contracts>合同到期</option><option value=payments>发票与核销</option><option value=assets>资产异常</option><option value=progress>进度偏差</option><option value=payables>付款风险</option></select>':'<button class=link data-ui-click="jump(\'risk\')">查看全部 →</button>')+'</div><p class=muted>形象与账面相差至少 10 个百分点，或超付、长期预付。按最早付款日期提示，实际账龄需复核。</p>'+
 (visible.slice(risk?riskPage*25:0,risk?riskPage*25+25:3).map(i=>{
 const v=issues[i]
 let t=open.find(x=>x.fusionId===v.key),done=tasks.some(x=>x.done&&x.fusionId===v.key)
 return '<div class=entry><div>'+esc(v.title)+'<small>'+esc(v.project)+' · '+esc(v.note)+'</small></div><span class=flag>'+esc(v.value)+'</span><button data-ui-click="source('+i+')">查看记录</button><button data-ui-click="assign('+i+')">'+(t?'查看待办':done?'再次跟进':'转为待办')+'</button></div>'
 }).join('')||'暂无匹配异常')+(risk?pager(riskPage,visible.length,25,'riskAt'):'')+'</article>'
 if(risk)$('kind').value=filter
}

function riskTabs(){
 return '<div class="tabs" style="margin:8px 0 12px"><button class="'+(riskTab==='issues'?'on':'')+'" data-ui-click="fusionRiskTab(\'issues\')">异常检查</button><button class="'+(riskTab==='recon'?'on':'')+'" data-ui-click="fusionRiskTab(\'recon\')">财务对账与会计期间</button></div>'
}
function wizardCard(){
 let backed=false
 try{const s=desk('safety');backed=!!s&&!!s.last}catch(e){}
 const hasTasks=!!data.length,hasIssues=!!issues.length,openCount=data.filter(x=>!x.done&&x.status!=='已完成').length
 const steps=[
  {t:'导入业务数据',d:'从统一表格导入或各台账右上角导入，先下载模板再填写。',done:hasTasks||!!engineering?.projects?.length,btn:'去导入',act:"jump('import')"},
  {t:'核对异常',d:'处理合同到期、应付风险、发票与资产异常。',done:hasTasks&&!hasIssues,btn:'看异常',act:"jump('risk')"},
  {t:'办理日常工作',d:'把待办安排到今日，到期会提醒。',done:hasTasks&&!openCount,btn:'看工作',act:"jump('1')"},
  {t:'备份数据',d:'导出完整 JSON，或设置第二目录自动备份。',done:backed,btn:'去备份',act:"jump('backup')"}
 ]
 return '<article class="wizard"><div class="wizard-head"><b>4 步开始使用</b><span class="muted">'+'按顺序完成，随时可回来查看'+'</span></div>'+
  '<div class="wizard-steps">'+steps.map((x,i)=>'<div class="wizard-step'+(x.done?' done':'')+'"><span class="wstep-no">'+(x.done?'✓':(i+1))+'</span><div class="txt"><b>'+x.t+'</b><small>'+x.d+'</small></div><button data-ui-click="'+x.act+'">'+x.btn+'</button></div>').join('')+'</div>'+
  '<div class="wizard-actions"><button data-ui-click="openSelfTest()">版本与存储信息</button><button data-ui-click="exportTestTemplates()">导出工程导入模板包</button></div></article>'
}
function openSelfTest(){
 let pathInfo='',safetyInfo='',extra=''
 try{pathInfo=desk('paths')||''}catch(e){}
 try{safetyInfo=desk('safety')||''}catch(e){}
 try{const d=desk('stats');extra=d?('记录 '+Object.values(d).filter(x=>typeof x==='number').reduce((a,b)=>a+b,0)):''}catch(e){}
 let rec='尚未执行对账'
 try{const r=desk('reconcile');if(r&&r.summary)rec='规则通过 '+r.summary.passedRules+'/'+r.summary.totalRules+'，错误 '+r.summary.failedCount+' 项'}catch(e){rec='对账读取失败：'+e.message}
 const modal=document.createElement('dialog')
 modal.id='selfTestDialog'
 modal.style.cssText='max-width:620px;padding:22px;border:0;border-radius:16px'
 modal.innerHTML='<h2>版本与存储信息</h2>'+
  '<div class="kv"><span>当前版本</span><b>v'+esc(VERSION)+'</b></div>'+
  '<div class="kv"><span>当前库</span><b>'+(demo?'示例库':'个人库')+'</b></div>'+
  '<div class="kv"><span>项目档案</span><b>'+(info&&info.projects!=null?esc(info.projects):'—')+' 个</b></div>'+
  '<div class="kv"><span>财务对账</span><b>'+esc(rec)+'</b></div>'+
  '<div class="kv"><span>记录历史</span><b>业务表每行「历史」可查看差异并恢复</b></div>'+
  '<div class="kv"><span>拖入文件</span><b>导入区、双表区与资料区均支持拖入并回显文件名</b></div>'+
  '<div class="kv"><span>程序目录</span><b style="overflow-wrap:anywhere">'+esc(pathInfo.app||'—')+'</b></div>'+
  '<div class="kv"><span>数据目录</span><b style="overflow-wrap:anywhere">'+esc(pathInfo.data||'—')+'</b></div>'+
  '<div class="kv"><span>备份状态</span><b>'+(safetyInfo&&safetyInfo.last?'最近手动 '+(safetyInfo.last?new Date(safetyInfo.last).toLocaleString('zh-CN'):''):'尚未手动备份')+'</b></div>'+
  '<p class="muted">侧栏底部可整理旧快捷方式，原程序和数据库会保留。数据目录显示的就是新版本实际使用位置。</p>'+
  '<div class="row" style="margin-top:12px"><button data-ui-click="exportTestTemplates()">导出工程导入模板包</button>'+'<form method="dialog" style="display:inline"><button class="primary">关闭</button></form></div>'
 modal.addEventListener('close',()=>modal.remove())
 document.body.appendChild(modal)
 modal.showModal()
}
function exportTestTemplates(){
 if(frame&&frame.contentWindow)frame.contentWindow.postMessage({action:'exportAllTemplates'},'*')
 else alert('工程页尚未加载，请稍后重试。')
}
Object.assign(window,{backToSource,jump,source,task,assign,summary,changeRisk(v){riskPage=0;filter=v},fusionRiskTab,openSelfTest,exportTestTemplates})
window.fusionCheck=async()=>{
 if(!desk('testing'))return;const until=Date.now()+14000
 const wait=async fn=>{while(!fn()){if(Date.now()>until)throw Error('融合检查超时');await new Promise(r=>setTimeout(r,80))}}
 await wait(()=>info)
 if(!demo&&!home.innerHTML.includes('导出 JSON'))throw Error('首页备份检查失败')
 jump('audit');if(!$('auditQuery'))throw Error('操作日志加载失败')
 jump('progress')
 await wait(()=>!pending)
 frame.contentWindow.postMessage({action:'probe'},'*')
 await wait(()=>JSON.parse(desk('read','deskV1'))?.engineering?.projects[0]?.name==='融合自检')
 jump('home')
}
fusionLoad()
jump('home')
})()
