;(()=>{
const home=$('fh'),box=$('engineering'),side=$('side')
const groups={'总览':{home:'综合首页',risk:'异常检查中心'},'个人工作':{0:'工作事项总览',1:'日常工作',2:'SAP 与项目协作',3:'团队管理'},'工程管理':{dashboard:'工程总览',projects:'项目档案',documents:'工程资料',progress:'进度监控',payments:'付款管理'},'财务核算':{payables:'供应商应付比对',cip:'在建工程构成',transfer:'转固管理',assets:'固定资产',assetChanges:'资产变更记录'},'基础资料':{suppliers:'供应商',projectSuppliers:'项目供应商匹配',contracts:'合同台账'},'导入与核对':{ao:'安哥拉双表核对',7:'工作与财务导入',data:'工程数据与导入'},'工作助手':{9:'月度检查',10:'固定资料库',6:'周期工作',8:'工作月报',4:'工作复盘',5:'数据备份'}}
const names=Object.assign({},...Object.values(groups)),icons=['M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z','M12 3 2 21h20zM12 9v5m0 2v2','M4 3h16v18H4zM7 8h10M7 12h10M7 16h6','M3 20V4m0 16h18M7 16V9m5 7V4m5 12v-5','M2 6h8l3 3h9v11H2z','M4 7h16l-4-4M20 17H4l4 4']
let frame,info,active='home',pending,issues=[],filter='all',routeToken=0
let j=0
side.innerHTML='<div class="row brand"><i id=logo>'+icon(0)+'</i>佳慧个人工作台</div>'+Object.entries(groups).map(([g,v])=>'<small>'+g+'</small>'+Object.keys(v).map(k=>'<button id="n'+k+'" onclick="jump(\''+k+'\')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65"><path d="'+icons[j++%6]+'"/></svg>'+names[k]+'</button>').join('')).join('')+'<small>融合试用版 1.7.1 β1</small>'
function mark(k){
 active=String(k)
 side.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.id==='n'+active))
 $('crumb').textContent=(demo?'示例库':'融合试用库')+' / '+names[k]
 $('mode').textContent=demo?'返回个人库':'查看示例'
}
function show(k){
 const work=/^\d+$/.test(k)||k==='ao'
 $('app').hidden=!work
 home.hidden=!['home','risk'].includes(k)
 box.hidden=work||!home.hidden
 mark(k)
}
window.fusionPersonal=i=>{show(i===7&&aoOpen?'ao':i);queueMicrotask(()=>mark(active))}
function jump(k,pid){
 k=String(k)
 if(!Object.hasOwn(names,k))return
 pending=null
 if(/^\d+$/.test(k))go(+k)
 else if(k==='ao'){go(7);aoReset(true);render()}
 else if(k==='home'||k==='risk'){
  show(k)
  if(info)summary(k);else home.textContent='正在读取工程数据…'
 }else{
  show(k);pending={action:'view',view:k,pid}
  if(info)frame.contentWindow.postMessage(pending,'*')
 }
 window.scrollTo(0,0)
}
window.fusionLoad=()=>{
 info=null;pending=null
 frame=document.createElement('iframe')
 frame.title='工程财务'
 frame.setAttribute('sandbox','allow-scripts allow-modals allow-downloads')
 frame.src='engineering.html'
 box.replaceChildren(frame)
 const current=frame
 setTimeout(()=>{if(frame===current&&!info)home.textContent='工程页加载失败，请重启试用版。'},18000)
}
addEventListener('message',event=>{
 if(event.source!==frame.contentWindow||!event.data)return
 const m=event.data
 if(m.action==='start')return frame.contentWindow.postMessage({action:'init',db:engineering,demo,smoke:desk('testing')},'*')
 if(m.action==='route'){if(!box.hidden&&Object.hasOwn(names,m.view)&&(!pending||m.view===pending.view)){mark(m.view);pending=null}return}
 if(m.action==='commit'){
  if(!demo&&engineering&&(m.protect||['cip','transfers','assetChanges','suppliers','projectSuppliers','projects','payments','assets','progress','contracts','payables','documents'].some(k=>engineering[k]?.length>m.db[k]?.length))){
   try{desk('op16')}catch(err){alert('操作前备份失败，已回退。'+err.message);fusionLoad();jump('home');return}
  }
  engineering=m.db
  if(!save())return
 }else if(m.action!=='ready')return
 info=m.info
 if(!home.hidden)summary(active)
 if(m.action==='ready'&&pending)frame.contentWindow.postMessage(pending,'*')
})
function task(i){jump(0);edit(i)}
function source(i){const v=issues[i];jump(v.view,v.pid)}
function assign(i){
 const v=issues[i],n=data.findIndex(t=>t.fusionId===v.key&&!t.done)
 jump(1)
 if(n>=0)return edit(n)
 edit(null,false,{module:'台账核对',title:v.title,priority:'高',note:v.note,project:v.project,fusionId:v.key})
}
function summary(k){
 const {sum,issues:list,projects,pending}=info,tasks=data.map((x,i)=>({...x,i})),open=tasks.filter(t=>!t.done).sort((x,y)=>(x.due||'9999').localeCompare(y.due||'9999'))
 issues=list
 const now=new Date(),day=new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,10),late=open.filter(x=>x.due&&x.due.slice(0,10)<day),risk=k==='risk'
 const metric=(label,n,h,to,c)=>'<button class=metric style="--c:'+c+'" onclick="jump(\''+to+'\',\'\')">'+label+'<strong>'+n+'</strong><small>'+h+'　↗</small></button>'
 const bar=(label,n,c)=>'<div class=line><b>'+label+'</b>'+n+'%</div><div class=meter><div style="background:'+c+';width:'+Math.max(0,Math.min(100,n))+'%"></div></div>'
 home.innerHTML='<div class=line><b><h1>'+(risk?'异常检查中心':'佳慧，今天先处理什么？')+'</h1></b><span>'+now.toLocaleDateString('zh-CN',{dateStyle:'full'})+'</span></div><div class=muted>'+(risk?'全部工程 · 跟进完成后仍保留未消除的业务异常。':'工作与工程全局汇总 · 数据保存在本机。')+'</div><div class=grid>'+
 metric('未完成事项',open.length,late.length+' 项已逾期','0','#2563eb')+metric('工程形象进度',sum.a+'%',projects+' 个项目档案','progress','#00998a')+metric('账面确认进度',sum.b+'%',pending+' 条进度待确认','progress','#7450db')+metric('需核查异常',issues.length,issues.filter(x=>x.view==='payables').length+' 组应付风险','risk','#e38b23')+'</div>'+
 (risk?'':'<div class=split><article><div class=line><b><h3>近期工作</h3></b><button class=link onclick="jump(0)">全部事项 →</button></div>'+ (open.slice(0,4).map(t=>'<div class=entry><div>'+esc(t.title)+'<small>'+esc(t.module)+' · '+esc(t.owner)+'</small></div><span class="'+(late.includes(t)?'flag':'')+'">'+esc(t.due||'未排期')+'</span><button onclick="task('+t.i+')">办理</button></div>').join('')||'暂无待办')+'</article><article><div class=line><b><h3>工程与账面</h3></b><button class=link onclick="jump(\'progress\',\'\')">进度监控 →</button></div><p class=muted>各工作项最新累计 · 按计划不含税宽扎加权，含待确认</p>'+bar('形象进度',sum.a,'#089b8d')+bar('账面进度',sum.b,'#7555de')+'<hr><div class=line><button onclick="jump(\'ao\')">安哥拉双表核对</button><button onclick="jump(\'payables\',\'\')">供应商应付比对</button></div></article></div>')+
 '<article><div class=line><b><h3>工程、资产与付款异常</h3></b>'+(risk?'<select id="kind" onchange="changeRisk(this.value);summary(\'risk\')"><option value=all>全部异常</option><option value=assets>资产异常</option><option value=progress>进度偏差</option><option value=payables>付款风险</option></select>':'<button class=link onclick="jump(\'risk\')">查看全部 →</button>')+'</div><p class=muted>形象与账面相差至少 10 个百分点，或超付、长期预付。按最早付款日期提示，实际账龄需复核。</p>'+
 (issues.map((v,i)=>{
 if(risk&&filter!=='all'&&v.view!==filter||!risk&&i>=3)return ''
 let t=open.find(x=>x.fusionId===v.key),done=tasks.some(x=>x.done&&x.fusionId===v.key)
 return '<div class=entry><div>'+esc(v.title)+'<small>'+esc(v.project)+' · '+esc(v.note)+'</small></div><span class=flag>'+esc(v.value)+'</span><button onclick="source('+i+')">查看项目</button><button onclick="assign('+i+')">'+(t?'查看待办':done?'再次跟进':'转为待办')+'</button></div>'
 }).join('')||'暂无匹配异常')+'</article>'
 if(risk)$('kind').value=filter
}
Object.assign(window,{jump,source,task,assign,summary,changeRisk(v){filter=v}})
window.fusionCheck=async()=>{
 if(!desk('testing'))return;const until=Date.now()+14000
 const wait=async fn=>{while(!fn()){if(Date.now()>until)throw Error('融合检查超时');await new Promise(r=>setTimeout(r,80))}}
 await wait(()=>info)
 jump('progress')
 await wait(()=>!pending)
 frame.contentWindow.postMessage({action:'probe'},'*')
 await wait(()=>JSON.parse(desk('read','deskV1')).engineering?.projects[0]?.name==='融合自检')
 jump('home')
}
fusionLoad()
jump('home')
})()
