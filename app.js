const $=id=>document.getElementById(id),esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll("'",'&#39;').replaceAll('>','&gt;'),paths=['M3 5l9-3 9 3-9 4zM3 10l9 4 9-4M3 15l9 5 9-5','M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z','M8 5H4v16h16V5h-4M8 3h8v4H8zM8 14l3 3 5-6','M2 6v14h20V8H11L9 4H2z','M15 21v-3a6 4 0 0 0-12 0v3M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 5q6 3 0 6M17 14q5 1 4 7','M4 3v18h17M8 16v-5m5 5V6m5 10V9','M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0','M12 4v16M4 12h16','M12 3a9 9 0 1 0 .01 0M12 7v6l4 2','M12 3a9 9 0 1 0 .01 0M8 12l3 3 5-6','M12 3a9 9 0 1 0 .01 0M12 7v6m0 4v-.3','M5 5l14 14M19 5L5 19']
const icon=n=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[n]+'"/></svg>',pages=['首页总览','日常工作','项目管理','团队管理','工作复盘','数据备份','周期工作','Excel 导入','工作月报','月度检查','固定资料库'],mods=['账务审核','台账归集','台账核对','经营分析报表','SAP项目','项目会议','项目笔记','项目待办事项','会议纪要','阶段成果','考评','工作检查','知识分享','模块掌握情况'],group=m=>mods.indexOf(m)<4?1:mods.indexOf(m)<10?2:3,states=['待开始','进行中','已完成'],pri=['高','中','低'],colors=['#7255ea','#347be6','#149974','#e65763','#de891c','#74809a'],tone=i=>'--c:'+colors[i]+';--bg:'+colors[i]+'14',day=(n=0)=>{let d=new Date();d.setDate(d.getDate()+n);return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)},now=()=>new Date().toLocaleString('zh-CN',{hour12:false})
const deskVersion=(()=>{try{return desk('paths')?.version||'开发版'}catch{return '开发版'}})()
if($('versionBadge'))$('versionBadge').textContent='v'+deskVersion
let demo=desk('read','personal')!=='1',page=0,f={focus:0},data=[],draft=null
const key=()=>demo?'exampleV1':'deskV1',seed=()=>['审核本月费用报销凭证','核对应收账款明细与总账','整理 SAP 蓝图评审会议纪要','汇总各部门费用台账','编制月度经营分析报表','检查固定资产盘点表','确认 SAP 科目映射关系','分享月末结账检查清单','归档银行回单','复核上月结账凭证','完成项目阶段验收','更新团队分工表'].map((title,i)=>({id:'s'+i,title,module:mods[[0,2,8,1,3,11,7,12,1,0,9,13][i]],project:[2,6,10].includes(i)?'SAP项目':i===5?'资产盘点':'月度结账',owner:['我','林悦','陈明','我'][i%4],due:day([-1,0,0,1,2,3,4,6,-1,-2,-3,-4][i]),priority:pri[[0,0,1,1,0,2,1,2][i]??1],status:states[i>=8?2:i%2],done:i>=8?day(7-i):'',created:day(-7),history:''}))
// 人员和任务一起存储，个人与示例各有独立名单。
let members=[], showArchive=false
const grades=['未接触','了解','基本掌握','熟练','可指导他人']
function normalized(s){return s.trim().normalize('NFKC').toLowerCase()}
function getMembers(v){
 const list=Array.isArray(v?.members)?v.members:[]
 for(const task of [...data,draft]){
   const name=task?.owner?.trim()
   if(!name)continue
   const person=list.find(m=>normalized(m.name)===normalized(name))
   if(person){task.owner=person.name;continue}
   if(name!=='我')list.push({name,role:'',skills:[],archived:false})
   task.owner=name
 }
 return list
}
function available(current){
 return [...new Set(['我',...members.filter(m=>!m.archived).map(m=>m.name),current].filter(Boolean))]
}
function personTasks(i){
 page=0;f={owner:members[i].name}
 render()
}
function memberPanel(){
 const count=members.filter(p=>!p.archived).length
 const rows=members.map((m,i)=>{
   if(m.archived!==showArchive)return ''
   const tasks=data.filter(t=>t.owner===m.name)
   const done=tasks.filter(t=>t.status===states[2]).length
   const skills=m.skills.map(([mod,level])=>'<span style="'+tone([5,1,0,2,2][grades.indexOf(level)])+'">'+esc(mod)+' · '+esc(level)+'</span>').join('')
   return '<tr><td><div class="row"><i style="'+tone(i%6)+'">'+esc(Array.from(m.name)[0])+'</i><div class="person-name"><b>'+esc(m.name)+'</b><small>'+esc(m.role||'未填岗位')+'</small></div></div></td>'+
    '<td><div class="skills">'+(skills||'<small>待补充</small>')+'</div></td>'+
    '<td><button class="person-link" data-ui-click="personTasks('+i+')" title="查看该人员的所有事项">'+done+' / '+tasks.length+' 项</button></td>'+
    '<td><div class="row actions">'+(showArchive?'':'<button data-ui-click="memberEdit('+i+')">编辑</button>')+'<button data-ui-click="memberState('+i+')">'+(showArchive?'恢复':'归档')+'</button></div></td></tr>'
 }).join('')
 return '<div class="panel roster"><div class="row"><h3>团队成员 <small>（'+count+' 人）</small></h3>'+
 '<button class="flat push" data-ui-click="showArchive=!showArchive;render()">'+(showArchive?'返回在用名单':'已归档（'+(members.length-count)+'）')+'</button></div>'+
 (rows?'<div class=scroll><table><thead><tr><th>姓名 / 岗位</th><th>负责模块与掌握程度</th><th>完成 / 全部</th><th>操作</th></tr></thead><tbody>'+rows+'</tbody></table></div><small>点击事项数量，查看该成员在所有模块的工作。</small>':
 showArchive?'<p class=muted>暂无归档人员。</p>':'<div class="empty-list"><i>'+icon(4)+'</i><h3>添加第一位团队成员</h3><p>只填姓名就能保存。新建事项时，可直接在负责人列表里选人。</p><button class=primary data-ui-click="memberEdit()">'+icon(7)+'添加人员</button></div>')+'</div>'
}
function memberState(i){
 const m=members[i]
 if(!m.archived&&!confirm('归档“'+m.name+'”？历史事项和统计仍会保留，后续可在已归档名单中恢复。'))return
 if(!m.archived){
 const affected=rules.filter(r=>r.owner===m.name&&r.enabled)
 if(affected.length&&!confirm('该人员负责 '+affected.length+' 条启用的周期规则，归档时将一并暂停。继续吗？'))return
 affected.forEach(r=>r.enabled=false)
}
m.archived=!m.archived
 if(save()){showArchive=false;render()}
}
function commitMember(i,next){
 const prev=members[i]
 if(prev&&prev.name!==next.name){
  for(const project of projects)if(project.lead===prev.name)project.lead=next.name
  for(const t of [...data,...rules,draft])if(t?.owner===prev.name)t.owner=next.name
 }
 if(prev)members[i]=next
 else members.push(next)
 if(!save())return false
 if(prev&&f.owner===prev.name)f.owner=next.name
 return true
}
function memberEdit(i=-1,inline=false){
 const p=$('memberDialog'),old=members[i]
 const person=old||{name:'',role:'',skills:[],archived:false}
 const levels=new Map(person.skills)
 p.innerHTML='<div class=row><i>'+icon(4)+'</i><h3 id=memberHeading>'+(old?'编辑人员':'添加人员')+(demo?' · 示例模式':'')+'</h3><button class="flat push" aria-label="关闭" id=closeMember>'+icon(11)+'</button></div>'+
 '<form id=profile><label>姓名（必填）<input autofocus required name=personName placeholder="请输入姓名" maxlength="'+Math.max(60,person.name.length)+'" value="'+esc(person.name)+'"></label>'+
 '<label>岗位（选填）<input name=role placeholder="例如 总账会计" maxlength=80 value="'+esc(person.role)+'"></label>'+
 '<details class=full '+(levels.size?'open':'')+'><summary>负责模块与掌握程度（选填）</summary><p class=muted>可多选，未负责的模块留空。</p><div class=module-list>'+
 mods.map((title,j)=>'<label>'+title+'<select name="skill'+j+'"><option value="">未分配</option>'+opts(grades,levels.get(title))+'</select></label>').join('')+
 '</div></details><small class="full danger" role=alert id=memberError></small><div class="row full"><button class=push type=button id=discardMember>取消</button><button class=primary>'+(inline?'保存并选用':old?'保存修改':'保存人员')+'</button></div></form>'
 $('closeMember').onclick=$('discardMember').onclick=()=>p.close()
 $('profile').onsubmit=e=>{
   e.preventDefault()
   const form=new FormData(e.target),name=form.get('personName').trim(),role=form.get('role').trim()
   const duplicate=members.find((m,j)=>i!==j&&normalized(m.name)===normalized(name))
   const warn=msg=>{$('memberError').textContent=msg;e.target.elements.personName.focus()}
   if(!name||normalized(name)==='我')return warn('请填写具体姓名，“我”是个人事项的默认负责人。')
   if(duplicate)return warn(duplicate.archived?'该人员已归档，请在已归档名单中恢复。':'已有同名人员。遇到重名请在姓名后补充部门。')
   const skills=mods.map((m,j)=>[m,form.get('skill'+j)]).filter(x=>x[1])
   if(old&&name!==old.name&&!confirm('确认将“'+old.name+'”改为“'+name+'”？其已关联事项与草稿会同步更名。'))return
   if(!commitMember(i,{name,role,skills,archived:false}))return
   p.close();showArchive=false;if(page===3&&!inline&&i===-1)teamTab=-1
   if(inline){
     const control=$('editor').elements.owner
     control.innerHTML=opts(available(name),name)
     control.value=name
     control.dispatchEvent(new Event('input',{bubbles:true}))
   }
   render()
 }
 p.showModal()
}

function enrichExamples(){
 const period=day().slice(0,7)
 Object.assign(data[0],{period,voucher:'记-0081',account:'管理费用',issue:'缺少出差审批单',verdict:'待补件'})
 Object.assign(data[1],{flow:'待我复核',period,partner:'远山商贸',currency:'CNY',book:'128600.50',actual:'128500.50',diff:'-100.00',reason:'待核对银行手续费'})
 Object.assign(data[2],{meeting:day()+'T10:00',attendees:'陈明、林悦',decision:'本周完成科目映射复核。',action:'汇总待确认的科目清单'})
 Object.assign(data[3],{owner:'林悦',flow:'待反馈',nextCheck:day(),period,source:'费用明细表',company:'总部',missing:'市场部差旅明细'})
 Object.assign(data[4],{due:day(),period,metric:'管理费用率',analysis:'差旅费用环比上升，需复核出差批次。'})
 Object.assign(data[5],{owner:'陈明',flow:'待整改',nextCheck:day(),inspector:'我',issue:'两台设备需要核实保管人',action:'联系使用部门补签盘点表。'})
 Object.assign(data[6],{flow:'待我复核',status:states[1],action:'与实施顾问核对成本中心编码。'})
 Object.assign(data[7],{content:'结账前的核对顺序与常见异常'})
 Object.assign(data[2],{status:states[2],done:day()})
 Object.assign(data[9],{period,voucher:'记-0077',account:'财务费用',verdict:'通过',review:'先检查凭证附件，再集中复核金额。'})
 Object.assign(data[10],{stage:'需求调研',deliverable:'业务现状清单',verdict:'已确认'})
 for(const m of members){
  if(m.name==='林悦')Object.assign(m,{role:'往来会计',skills:[[mods[2],'熟练'],[mods[3],'基本掌握'],[mods[0],'了解']]})
  if(m.name==='陈明')Object.assign(m,{role:'项目会计',skills:[[mods[4],'熟练'],[mods[1],'基本掌握'],[mods[8],'可指导他人']]})
 }
 projects=[{name:'SAP项目',goal:'梳理财务业务流程，完成科目映射及上线验收。',lead:'陈明',target:day(28),state:'进行中',phase:'蓝图设计'}]
}

let engineering;
const viewMemory=new Map()
let batchStamp='',persisted=new WeakSet()
function rememberBatches(stamp){
 batchStamp=stamp;persisted=new WeakSet()
 for(const b of batches)if(b.kind&&b.records.length){
  for(const r of b.records)Object.freeze(r)
  Object.freeze(b.records);Object.freeze(b);persisted.add(b)
 }
}
function load(){
 viewMemory.clear();reportFailed=false;importRevision++
 aoReset()
 const packet=typeof deskAsync==='function'?desk('readState',key()):null
 const v=JSON.parse((packet?packet.body:desk('read',key()))||'null')
 batchStamp=''
 engineering=v?.engineering; if(typeof fusionLoad==="function")fusionLoad()
 docs=v?.docs??(demo?sampleDocs():[])
 deadlineTrial=0;reminder=v?.reminder||defaultReminder();checkMonth=day().slice(0,7);checkTab=0;checkPerson='';checkModule='';vaultSearch='';vaultType='';vaultStar=false
 rules=v?.rules||[];batches=v?.batches||[];reports=v?.reports||[]
 if(packet)rememberBatches(packet.stamp)
 cycleTick='';autoNotice='';reportMonth=day().slice(0,7);importState=null;importMessage='';importToken++;pageSlice=0
 data=v?.data??(demo?seed():[]);draft=v?.draft||null;members=getMembers(v);projects=v?.projects||[];if(demo&&!v){
 enrichExamples()
 rules=[{id:'demo-rule',title:'每月结账复核',owner:'我',module:mods[0],project:'月度结账',note:'',periodMode:'当月',freq:4,start:day(),end:'',lead:0,clock:'',priority:'高',enabled:true,scanned:day()}]
 }
 selectedProject='SAP项目';syncProject();showArchive=false;render()}
function write(k,v,source,evidence){try{importRevision++;const stamp=desk('write',k,v,source,evidence);if(typeof v==='object'&&stamp&&stamp!==batchStamp)rememberBatches(stamp);$('saved').textContent='✓ SQLite 已保存 '+new Date().toTimeString().slice(0,8);return true}catch(e){$('saved').textContent='写入失败';alert('本次未保存。'+e.message);return false}}
function stateJSON(candidate=engineering){
 const list=batchStamp?batches.map(b=>persisted.has(b)?{...b,records:null}:b):batches
 const body=JSON.stringify({data,draft,members,projects,rules,batches:list,reports,docs,reminder,engineering:candidate})
 return batchStamp?{body,stamp:batchStamp}:body
}
function save(source,onFailure,evidence){pruneDeadlineLog();if(write(key(),stateJSON(),source,evidence))return true;if(onFailure)onFailure();else load();return false}


function switchMode(){
 if(typeof window!=='undefined'&&window.hasEngineeringModal?.()){alert('请先保存或关闭工程窗口');return}
 if(!allowLeave()||(pendingImport()&&!confirm('切换工作库将清除未提交的导入，仍要切换？')))return
 if(!write('personal',demo?'1':'0'))return;demo=!demo;page=0;f={focus:0};load();generateCycles(true);render();checkReminder()}

const opts=(a,v)=>a.map(x=>'<option '+(x===v?'selected':'')+'>'+esc(x)+'</option>').join(''),late=r=>r.status!==states[2]&&r.due&&(r.due<day()||r.due===day()&&r.clock&&r.clock<=new Date().toTimeString().slice(0,5)),unique=k=>[...new Set([...(k==='owner'?members.filter(m=>!m.archived).map(m=>m.name):[]),...data.map(r=>r[k]).filter(Boolean)])],filter=(k,title,a)=>'<select aria-label="'+title+'" data-ui-change="f.'+k+'=this.value;render()"><option value="">'+title+'</option>'+opts(a,f[k])+'</select>'
// 各工作区只共享记录和筛选条件。页面操作有各自的默认模块。
let projects=[],selectedProject='',dailyTab=0,projectTab=-1,teamTab=-1
const projectNames=()=>[...new Set([...projects.map(x=>x.name),...data.map(t=>t.project).filter(Boolean),'SAP项目'])]
function syncProject(){
 const names=projectNames()
 if(!names.includes(selectedProject))selectedProject=names[0]
}
function go(i){
 if(!allowLeave())return
 reportFailed=false
 if(i===page){render();return}
 viewMemory.set(page,{filter:{...f},pageSlice,showArchive,dailyTab,projectTab,teamTab,selectedProject})
 const saved=viewMemory.get(i)
 if(i!==page&&page===7&&(aoBusy||importState?.working)){alert('请等待读取完成再切换');return}
 if(i!==page&&page===7&&pendingImport()&&!confirm('离开将清除尚未提交的表格，确定离开？'))return
 if(i===9&&!checkMonth)checkMonth=day().slice(0,7)
 if(i!==page){aoReset();importToken++;importState=null;importMessage='';importFail=''}
 pageSlice=0
 page=i;showArchive=false;f=i===0?{focus:0}:{}
 if(i===1)dailyTab=0
 if(i===2){syncProject();projectTab=-1}
 if(i===3)teamTab=-1
 if(i===4)f.date='done'
 if(saved){
  f={...saved.filter};pageSlice=saved.pageSlice;showArchive=saved.showArchive
  if(i===1)dailyTab=saved.dailyTab
  if(i===2){selectedProject=saved.selectedProject;syncProject();projectTab=saved.projectTab}
  if(i===3)teamTab=saved.teamTab
 }
 render()
}
function projectAt(i){pageSlice=0;page=2;selectedProject=projectNames()[i];projectTab=-1;f={};render()}
function tabAt(i){pageSlice=0;
 if(page===1)dailyTab=i
 if(page===2)projectTab=i
 if(page===3){teamTab=i;showArchive=false}
 f={};render()
}
function scope(t){
 const i=mods.indexOf(t.module)
 if(page===1)return i===dailyTab
 if(page===2){
  const member=selectedProject? t.project===selectedProject : !t.project&&group(t.module)===2
  return member&&(projectTab<0||i===projectTab)
 }
 if(page===3)return i===teamTab
 if(page===4)return t.status===states[2]
 return focusMatch(t,f.focus)
}
function rows(){
 return data.filter(t=>scope(t)&&['module','project','owner','priority','status'].every(k=>
  !f[k]||(k==='status'&&f[k]==='已逾期'?late(t):t[k]===f[k]))
  &&(!f.q||Object.values(t).join(' ').toLowerCase().includes(f.q.toLowerCase()))).filter(t=>{
   let d=t[f.date||'due']
   return (!f.start||d>=f.start)&&(!f.end||d&&d<=f.end)
  }).sort((a,b)=>(!!a.done-!!b.done)||(a.done?b.done.localeCompare(a.done):(a.due||'z').localeCompare(b.due||'z'))||(a.clock||'25').localeCompare(b.clock||'25')||pri.indexOf(a.priority)-pri.indexOf(b.priority))
}
const newNames=['新建审核','归集台账','新建核对','新增报表','记录项目进展','安排会议','写项目笔记','添加待办','写会议纪要','登记成果','新建考评','登记检查','记录分享','记录掌握情况']
const currentModule=()=>page===1?dailyTab:page===2?(projectTab<0?7:projectTab):page===3?(teamTab<0?11:teamTab):Math.max(0,mods.indexOf(f.module))
function button(label,action,style=''){return '<button type="button" class="'+style+'" data-ui-click="'+esc(action)+'">'+label+'</button>'}
const plus=(title,action,style='primary')=>button(icon(7)+title,action,style)
function tabs(items,tab){
 return '<nav class=strip>'+items.map(([i,title])=>button(title,'tabAt('+i+')',i===tab?'on':'')).join('')+'</nav>'
}
function toolsBar(){
 let showModule=page===0||page===4||page===2&&projectTab<0
 let controls=(page!==2?filter('project','全部项目',projectNames()):'')+
  (showModule?filter('module','全部模块',mods):'')+filter('owner','全部人员',unique('owner'))+
  (page!==4?filter('status','全部状态',[...states,'已逾期']):'')
 return '<nav class=filters>'+controls+(page===0?'':button('更多筛选','f.more=!f.more;render()',f.more?'on':'')+button('导出 CSV','csv()','flat'))+(page!==0&&Object.keys(f).some(k=>!['more','focus'].includes(k))?button('重置','f={focus:f.focus};render()','flat'):'')+
  (f.more?'<div class="row more">'+filter('priority','全部优先级',pri)+
  '<input placeholder="搜索标题、备注…" value="'+esc(f.q)+'" data-ui-change="f.q=this.value;render()"><select aria-label="日期类型" data-ui-change="f.date=this.value;render()">'+['due','created','done'].map((k,i)=>'<option value="'+k+'" '+(f.date===k?'selected':'')+'>'+['截止日期','创建日期','完成日期'][i]+'</option>').join('')+'</select>'+
  ['start','end'].map((k,i)=>'<label>'+['从','至'][i]+'<input type=date value="'+esc(f[k])+'" data-ui-change="f.'+k+'=this.value;render()"></label>').join('')+'</div>':'')+'</nav>'
}
const blank=msg=>'<div class=blank>'+msg+'</div>'
const badge=t=>'<span class=tag style="'+tone([3,4,5][pri.indexOf(t.priority)])+'">'+t.priority+'</span>'
const dueText=t=>'<span class="'+(late(t)?'danger':'')+'">'+esc((t.due===day()?'今天':t.due||'无截止日')+' '+(t.clock||''))+'</span>'
const stateControl=t=>'<select class=state aria-label="事项状态" style="'+tone([5,1,2][states.indexOf(t.status)])+'" data-ui-change="change('+data.indexOf(t)+',this.selectedIndex)">'+opts(states,t.status)+'</select>'
const openTask=(t,sub='')=>button('<b>'+esc(t.title)+'</b>'+(sub?'<small>'+esc(sub)+'</small>':''),'edit('+data.indexOf(t)+')','task-title')
// 主状态继续兼容旧数据；跟进环节用于主管自己的工作记录。
const stages=['常规办理','待我复核','待反馈','待整改']
const phaseOf=t=>t.done?'已完成':stages.includes(t.flow)?t.flow:stages[0]
const needsReview=t=>phaseOf(t)===stages[1]
const waiting=t=>stages.slice(2).includes(phaseOf(t))
const material=t=>[mods[4],mods[5],mods[6],mods[8]].includes(t.module)
const exception=t=>!!(!t.done&&t.module===mods[2]&&t.diff?.trim()&&cents(t.diff)!==0n)
const dueFollow=t=>!t.done&&!needsReview(t)&&(
 (waiting(t)&&(!t.nextCheck||t.nextCheck<=day()))||
 (t.owner!=='我'&&!material(t)&&late(t)) )
const myToday=t=>!t.done&&t.owner==='我'&&!waiting(t)&&!needsReview(t)&&t.due&&t.due<=day()
const queueNames=['今日要办','我来办理','待我复核','需要催办','未结差异','全部事项','逾期未办','未来 7 天','本月已完成']
function agenda(kind){pageSlice=0;page=0;f={focus:kind};render()}
function focusText(){return queueNames[f.focus??5]||'全部事项'}
function focusMatch(t,k){
 if(k===0)return myToday(t)||needsReview(t)||dueFollow(t)||exception(t)
 if(k===1)return myToday(t)
 if(k===2)return needsReview(t)
 if(k===3)return dueFollow(t)
 if(k===4)return exception(t)
 if(k===6)return late(t)
 if(k===7)return !t.done&&t.due>day()&&t.due<=day(7)
 if(k===8)return (t.done||'').slice(0,7)===day().slice(0,7)
 return true
}
function teamTasks(index){
 const name=index<0?'我':members[index].name
 page=0;f={owner:name,focus:5};render()
}
function workload(){
 const people=[{name:'我',role:'财务主管'},...members]
 const lines=people.map((m,i)=>{
   const list=data.filter(t=>t.owner===m.name&&!material(t)&&!t.done)
   if(m.archived&&!list.length)return ''
   const overdue=list.filter(late).length
   return button('<i style="'+tone([0,1,2,4][i%4])+'">'+esc(Array.from(m.name)[0])+'</i><span><b>'+esc(m.name)+'</b><small>'+esc(m.role||'团队成员')+'</small></span>'+
    '<span class=count>'+list.length+' 项<small class="'+(overdue?'danger':'')+'">'+(overdue?'逾期 '+overdue+' 项':'无逾期')+'</small></span>','teamTasks('+(i-1)+')','person-strip')
 }).join('')
 return '<div class="panel workload"><div class=row><h3>团队未结工作</h3>'+button('分工明细','page=3;tabAt(-3)','flat push')+'</div>'+lines+'<small>不计项目进展、会议、笔记和纪要</small></div>'
}
function flowTable(){
 const people=[{name:'我',role:'财务主管'},...members]
 return '<div class=panel><div class=row><h3>团队工作分配</h3>'+plus('分配工作','delegateTask()','primary push')+'</div><p class=muted>按经办人汇总，已归档人员有未结工作时仍显示。待复核和逾期可能重叠。</p><div class=scroll><table><thead><tr><th>经办人</th><th>未结工作</th><th>待我复核</th><th>待反馈 / 整改</th><th>已逾期</th><th>本月完成</th><th>操作</th></tr></thead><tbody>'+
 people.map((m,i)=>{
  const tasks=data.filter(t=>!material(t)&&t.owner===m.name)
  const open=tasks.filter(t=>!t.done)
  if(m.archived&&!open.length)return ''
  return '<tr><td>'+button(esc(m.name),'teamTasks('+(i-1)+')','person-link')+'</td><td>'+open.length+'</td><td>'+open.filter(needsReview).length+'</td><td>'+open.filter(waiting).length+'</td><td class="'+(open.some(late)?'danger':'')+'">'+open.filter(late).length+'</td><td>'+tasks.filter(t=>focusMatch(t,8)).length+'</td><td>'+(m.archived?'已归档':button('分配事项','delegateTask('+(i-1)+')','person-link'))+'</td></tr>'
 }).join('')+'</tbody></table></div>'
}
function delegateTask(i){
 const owner=i===-1?'我':members[i]?.name||members.find(p=>!p.archived)?.name||'我'
 edit(null,false,{owner,module:mods[0],flow:'待反馈',nextCheck:day(1),due:day(1)})
}
function projectMeters(){
 return projectNames().map((name,i)=>{
  const items=data.filter(t=>t.project===name&&!material(t)),n=items.length,d=items.filter(t=>t.done).length
  return button('<span>'+esc(name)+'</span><small>'+(n?d+' / '+n:'未安排任务')+'</small><progress max="'+(n||1)+'" value="'+d+'"></progress>','projectAt('+i+')','mile')
 }).join('')
}
function stateBadge(t){
 const text=phaseOf(t)
 if(text===stages[0]||t.done)return stateControl(t)
 return button(text,'act('+data.indexOf(t)+')',needsReview(t)?'inbox-tag review-tag':'inbox-tag pending-tag')
}
function taskLine(t){
 const i=data.indexOf(t)
 const status=t.done?'已完成':needsReview(t)?'待我复核':waiting(t)?phaseOf(t):t.status
 const line=[t.owner||'我',t.module,t.project].filter(Boolean).join(' · ')
 const note=exception(t)?'差异 '+t.diff+(t.currency?' '+t.currency:'')+(t.reason?'　'+t.reason:''):
 (t.followNote||t.issue||t.missing||'')
 const sub=waiting(t)&&t.nextCheck?'<small>跟进 '+esc(t.nextCheck===day()?'今天':t.nextCheck)+'</small>':''
 const action=t.done?button('查看','edit('+i+')','flat'):needsReview(t)?button('去复核','act('+i+')','primary'):waiting(t)||dueFollow(t)||exception(t)?button('记跟进','act('+i+')','quick'):button('办理','act('+i+')','quick')
 return '<div class=super-task><div class=sup-main><div class=row>'+badge(t)+openTask(t)+'</div><small>'+esc(line)+'</small>'+(note?'<div class="'+(exception(t)?'delta':'reason')+'">'+esc(note)+'</div>':'')+'</div><div class=time>'+dueText(t)+sub+'</div><span class="inbox-tag '+(t.done?'done-tag':needsReview(t)?'review-tag':waiting(t)?'pending-tag':'')+'">'+esc(status)+'</span>'+action+'</div>'
}
function dashboard(){
 const list=rows()
 const counts=[1,2,3,4].map(k=>data.filter(t=>focusMatch(t,k)).length)
 const chooser=['今天及以前到期','已收到，等我审核','跟进日到或他人逾期','实际与账面不符']
 const buttons=counts.map((n,i)=>{
  const k=i+1
  return button('<div class="row"><i style="'+tone([0,1,4,3][i])+'">'+icon([2,9,8,10][i])+'</i>'+queueNames[k]+'<b class=push>'+n+'</b></div><small>'+chooser[i]+'</small>','agenda('+(k===f.focus?0:k)+')',k===f.focus?'on':'')
 }).join('')
 const extraFilters=button(f.more?'收起筛选':'筛选','f.more=!f.more;render()','flat push')+button('导出 CSV','csv()','flat')
 const timeTabs=[0,5,6,7,8].map(k=>button(queueNames[k],'agenda('+k+')',(f.focus??5)===k?'chosen':'')).join('')
 const daily=mods.slice(0,4).map((m,i)=>button(icon([2,6,9,5][i])+m,'page=1;tabAt('+i+')','shortcut')).join('')
 const filterNotice=(f.owner||f.status||f.project||f.q||f.priority||f.module||f.start||f.end)?'<div class="row filter-notice">已筛选 '+esc([f.owner,f.project,f.status,f.module,f.priority,f.q,f.start,f.end].filter(Boolean).join(' · '))+button('清除条件','agenda('+(f.focus??5)+')','flat')+'</div>':''
 return home15()+'<div class=shortbar>'+button(icon(8)+'周期工作','go(6)')+button(icon(6)+'Excel 导入','go(7)')+button(icon(5)+'工作月报','go(8)')+(reports.some(r=>r.month===prevMonth(day()))?button('查看上月月报','reportMonth=prevMonth(day());go(8)','quick'):'')+(autoNotice?'<small>'+esc(autoNotice)+'</small>':'')+'</div><div class=manager-tiles>'+buttons+'</div><div class="split super-split"><div class="panel inbox"><div class=row><h3>'+focusText()+' <small>共 '+list.length+' 项</small></h3>'+extraFilters+'</div><nav class=range>'+timeTabs+'</nav>'+filterNotice+
 (f.more?toolsBar():'')+'<div class=colheads><span>工作内容 / 经办人</span><span>截止日期</span><span>当前状态</span><span>处理</span></div>'+
 (slice14(list).map(taskLine).join('')+pages14(list)||'<div class=empty-list><i>'+icon(9)+'</i><h3>当前没有待显示的事项</h3><p>可查看全部事项，或新建工作。</p>'+button('查看全部','agenda(5)','quick')+'</div>')+
 '<p class="muted legend">同一事项可出现在多类提醒中，今日要办按事项去重。点击标题编辑。</p></div><div class=right-rail>'+workload()+'<div class="panel sidebox"><h3>快速办理</h3><div class=quick-grid>'+daily+'</div><hr><h3>项目任务进度</h3>'+projectMeters()+'</div></div></div>'
}
const flowActions={
 start:'开始办理',wait:'等待反馈',submit:'收到资料，待复核',pass:'复核通过',back:'退回整改',note:'记录跟进',finish:'确认完成'
}
function actionSet(t){
 if(needsReview(t))return ['pass','back']
 if(waiting(t))return ['submit','note','start']
 return [t.status===states[0]?'start':'finish','wait','submit','note']
}
function applyFlow(t,op,note,next){
 if(!t||t.done||!actionSet(t).includes(op))return '此事项状态已改变，请重新打开。'
 note=(note||'').trim()
 if(['back','note','wait'].includes(op)&&!note)return '请写清要补充的内容或本次跟进结果。'
 if(['back','wait'].includes(op)&&!next)return '请选择下次跟进日期。'
 if(['pass','finish'].includes(op)&&exception(t)&&!note)return '还有账务差异，请记录处理依据或退回整改。'
 const target={start:0,wait:2,submit:1,pass:0,back:3,finish:0}
 if(op!=='note')t.flow=stages[target[op]]
 else if(!waiting(t)&&next)t.flow=stages[2]
 t.nextCheck=waiting(t)?next||'':''
 t.followNote=note
 const action=flowActions[op]
 const entry=now()+'　'+action+'（经办人 '+(t.owner||'我')+'）'+(note?' · '+note:'')+(t.nextCheck?' · 下次跟进 '+t.nextCheck:'')
 t.history=(t.history||'')+entry+'\n'
 if(op==='pass'||op==='back')t.reviewResult=action
 update(t,op==='pass'||op==='finish'?states[2]:states[1])
 return ''
}
function act(i){
 const t=data[i]
 if(!t||t.done)return
 if(draft?.id===t.id){alert('此事项有未保存的修改，请先确认并保存草稿。');edit(null,true);return}
 const p=$('memberDialog'),choices=actionSet(t)
 const defaultOp=needsReview(t)?'pass':waiting(t)||dueFollow(t)||exception(t)?'note':choices[0]
 const details=[['账面金额',t.book],['实际金额',t.actual],['差异金额',t.diff],['差异原因',t.reason],['审核问题',t.issue],['资料缺口',t.missing],['备注',t.note],['上次跟进',t.followNote]]
 p.innerHTML='<div class=row><h3 id=memberHeading>'+(needsReview(t)?'复核事项':'办理与跟进')+'</h3>'+button(icon(11),'document.getElementById("memberDialog").close()','flat push')+'</div>'+
  '<div class=brief><b>'+esc(t.title)+'</b><p>经办人 '+esc(t.owner)+'　·　'+esc(t.module)+'　·　'+dueText(t)+'</p>'+
  details.filter(x=>x[1]).map(([name,value])=>'<div><small>'+name+'</small>　'+esc(value)+'</div>').join('')+'</div>'+
  '<form id=actionForm><label class=full>本次操作<select name=op>'+choices.map(op=>'<option value="'+op+'" '+(op===defaultOp?'selected':'')+'>'+flowActions[op]+'</option>').join('')+'</select></label>'+
  '<label class=full>处理意见<textarea name=opinion placeholder="记录复核依据、需补材料或沟通结果"></textarea></label>'+
  '<label class=full id=nextBox>下次跟进日期<input name=followDate type=date value="'+esc(t.nextCheck&&t.nextCheck>day()?t.nextCheck:day(1))+'"></label>'+
  '<small class=full>仅记录在本机，不会向经办人发送消息。可点击事项标题查看全部处理记录。</small>'+
  '<span class="danger full" id=flowError role=alert></span><button class="primary full">确认并记录</button></form>'
 const form=$('actionForm')
 const show=()=>{$('nextBox').hidden=!['wait','back','note'].includes(form.elements.op.value)}
 form.elements.op.onchange=show;show()
 form.onsubmit=e=>{
  e.preventDefault()
  const a=new FormData(form)
  const proposed={...t}
  const warning=applyFlow(proposed,a.get('op'),a.get('opinion'),a.get('followDate'))
  if(warning){$('flowError').textContent=warning;return}
  const index=data.findIndex(r=>r.id===t.id)
  if(index<0||data[index]!==t)return alert('事项已变化，请复核后再办理')
  data[index]=proposed
  if(save(undefined,()=>{data[index]=t})){p.close();render()}
  else $('flowError').textContent='未保存，输入已保留，请重试'
 }
 p.showModal()
}

const detailFields=[
 [['period','会计期间'],['voucher','凭证字号'],['account','科目名称'],['issue','审核问题'],['verdict','审核结论']],
 [['period','所属期间'],['source','数据来源'],['company','核算主体'],['missing','缺失资料']],
 [['period','所属期间'],['partner','核对对象'],['currency','币种 USD / CNY / EUR / AOA'],['book','账面金额'],['actual','实际金额'],['diff','差异金额'],['reason','差异原因']],
 [['period','报表期间'],['metric','关键指标'],['analysis','分析结论'],['advice','改进建议']],
 [['stage','当前阶段'],['risk','风险与问题']],
 [['meeting','会议时间'],['attendees','参会人员'],['agendaText','会议议题']],
 [['topic','笔记分类'],['content','笔记内容']],
 [['action','执行要求'],['result','完成结果']],
 [['meeting','会议时间'],['attendees','参会人员'],['decision','会议决议'],['action','后续行动']],
 [['stage','阶段名称'],['deliverable','交付成果'],['verdict','验收结论']],
 [['period','考评周期'],['dimension','考评维度'],['verdict','考评结果'],['advice','提升建议']],
 [['inspector','检查人'],['issue','问题描述'],['action','整改要求'],['verdict','复查结论']],
 [['meeting','分享时间'],['attendees','参与人员'],['content','分享要点']],
 [['topic','负责模块'],['skill','掌握程度'],['advice','下一步计划']]
]
const allDetails=Object.fromEntries(detailFields.flat())
function cents(input){
 const m=/^([+-]?)(\d+)(?:\.(\d{0,2}))?$/.exec(String(input??'').trim())
 if(!m)return null
 return BigInt(m[2]+(m[3]||'').padEnd(2,'0'))*(m[1]==='-'?-1n:1n)
}
function difference(book,actual){
 const a=cents(book),b=cents(actual)
 if(a==null||b==null)return ''
 const d=b-a,amount=d<0n?-d:d
 return (d<0n?'-':'')+String(amount/100n)+'.'+String(amount%100n).padStart(2,'0')
}
function dailyView(){
 const cols=detailFields[dailyTab].filter(([key])=>!['reason','advice','issue'].includes(key)),items=rows()
 const cells=slice14(items).map(t=>'<tr><td>'+openTask(t,t.project)+'</td>'+cols.map(([key])=>'<td class="wrap '+(key==='diff'&&t.diff&&Number(t.diff)!==0?'danger':'')+'">'+esc(t[key]||'—')+'</td>').join('')+'<td>'+esc(t.owner)+'</td><td>'+dueText(t)+'</td><td>'+stateBadge(t)+'</td></tr>').join('')
 const sub=['按会计期间和凭证字号记录审核问题与结论。','登记数据来源及缺失资料，跟进收集情况。','输入账面金额与实际金额后，自动计算差异（实际减账面）。','记录关键指标、分析结论与改进建议。']
 return '<div class=ledger-switch>'+mods.slice(0,4).map((m,i)=>button('<span>'+m+'</span><small>'+data.filter(t=>t.module===m&&!t.done).length+' 项未完成</small>','tabAt('+i+')',dailyTab===i?'on':'')).join('')+'</div>'+
 '<div class="panel ledger"><h3>'+mods[dailyTab]+'明细</h3><p class=muted>'+sub[dailyTab]+'</p>'+toolsBar()+'<div class=scroll><table><thead><tr><th>'+['审核事项','台账名称','核对事项','报表名称'][dailyTab]+'</th>'+cols.map(x=>'<th>'+x[1]+'</th>').join('')+'<th>负责人</th><th>截止日期</th><th>状态</th></tr></thead><tbody>'+cells+'</tbody></table></div>'+(items.length?pages14(items):blank('暂无记录 '+plus(newNames[dailyTab],'edit()','quick')))+'</div>'
}
function projectInfo(editing=false){
 const p=$('memberDialog')
 const item=editing?projects.find(r=>r.name===selectedProject)||{name:selectedProject}:{}
 p.innerHTML='<div class=row><h3 id=memberHeading>'+(editing?'项目设置':'新建项目')+'</h3>'+button(icon(11),'document.getElementById("memberDialog").close()','flat push')+'</div>'+
 '<form id=projectForm><label class=full>项目名称<input required autofocus maxlength=100 '+(editing&&selectedProject==='SAP项目'?'readonly':'')+' name=name value="'+esc(item.name)+'"></label>'+
 '<label>项目负责人<select name=lead>'+opts(available(item.lead),item.lead||'我')+'</select></label><label>计划完成日期<input type=date name=target value="'+esc(item.target)+'"></label>'+
 '<label>当前阶段<input name=phase placeholder="如 蓝图设计" value="'+esc(item.phase)+'"></label><label>项目状态<select name=state>'+opts(['进行中','筹备中','已暂停','已结项'],item.state)+'</select></label>'+
 '<label class=full>项目目标<textarea name=goal>'+esc(item.goal)+'</textarea></label><small class="full danger" id=projectWarning></small><button class="primary full">保存项目</button></form>'
 $('projectForm').onsubmit=e=>{
  e.preventDefault()
  const next=Object.fromEntries(new FormData(e.target))
  next.name=next.name.trim()
  const old=editing?selectedProject:''
  const conflict=projectNames().some(n=>n!==old&&normalized(n)===normalized(next.name))
  if(!next.name||conflict){$('projectWarning').textContent=conflict?'项目名称已存在，请从左侧选择。':'请填写项目名称。';return}
  if(commitProject(old,next)){p.close();render()}
 }
 p.showModal()
}
function commitProject(old,next){
 if(old&&old!==next.name){
  if(!confirm('关联事项和草稿的项目名称也会同步更新，继续吗？'))return false
  for(const t of [...data,...rules,draft])if(t?.project===old)t.project=next.name
 }
 projects=[next,...projects.filter(x=>x.name!==old)]
 if(!save())return false
 selectedProject=next.name;projectTab=-1;f={}
 return true
}
function projectCard(t){
 const i=data.indexOf(t)
 const info=(detailFields[mods.indexOf(t.module)]||[]).filter(([k])=>t[k]).map(([k,v])=>'<p><small>'+v+'</small> '+esc(t[k])+'</p>').join('')
 return '<div class=pcard><div class=row><small>'+esc(t.module)+'</small><span class=push>'+badge(t)+'</span></div>'+openTask(t)+info+(t.note?'<p>'+esc(t.note)+'</p>':'')+
 '<div class="row meta"><small>'+esc(t.owner)+'</small>'+dueText(t)+stateBadge(t)+'</div>'+
 (t.module===mods[8]?button('从纪要创建待办','fromMeeting('+i+')','quick'):'')+'</div>'
}
function fromMeeting(i){
 const t=data[i]
 edit(null,false,{module:mods[7],project:t.project,title:t.action||('跟进 '+t.title),note:'来源纪要 · '+t.title+'\n'+(t.decision||t.note||''),owner:t.owner||'我'})
}
function projectsView(){
 let names=projectNames()
 if(!names.includes(selectedProject)&&selectedProject!=='')syncProject()
 const orphan=data.filter(t=>!t.project&&group(t.module)===2)
 if(!selectedProject&&!orphan.length)syncProject()
 const project=projects.find(p=>p.name===selectedProject)
 const linked=(selectedProject?data.filter(t=>t.project===selectedProject):orphan).filter(t=>!material(t))
 const done=linked.filter(t=>t.done).length
 const rail=names.map((name,i)=>button('<b>'+esc(name)+'</b><small>'+data.filter(t=>t.project===name&&!t.done&&!material(t)).length+' 项待办</small>','projectAt('+i+')',selectedProject===name?'on':'')).join('')+
 (orphan.length?button('未归入项目（'+orphan.length+'）',"page=2;selectedProject='';tabAt(-1)",!selectedProject?'on':''):'')
 const info='<div class="panel project-summary"><div class=row><h2>'+esc(selectedProject||'未归入项目')+'</h2>'+(selectedProject?button('项目设置','projectInfo(true)','push'):'')+'</div>'+
 '<p>'+esc(project?.goal||(selectedProject?'可在项目设置中填写项目目标、负责人和阶段。':'编辑事项的项目名称即可归入对应项目。'))+'</p>'+
 (project?'<div class="row meta"><b>'+esc(project.state)+'</b><span>'+esc(project.phase||'阶段待定')+'</span><span>负责人 '+esc(project.lead)+'</span><span>计划完成 '+esc(project.target||'未设置')+'</span></div>':'')+
 '<div class="row progress-row"><progress max="'+(linked.length||1)+'" value="'+done+'"></progress><small>任务完成 '+done+' / '+linked.length+'</small></div><small style="color:#e0defe">进度不计会议、笔记、纪要和项目进展记录</small></div>'
 const sections=[[-1,'总览'],[4,'项目进展'],[5,'会议'],[6,'笔记'],[7,'待办'],[8,'纪要'],[9,'成果']]
 const completeItems=rows(),items=slice14(completeItems)
 let body
 if(projectTab===-1){
  body='<div class=board>'+states.map((s,j)=>{
   const list=items.filter(t=>t.status===s)
   return '<div class=lane><div class=row><span class=dot style="background:'+colors[[5,1,2][j]]+'"></span><b>'+s+'</b><small class=push>'+completeItems.filter(t=>t.status===s).length+'</small></div>'+list.map(projectCard).join('')+'</div>'
  }).join('')+'</div>'
 }else body='<div class=records>'+items.map(projectCard).join('')+'</div>'+(items.length?'':blank('还没有相关记录 '+plus(newNames[projectTab],'edit()','quick')))
 return '<div class=projects><div class="panel project-nav"><h3>项目列表</h3>'+rail+'</div><div class=project-main>'+info+tabs(sections,projectTab)+toolsBar()+body+pages14(completeItems)+'</div></div>'
}
function skillsView(){
 const people=members.map((m,i)=>({m,i})).filter(x=>!x.m.archived)
 if(!people.length)return blank('添加人员后即可标记负责模块和掌握程度。')
 return '<div class=panel><h3>模块掌握情况</h3><p class=muted>横向滚动查看各模块，点击姓名更新掌握程度。横线表示未分配。</p><div class=scroll><table class=matrix><thead><tr><th>团队成员</th>'+mods.map(m=>'<th>'+m+'</th>').join('')+'</tr></thead><tbody>'+
 people.map(({m,i})=>'<tr><td>'+button(esc(m.name),'memberEdit('+i+')','person-link')+'</td>'+mods.map(title=>{
  let lv=new Map(m.skills).get(title)
  return '<td>'+(lv?'<span class=tag style="'+tone([5,1,0,2,2][grades.indexOf(lv)])+'">'+esc(lv)+'</span>':'—')+'</td>'
 }).join('')+'</tr>').join('')+'</tbody></table></div></div>'
}
function teamView(){
 const nav=tabs([[-1,'成员名单'],[-3,'工作分配'],[-2,'能力矩阵'],[10,'考评'],[11,'工作检查'],[12,'知识分享'],[13,'掌握情况记录']],teamTab)
 if(teamTab===-3)return nav+flowTable()
 if(teamTab===-2)return nav+skillsView()
 if(teamTab===-1)return nav+memberPanel()
 const list=rows()
 return nav+'<div class=panel><div class=row><h3>'+mods[teamTab]+'记录</h3>'+plus(newNames[teamTab],'edit()','primary push')+'</div>'+toolsBar()+
 (list.length?'<div class=records>'+slice14(list).map(projectCard).join('')+'</div>'+pages14(list):blank('尚无相关记录，点击右上方按钮录入。'))+'</div>'
}
function reviewView(){
 const list=rows(),shown=slice14(list),days=[...new Set(shown.map(t=>t.done))]
 return '<div class="panel reviews"><div class=row><h3>完成日志</h3><small>'+list.length+' 项完成 · '+list.filter(t=>!t.review?.trim()).length+' 项待复盘</small></div>'+toolsBar()+
 (days.map(d=>'<div class=day-label>'+esc(d||'日期未记录')+'</div>'+shown.filter(t=>t.done===d).map(t=>'<div class=entry>'+openTask(t,[t.owner,t.project,t.module].filter(Boolean).join(' · '))+'<p>'+esc(t.review||'还没有填写复盘')+'</p>'+button(t.review?'编辑复盘':'写复盘','edit('+data.indexOf(t)+')','quick')+'</div>').join('')).join('')||blank('事项完成后会出现在这里。'))+pages14(list)+'</div>'
}
function slice14(list){
 pageSlice=Math.min(pageSlice,Math.max(0,Math.ceil(list.length/25)-1))
 return list.slice(pageSlice*25,pageSlice*25+25)
}
function pages14(list){return pager14(pageSlice,list.length,'pageSlice')}
function appTabs(page){
 const key=typeof fusionActiveKey==='function'?fusionActiveKey():''
 const sets={
  1:[['日常工作','go',1],['工作事项总览','go',0],['SAP 与项目','go',2],['团队管理','go',3],['周期工作','go',6],['工作复盘','go',4]],
  7:[['工作与财务表格','go',7],['工程数据中心','jump','center'],['安哥拉双表','jump','ao']],
  9:[['月度检查','go',9],['工作月报','go',8]],
  5:[['备份与恢复','go',5],['操作日志','jump','audit']]
 }
 const set=sets[page]
 if(!set)return ''
 return '<nav class=tabs>'+set.map(([l,kind,v])=>{
  const on=kind==='go'?page===v&&(v!==7||key!=='center'&&key!=='ao'):key===v
  return '<button class="'+(on?'on':'')+'" data-ui-click="'+(kind==='go'?'go('+v+')':"jump('"+v+"')")+'">'+l+'</button>'
 }).join('')+'</nav>'
}
function render(){
 if(typeof fusionPersonal==="function")fusionPersonal(page);
 if(typeof fusionPersonal!=='function')$('side').innerHTML='<div class="row brand"><i id=logo>'+icon(0)+'</i><strong>佳慧个人工作台</strong></div>'+[0,1,2,3,9,10,6,7,8,4,5].map(i=>(i===0?'<small>工作空间</small>':i===9?'<small>常用工具</small>':i===4?'<small>记录与设置</small>':'')+'<button class="'+(page===i?'on':'')+'" data-ui-click="go('+i+')">'+icon([1,2,3,4,5,6,8,6,5,2,3][i])+pages[i]+'</button>').join('')+'<small class=version>融合版 v'+esc(deskVersion) +'</small>'
 $('crumb').textContent='独立试用库　 /　 '+pages[page];$('mode').textContent=demo?'示例模式 · 开始使用':'查看示例'
 const shortcut=page===10?plus('添加资料','docEditor()'):page===9?button('预览月度提醒','showReminder(true)')+plus('新建事项','edit()'):page===6?plus('新建规则','openRule()'):page===4?button('生成工作月报','go(8)','primary'):page===1?button('Excel 导入','go(7)','quick'):page===3?plus('添加人员','memberEdit()'):page===2?plus('新建项目','projectInfo()'):page===0?button('添加人员','memberEdit()','quick')+button('分配工作','delegateTask()','quick'):''
 const create=page>=4||page===3?'':plus(page===0?'新建事项':newNames[currentModule()],'edit()',page===0||page===1?'primary':'')
 const hints=[new Date().toLocaleDateString('zh-CN',{dateStyle:'full'}),'按业务类型录入和核对财务明细','选择项目，跟进任务和阶段成果','维护分工，记录考评与检查结果','按完成日期回顾工作和下一步计划','管理本机快照与导出文件','设置重复规则，自动安排例行工作','将工作事项、凭证明细和科目余额分别归集','选择月份，生成可编辑的主管工作总结','按截止月份检查工作，跟进未完成事项','集中查阅制度、模板、操作手册和常用链接']
 $('app').innerHTML='<div class="row heading"><div><h1>'+(page===0?'佳慧个人工作台':pages[page])+'</h1><small>'+hints[page]+(demo?'　·　示例数据':'')+'</small></div><div class="row push">'+(draft?button('继续草稿','edit(null,true)'):'')+shortcut+create+'</div></div>'
 if(typeof fusionActiveKey!=='function'&&typeof appTabs==='function')$('app').innerHTML+=appTabs(page)
 if(page===5)return backup()
 if(page>=6){$('app').innerHTML+=[cyclesView,importView,monthlyView,checkView,vaultView][page-6]();return}
 $('app').innerHTML+=[dashboard,dailyView,projectsView,teamView,reviewView][page]()
}
function moduleFields(r){
 const i=mods.indexOf(r.module),spec=detailFields[i]||[]
 const labels={10:'被考评人',11:'被检查人',12:'分享人',13:'成员'}
 const controls=spec.map(([key,label])=>{
  const long=['analysis','action','content','advice','decision','reason','issue'].includes(key)
  let input
  if(long)input='<textarea name="'+key+'">'+esc(r[key])+'</textarea>'
  else if(key==='currency')input='<select name=currency>'+opts(['','AOA','CNY','USD','EUR'],r.currency||'')+'</select>'
  else if(key==='skill'&&i===13)input='<select name=skill>'+opts([...new Set(['',...grades,r.skill||''])],r.skill)+'</select>'
  else{
   const type=key==='meeting'?'datetime-local':'text'
   const money=['book','actual'].includes(key)
   const hint=money?'inputmode=decimal maxlength=24 placeholder="0.00"':key==='period'?'placeholder="例如 2026-12"':key==='diff'&&i===2?'placeholder="实际减账面"':''
   input='<input type="'+type+'" name="'+key+'" '+hint+' value="'+esc(r[key])+'">'
  }
  return '<label class="'+(long?'full':'')+'">'+label+input+'</label>'
 }).join('')
 const third=Object.entries(extra).filter(([key])=>!spec.some(pair=>pair[0]===key)).map(([k,v])=>'<label>'+v+'<input name="'+k+'" value="'+esc(r[k])+'"></label>').join('')
 return '<div class="formset full"><h3 class=full>'+esc(i===4?'项目进展':r.module)+(labels[i]?' · 负责人请选择'+labels[i]:'')+'</h3>'+controls+'</div>'+
 '<details class=full><summary>其他台账字段</summary><div class=formset>'+third+'</div></details>'
}
function switchFields(form,r){
 const current={...r,...Object.fromEntries(new FormData(form))}
 Object.assign(r,current)
 $('dynamic').innerHTML=moduleFields(current)
}
function recalc(form){
 const el=form.elements
 if(!el?.book||!el.actual||!el.diff)return
 const values=[el.book,el.actual].map(control=>{
  try{const value=control.value.trim()?excelAmount(control.value):'';control.setCustomValidity('');return value}
  catch(e){control.setCustomValidity(e.message);return ''}
 })
 const diff=difference(...values)
 el.diff.readOnly=diff!==''
 if(diff!==''||el.diff.dataset.calculated==='1')el.diff.value=diff
 el.diff.dataset.calculated=diff!==''?'1':'0'
}
function selectSaved(x){
 const i=mods.indexOf(x.module),g=group(x.module)
 f={}
 if((page===4&&!x.done)||page>=6)page=g
 if(page===1||page===3||page===2&&g!==2&&(!x.project||x.project!==selectedProject))page=g
 if(page===1)dailyTab=i
 if(page===2){selectedProject=x.project||'';projectTab=g===2?i:-1}
 if(page===3)teamTab=i
}
const fields={title:'事项名称',module:'工作模块',project:'项目',owner:'负责人',priority:'优先级',status:'状态',due:'截止日期',clock:'截止时刻',flow:'工作环节',nextCheck:'下次跟进日期',link:'附件或资料链接',note:'备注 / 笔记 / 会议纪要',review:'复盘 · 成果、问题及下一步'},extra={period:'会计期间',company:'核算主体',voucher:'凭证字号',line:'分录行号',code:'科目编码',account:'科目名称',dept:'部门 / 成本中心',partner:'往来单位',currency:'币种',opening:'期初余额',debit:'借方发生额',credit:'贷方发生额',closing:'期末余额',diff:'核对差异',source:'来源文件 / 工作表',skill:'负责模块与掌握程度'}
function change(j,s){let r=data[j];if(s===2&&(exception(r)||needsReview(r)||waiting(r))){render();act(j);return}update(r,states[s]);if(draft?.id===r.id)Object.assign(draft,{status:r.status,done:r.done,history:r.history});save();render()}
function update(r,s){if(s===states[2]){r.flow=stages[0];r.nextCheck=''}if(r.status!==s){r.history=(r.history||'')+now()+'　'+s+'\n';r.done=s===states[2]?day():'';r.status=s}}
function edit(j,resume=false,preset={}){
if(!resume&&draft?.id&&draft.id===data[j]?.id)resume=true
if(!resume&&draft){if(!confirm('放弃现有草稿，打开新编辑？'))return;draft=null;if(!save())return}
let old=data[j],r=resume?{...draft}:old?{...old}:{module:mods[currentModule()],owner:available().includes(f.owner)?f.owner:'我',priority:'中',status:states[0],project:page===2?selectedProject:f.project||'',due:day(),...preset}
function inputs(obj){return Object.entries(obj).map(([k,v])=>{
 if(k==='owner')return '<div class="owner-control"><label>负责人<select name=owner aria-label="负责人" required>'+opts(available(r.owner),r.owner||'我')+'</select></label><button type=button class=quick data-ui-click="memberEdit(-1,true)">＋ 添加人员</button></div>'
 let a={module:mods,priority:pri,status:states,flow:stages}[k],wide=['title','note','review','link'].includes(k);return '<label class="'+(wide?'full':'')+'">'+v+(a?'<select name="'+k+'">'+opts(a,r[k])+'</select>':['note','review'].includes(k)?'<textarea name="'+k+'">'+esc(r[k])+'</textarea>':'<input name="'+k+'" type="'+({due:'date',clock:'time',nextCheck:'date',link:'url'}[k]||'text')+'" '+(k==='title'?'required pattern=".*\\S.*"':k==='link'?'pattern="https?://.+" placeholder="https://"':'')+' list="list'+k+'" value="'+esc(r[k])+'">'+(k==='project'?'<datalist id=list'+k+'>'+opts(projectNames())+'</datalist>':''))+'</label>'}).join('')}
let p=$('pop');p.innerHTML='<div class=row><h3>'+(r.id?'事项详情':preset.flow==='待反馈'?'分配工作':newNames[mods.indexOf(r.module)]||'新建事项')+(demo?' · 示例模式':'')+'</h3><button class="push flat" data-ui-click="pop.close()">'+icon(11)+'</button></div><form id=editor>'+inputs(Object.fromEntries(Object.entries(fields).slice(0,10)))+'<small class=full>'+(demo?'示例模式不自动提醒。':reminder.timed===false?'单项提醒已关闭，可到「月度检查 → 提醒设置」开启。':'同时填写截止日期和时刻，保存后将在本机到点提醒。')+'待反馈和待整改可设置跟进日期。</small><div id=dynamic class=full>'+moduleFields(r)+'</div>'+inputs({link:fields.link,note:fields.note,review:fields.review})+(/^https?:\/\//.test(r.link)?'<a target=_blank rel=noreferrer href="'+esc(r.link)+'">打开资料</a>':'')+'<div class=full style="white-space:pre-wrap;font-size:14px">'+esc(r.history|| (r.done?'完成于 '+r.done:''))+'</div><div class="row full">'+(r.id?'<button type=button class=danger id=del>删除</button>':'')+'<button type=button class=push id=cancel>放弃草稿</button><button class=primary>保存事项</button></div></form>'
let form=$('editor'),read=()=>({...r,...Object.fromEntries(new FormData(form))})
recalc(form)
form.oninput=e=>{
 if(e?.target?.name==='module')switchFields(form,r)
 recalc(form);draft=read()
 if(!demo&&typeof window!=='undefined'&&typeof window.desk==='function'){
  try{desk('draft16',key(),draft);$('saved').textContent='✓ 草稿已保存'}catch(err){$('saved').textContent='草稿未保存';alert(err.message)}
 }else save()
}
$('cancel').onclick=()=>{const pending=draft;draft=null;if(save(undefined,()=>{draft=pending}))p.close()}
if(r.id)$('del').onclick=()=>{if(confirm('确认删除此事项？系统会先创建备份。')){if(!demo){try{desk(typeof window==='undefined'?'manual':'op16')}catch(e){alert('备份失败，已取消删除：'+e.message);return}}const original=data,pending=draft;data=data.filter(x=>x.id!==r.id);draft=null;if(save(undefined,()=>{data=original;draft=pending}))p.close()}}
form.onsubmit=e=>{e.preventDefault();recalc(form);let x=read();
 try{for(const k of moneyKeys)if(x[k])x[k]=excelAmount(x[k]);if(x.currency)x.currency=DataInput.currency(x.currency)}catch(err){alert(err.message);return}
 x.project=(x.project||'').trim();let idx=data.findIndex(y=>y.id===x.id),s=x.status;
 if(s===states[2]&&!data[idx]?.done&&(needsReview(data[idx]||x)||waiting(data[idx]||x)||exception(data[idx]||x)||needsReview(x)||waiting(x)||exception(x))){
  alert('有待复核、跟进或未结差异。请先保存为进行中，再从首页的「全部事项」办理并记录结果。');return
 }
 x.status=data[idx]?.status||'';x.history=data[idx]?.history||'';x.done=data[idx]?.done||'';
 if(x.flow&&x.flow!==stages[0]&&s!==states[2]){
   if(s===states[0])s=states[1]
   if(x.flow!==data[idx]?.flow)x.history+=now()+'　'+x.flow+'（经办人 '+x.owner+'）\n'
 }
 if(x.flow!==stages[2]&&x.flow!==stages[3])x.nextCheck=''
 const original=data,pending=read();data=data.slice()
 update(x,s);if(idx<0){x.id=crypto.randomUUID();x.created=day();data.unshift(x)}else data[idx]=x;draft=null
 if(save(undefined,()=>{data=original;draft=pending})){selectSaved(x);p.close()}
 else $('saved').textContent='未写入，输入已保留，请重试后再关闭'}
p.onclose=render;p.showModal()
}
function download(v,ext){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([v]));a.download='佳慧个人工作台'+(demo?'示例':'')+day()+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}
function csv(){let cols={...fields,...extra,...allDetails,followNote:'最近跟进',reviewResult:'最近复核结果',created:'创建日期',done:'完成日期',history:'状态历史'},line=a=>a.map(v=>'"'+String(v??'').replace(/^(?=\s*[=+@-])/,"'").replaceAll('"','""')+'"').join(',');download('\ufeff'+[line(Object.values(cols)),...rows().map(r=>line(Object.keys(cols).map(k=>r[k])))].join('\r\n'),'csv')}
// Calendar calculations use date-only ISO strings to avoid timezone drift.
let rules=[],batches=[],reports=[],cycleTick='',autoNotice='',pageSlice=0
const pad=n=>String(n).padStart(2,'0')
const asDate=s=>new Date(s+'T00:00:00Z')
const iso=d=>d.toISOString().slice(0,10)
const validDate=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(+asDate(s))&&iso(asDate(s))===s
const offsetDay=(s,n)=>iso(new Date(+asDate(s)+n*86400000))
const prevMonth=(s,n=-1)=>{const d=asDate(s.slice(0,7)+'-01');d.setUTCMonth(d.getUTCMonth()+n);return iso(d).slice(0,7)}
const monthEnd=s=>offsetDay(prevMonth(s,1)+'-01',-1)
const cmpDate=(a,b)=>a<b?-1:a>b?1:0
const uid=()=>crypto.randomUUID()
const freqNames=['每天','周一至周五','每周','每月','每月末','每月最后一个周一至周五','每季度']
const freqTitles=['每天','周一至周五','每周','每月固定日','每月最后一天','每月最后一个工作日（仅排周末）','每季度固定日']
function matchDate(rule,s){
 if(s<rule.start||rule.end&&s>rule.end)return false
 const date=asDate(s),first=asDate(rule.start),w=date.getUTCDay()
 if(rule.freq===0)return true
 if(rule.freq===1)return w!==0&&w!==6
 if(rule.freq===2)return w===first.getUTCDay()
 const end=monthEnd(s)
 if(rule.freq===4)return s===end
 if(rule.freq===5){const last=asDate(end).getUTCDay();return s===offsetDay(end,last===0?-2:last===6?-1:0)}
 if(rule.freq===6&&(date.getUTCMonth()-first.getUTCMonth())%3!==0)return false
 return date.getUTCDate()===Math.min(first.getUTCDate(),Number(end.slice(-2)))
}
function occurrences(rule,from,until,limit=Infinity){
 let s=from>rule.start?from:rule.start,out=[]
 const end=rule.end&&rule.end<until?rule.end:until
 if(!validDate(s)||!validDate(end))return out
 for(;s<=end&&out.length<limit;s=offsetDay(s,1)){
  if(matchDate(rule,s))out.push(s)
 }
 return out
}
function nextDates(rule,today=day(),n=3){
 const from=rule.scanned&&rule.scanned>=today?offsetDay(rule.scanned,1):today
 const anchor=from>rule.start?from:rule.start
 return occurrences(rule,anchor,offsetDay(anchor,380),n)
}
function scheduleText(r){
 const d=asDate(r.start)
 if(r.freq===2)return '每周'+'日一二三四五六'[d.getUTCDay()]
 if([3,6].includes(r.freq))return freqNames[r.freq]+' '+d.getUTCDate()+' 日'
 return r.freq===5?'月末最后一个工作日':freqNames[r.freq]
}
function planCycles(list,existing,today){
 const emitted=[],changes=[],seen=new Set(existing.filter(x=>x.ruleId).map(x=>x.ruleId+'#'+(x.ruleDue||x.due)))
 for(const rule of list){
  if(!rule.enabled)continue
  let until=offsetDay(today,rule.lead)
  if(rule.end&&rule.end<until)until=rule.end
  if(rule.scanned&&rule.scanned>=until||until<rule.start)continue
  const begin=rule.scanned?offsetDay(rule.scanned,1):rule.start
  for(const due of occurrences(rule,begin,until)){
   const token=rule.id+'#'+due
   if(seen.has(token))continue
   seen.add(token)
   emitted.push({id:uid(),title:rule.title,module:rule.module,priority:rule.priority,owner:rule.owner,project:rule.project,
    note:rule.note,clock:rule.clock,period:rule.periodMode==='上月'?prevMonth(due):due.slice(0,7),
    ruleId:rule.id,ruleDue:due,due,flow:'常规办理',status:states[0],created:today,done:'',history:now()+'　按「'+scheduleText(rule)+'」自动生成\n'})
  }
  changes.push([rule,until])
 }
 return {emitted,changes}
}
function generateCycles(force=false,explicit=false){
 const today=day()
 if(!force&&cycleTick===today)return 0
 const {emitted,changes}=planCycles(rules,data,today)
 for(const [rule,through] of changes)rule.scanned=through
 if(emitted.length)data=emitted.concat(data)
 const newReport=buildLastReport(today)
 if((changes.length||explicit||newReport)&&!save()){cycleTick='';return -1}
 cycleTick=today
 if(emitted.length)autoNotice='已生成 '+emitted.length+' 项周期工作'
 else if(explicit)autoNotice='已检查，暂无新的到期事项。'
 return emitted.length
}
function schedulePulse(){
 if(typeof document==='undefined'||checkDeadlines()||$('alert15')?.open||$('pop')?.open||$('memberDialog')?.open||page===7&&importState?.working)return
 if(cycleTick!==day()){
  const n=generateCycles()
  if(n>=0&&page!==7&&page!==8&&page!==10)render()
 }
 checkReminder()
}
const starters=[
 ['凭证审核',0,1,'当月'],['周度费用台账归集',1,2,'当月'],['月末银行余额核对',2,5,'当月'],['经营分析月报',3,3,'上月']
]
function openRule(i=-1,preset=-1){
 const old=rules[i],example=starters[preset]
 let start=day()
 if(preset===1)start=offsetDay(start,(5-asDate(start).getUTCDay()+7)%7)
 if(preset===3)start=(day().slice(-2)>'05'?prevMonth(day(),1):day().slice(0,7))+'-05'
 const r=old||{title:example?.[0]||'',module:mods[example?.[1]||0],freq:example?.[2]??3,periodMode:example?.[3]||'当月',start,lead:0,owner:'我',priority:'中'}
 const p=$('memberDialog')
 p.innerHTML='<div class=row><h3 id=memberHeading>'+(old?'编辑周期工作':'新建周期工作')+'</h3>'+button('关闭','document.getElementById("memberDialog").close()','flat push')+'</div>'+
 '<form id=cycleForm><label class=full>事项名称<input name=title required maxlength=100 autofocus value="'+esc(r.title)+'" placeholder="如 每月银行余额核对"></label>'+
 '<label>工作模块<select name=module>'+opts(mods,r.module)+'</select></label><label>重复周期<select name=freq>'+freqTitles.map((t,j)=>'<option value="'+j+'" '+(j===r.freq?'selected':'')+'>'+t+'</option>').join('')+'</select></label>'+
 '<label>起始日期<input name=start type=date required min="2000-01-01" max="2099-12-31" value="'+r.start+'"></label><label>结束日期（选填）<input type=date name=end max="2099-12-31" value="'+esc(r.end)+'"></label>'+
 '<label>提前生成（天）<input name=lead type=number min=0 max=31 required value="'+r.lead+'"></label><label>截止时刻（选填）<input name=clock type=time value="'+esc(r.clock)+'"></label>'+
 '<label>负责人<select name=owner>'+opts(available(r.owner),r.owner)+'</select></label><label>优先级<select name=priority>'+opts(pri,r.priority)+'</select></label>'+
 '<label>关联项目<input name=project list=cyProjects value="'+esc(r.project)+'"><datalist id=cyProjects>'+opts(projectNames())+'</datalist></label><label>会计期间（相对截止日）<select name=periodMode>'+opts(['当月','上月'],r.periodMode)+'</select></label>'+
 '<label class=full>工作说明<input name=note value="'+esc(r.note)+'"></label>'+
 '<div class="full callout" id=cyclePreview></div><small class=full>每周、每月和每季度沿用起始日，短月取月末。工作日仅排除周六日。修改规则不会改动已经生成的事项。</small>'+
 '<button class="full primary">保存规则</button></form>'
 const form=$('cycleForm')
 function readRule(){
  const raw=Object.fromEntries(new FormData(form))
  return {...raw,title:raw.title.trim(),id:old?.id||uid(),freq:Number(raw.freq),lead:Number(raw.lead),enabled:old?.enabled??true,
    scanned:old?offsetDay(day(),-1):''}
 }
 function describe(){
  const rule=readRule()
  if(!validDate(rule.start)||rule.end&&(!validDate(rule.end)||rule.end<rule.start)){$('cyclePreview').textContent='请检查起始日期与结束日期';return}
  const list=occurrences(rule,old?day():rule.start,offsetDay(rule.start>day()?rule.start:day(),380),3)
  $('cyclePreview').textContent=scheduleText(rule)+' · 计划截止日 '+(list.join('、')||'所选范围内没有匹配日期')
 }
 form.oninput=describe;describe()
 form.onsubmit=e=>{
  e.preventDefault()
  const rule=readRule()
  if(!rule.title||!validDate(rule.start)||rule.end&&(!validDate(rule.end)||rule.end<rule.start)){alert('请填写名称，并检查起止日期。');return}
  if(rules.some(x=>x.id!==rule.id&&['title','owner','module','project','freq','start'].every(k=>x[k]===rule[k]))){alert('已有相同周期规则。');return}
  const n=planCycles([rule],data,day()).emitted.length
  if(!n&&!nextDates(rule).length&&rule.enabled&&!old){alert('没有匹配的日期，请调整起止时间。');return}
  if(n&&!confirm('将立即生成 '+n+' 条事项，包括起始日至今符合条件的工作。确认继续？'))return
  if(old)rules[i]=rule;else rules.push(rule)
  if(generateCycles(true,true)<0)return
  p.close();render()
 }
 p.showModal()
}
function toggleRule(i){
 const r=rules[i]
 if(!r.enabled){r.scanned=offsetDay(day(),-1);r.enabled=true}
 else r.enabled=false
 if(generateCycles(true,true)>=0)render()
}
function removeRule(i){
 if(!confirm('删除周期规则？已生成的事项将全部保留。'))return
 rules.splice(i,1);if(save()){autoNotice='已删除规则，原事项保留。';render()}
}
function scanRules(){if(generateCycles(true,true)>=0)render()}
function cyclesView(){
 const today=day()
 return '<div class="panel shortcuts14"><div class=row><h3>从常用工作开始</h3><small>点击模板，确认时间和人员后生效</small></div><div class=preset-grid>'+
 starters.map((r,i)=>button('<i style="'+tone(i)+'">'+icon([2,6,9,5][i])+'</i><span>'+r[0]+'<small>'+['周一至周五','每周五','每月最后一个工作日','每月 5 日'][i]+'</small></span>','openRule(-1,'+i+')','preset')).join('')+'</div></div>'+
 '<div class="panel section14"><div class=row><h3>我的周期规则</h3><small>'+rules.filter(r=>r.enabled&&(!r.end||r.end>=today)).length+' 条启用</small>'+button('检查并补建','scanRules()','push')+'</div>'+
 '<p class=muted>按本机日期生成。软件关闭期间的工作会在下次启动时补建，暂停期间跳过。已生成后手动删除的事项不会反复出现。</p>'+
 (autoNotice?'<div class=callout>'+esc(autoNotice)+'</div>':'')+
 (rules.length?'<div class=scroll><table><thead><tr><th>工作 / 负责人</th><th>重复周期</th><th>下次生成</th><th>下次截止</th><th>状态</th><th>操作</th></tr></thead><tbody>'+rules.map((r,i)=>{
  const next=nextDates(r,today,1)[0]
  return '<tr><td><b>'+esc(r.title)+'</b><small>'+esc(r.owner)+' · '+esc(r.module)+'</small></td><td>'+scheduleText(r)+'<small>提前 '+r.lead+' 天</small></td><td>'+(r.enabled&&next?offsetDay(next,-r.lead):'—')+'</td><td>'+(r.enabled&&next?next:'—')+'</td><td>'+(!r.enabled?'已暂停':!next?'已排完':'已启用')+'</td><td><div class="row actions">'+button('编辑','openRule('+i+')')+button(r.enabled?'暂停':'恢复','toggleRule('+i+')')+button('删除','removeRule('+i+')','danger')+'</div></td></tr>'
 }).join('')+'</tbody></table></div>':blank('还没有周期规则。可以先试试上面的月末核对模板。'))+'</div>'+
 '<div class="panel section14"><div class=row><h3>最近生成的工作</h3>'+button('全部事项','agenda(5)','push flat')+'</div>'+data.filter(t=>t.ruleId).sort((a,b)=>cmpDate(b.created,a.created)||cmpDate(b.due,a.due)).slice(0,10).map(taskLine).join('')+'</div>'
}

let importState=null,importMessage='',importToken=0,importFail='',pickedFile15=null,docDropFail=''
const kinds14=['工作事项','凭证明细','科目余额']
const labels14={ext:'外部编号',created:'创建日期',title:'事项名称',module:'工作模块',owner:'负责人',due:'截止日期',clock:'截止时刻',priority:'优先级',status:'状态',done:'完成日期',project:'项目',period:'会计期间',company:'核算主体',voucherDate:'凭证日期',voucher:'凭证字号',line:'分录行号',summary:'摘要',code:'科目编码',account:'科目名称',dept:'部门',partner:'往来单位',currency:'币种',opening:'期初余额',debit:'借方发生额',credit:'贷方发生额',closing:'期末余额',book:'账面金额',actual:'实际金额',reason:'差异原因',note:'备注',aux:'辅助核算',source:'数据来源',review:'复盘'}
const keys14=[
 ['title','module','owner','due','priority','status','done','project','period','partner','book','actual','reason','note','ext','clock','company','currency','source','review','voucher','account','code','created'],
 ['period','company','voucherDate','voucher','line','summary','code','account','debit','credit','currency','dept','partner','aux','note'],
 ['period','company','code','account','opening','debit','credit','closing','currency','dept','partner','aux','note']
]
const required14=[['title'],['period','voucher','line','code'],['period','code','closing']]
const moneyKeys=['book','actual','opening','debit','credit','closing']
const aliases={title:['任务名称','工作名称','事项','工作内容','标题','任务','报表名称'],owner:['责任人','经办人','姓名','归属人'],created:['创建时间','新建日期','登记日期'],module:['模块','分类','任务类型'],project:['项目名称','所属项目'],due:['截止时间','到期日','截止日','计划完成日期'],status:['工作状态','任务状态'],done:['完成时间','实际完成日期'],period:['账期','期间','所属期间','年月','月份','会计月份'],company:['公司名称','核算单位','账套','公司','公司代码'],voucher:['凭证号','凭证编号','凭证字及编号','凭证号码','凭证字-号'],voucherDate:['业务日期','日期','记账日期','过账日期'],line:['分录序号','分录号','行号','行项目','行次'],summary:['凭证摘要','分录摘要'],code:['科目代码','科目编号','会计科目编码','总账科目'],account:['会计科目','账户名称','科目'],dept:['成本中心','部门/成本中心','部门名称'],partner:['核对对象','客户','供应商'],book:['账面余额','系统金额'],actual:['实际余额','核对金额'],debit:['借方','借方金额','本期借方','本期借方发生额'],credit:['贷方','贷方金额','本期贷方','本期贷方发生额'],closing:['期末','余额','期末数'],opening:['期初','期初数'],note:['说明','备注/笔记/会议纪要'],currency:['货币','币别'],ext:['业务编号','任务编号','事项编号']}
function headerKey(s){return String(s||'').normalize('NFKC').replace(/[\s*_＊]/g,'').replace(/\((必填|选填|元)\)$/,'').toLowerCase()}
function autoMapping(header,kind){
 const map={}
 for(const k of keys14[kind]){
  const names=[labels14[k],...(aliases[k]||[])].map(headerKey)
  const hits=[]
  header.cells.forEach((c,i)=>{if(c?.text&&names.includes(headerKey(c.text)))hits.push(i)})
  if(hits.length===1)map[k]=hits[0]
 }
 const used=Object.values(map)
 for(const k of Object.keys(map))if(used.indexOf(map[k])!==used.lastIndexOf(map[k]))delete map[k]
 return map
}
function extraColumns(s){
 const cols=new Set()
 for(let i=s.header;i<s.raw.length;i++)s.raw[i].cells.forEach((c,j)=>{if(c?.text)cols.add(j)})
 return [...cols].filter(j=>!Object.values(s.map).includes(j))
}
function excelAmount(v){
 let s=String(v).normalize('NFKC').trim().replace(/^[¥￥]/,'').replace(/^\((.+)\)$/,'-$1')
 if(/^[-+]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s))s=s.replaceAll(',','')
 if(/^[-+]?\d+\.\d{2}0+$/.test(s))s=s.replace(/(\.\d\d)0+$/,'$1')
 s=DataInput.decimal(s)
 if(cents(s)==null||s.length>25)throw Error('需填写数字，最多两位小数')
 return difference('0',s)
}
function parseDate14(value,period=false,from1904=false){
 let s=String(value).trim().replace(/[年./]/g,'-').replace(/月/g,'-').replace('日','').replace(/-$/,'')
 if(/^\d{5}(\.\d+)?$/.test(s))s=WorkbookIO.excelDate(Number(s),from1904)
 if(/^\d{8}$/.test(s))s=s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6)
 if(period&&/^\d{6}$/.test(s))s=s.slice(0,4)+'-'+s.slice(4)
 const m=/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?(?:[T ]\d\d?:\d\d(?::\d\d(?:\.\d+)?)?Z?)?$/.exec(s)
 if(m&&(period||m[3])){
  const d=m[1]+'-'+pad(m[2])+'-'+pad(m[3]||1)
  if(validDate(d)&&d>='1900-01-01'&&d<='9998-12-31')return period?d.slice(0,7):d
 }
 throw Error(period?'请用 YYYY-MM':'日期无效，请用 YYYY-MM-DD')
}
function importKey(t,kind){
 if(kind===1||kind===2)return DataInput.ledgerKey(t,kind)
 const cols=t.ext?['ext']:['title','module','owner','due','period','project','partner','company','voucher','code']
 return JSON.stringify([kind,...cols.map(k=>normalized(String(t[k]||'')))])
}
function toRecord(row,kind,map,from1904=false){
 let t={}
 for(const [k,j] of Object.entries(map)){
  const c=row.cells[j]
  if(c?.error)throw Error(labels14[k]+'有错误或公式无缓存，请粘贴为值')
  if(!c?.text)continue
  let v=c.text
  try{
   if(moneyKeys.includes(k))v=excelAmount(v)
   else if(['period','due','done','voucherDate','created'].includes(k))v=parseDate14(v,k==='period',from1904)
   else if(k==='clock'){
    if(/^0?\.\d+$/.test(v)){let n=Math.round(Number(v)*1440);v=pad(Math.floor(n/60))+':'+pad(n%60)}
    if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(v))throw Error('请用 HH:mm')
   }
  }catch(e){throw Error(labels14[k]+' · '+e.message)}
  t[k]=v
 }
 if(!Object.keys(t).length)throw Error('没有可导入的值')
 if(kind===1&&!t.period&&t.voucherDate)t.period=t.voucherDate.slice(0,7)
 for(const k of required14[kind])if(!t[k])throw Error('缺少'+labels14[k])
 if(kind||t.book||t.actual){
  t.currency=DataInput.currency(t.currency)
  if(t.currency!=='CNY'&&moneyKeys.some(k=>/^[¥￥]/.test(String(row.cells[map[k]]?.text||'').trim())))
   throw Error('金额含人民币符号，与币种不一致，请核对源表')
  if(!['USD','CNY','EUR','AOA'].includes(t.currency))throw Error('币种缺失或不支持，请人工复核')
 }
 if(kind>0){
  if(kind===1&&!t.debit&&!t.credit)throw Error('借方和贷方至少填一项')
  if(!t.company?.trim())throw Error('请填写核算主体')
  if(kind===2&&['opening','debit','credit','closing'].some(k=>!t[k]))throw Error('请明确填写期初、借方、贷方和期末，零值请填 0')
  if(kind===2&&cents(t.opening)+cents(t.debit)-cents(t.credit)!==cents(t.closing))throw Error('余额不平，余额按借正贷负填写')
  if(kind===1&&t.voucherDate&&t.voucherDate.slice(0,7)!==t.period)throw Error('日期与会计期间不符')
  return t
 }
 t.module=t.module||((t.book||t.actual)?mods[2]:mods[0])
 if(!mods.includes(t.module))throw Error('未识别的模块 '+t.module)
 t.owner=t.owner||'我'
 const person=members.find(m=>normalized(m.name)===normalized(t.owner))
 if(person?.archived)throw Error('负责人已归档，请恢复人员或更改姓名')
 if(person)t.owner=person.name
 t.priority=t.priority||'中';t.status=t.status||(t.done?'已完成':'待开始')
 if(!pri.includes(t.priority))throw Error('优先级限高、中、低')
 if(!states.includes(t.status))throw Error('状态限待开始、进行中、已完成')
 if((t.status==='已完成')!==!!t.done)throw Error('状态与完成日期不一致')
 if(t.done>day())throw Error('完成日期不能晚于今天')
 if(t.created>day()||t.created&&t.done&&t.created>t.done)throw Error('创建日期不能晚于今天或完成日期')
 if(!!t.book!==!!t.actual)throw Error('请同时提供账面金额和实际金额')
 if(t.book&&t.actual)t.diff=difference(t.book,t.actual)
 if(t.diff&&t.diff!=='0.00'&&t.done&&!t.reason)throw Error('已完成但有差异，请填写差异原因')
 return t
}
function precheck(input){
 return scanImport(input,false).next().value
}
function* scanImport(input,cooperative){
 const {kind,raw,header,map}=input
 const remaining=extraColumns(input).filter(j=>!input.ignored?.has(j))
 if(remaining.length)throw Error('请人工匹配或逐列确认忽略第 '+remaining.map(j=>j+1).join('、')+' 列')
 const relevant=Object.values(map)
 if(relevant.length!==new Set(relevant).size)throw Error('同一列匹配了多项，请在字段匹配中调整。')
 const missing=required14[kind].filter(k=>map[k]==null&&!(kind===1&&k==='period'&&map.voucherDate!=null))
 if(missing.length)throw Error('请匹配必填字段 '+missing.map(k=>labels14[k]).join('、'))
 const prior=new Map()
 if(kind)for(const b of batches)if(!b.aoa&&b.kind===kind)for(const r of b.records)prior.set(importKey(r,kind),r)
 if(!kind)for(const t of data){prior.set(importKey(t,0),t);if(t.importKey)prior.set(t.importKey,t)}
 const entries=[],ok=[],problems=[]
 const src=raw.slice(header+1)
 if(!src.length||src.length>10000)throw Error('请选择正确的表头，每次导入 1 至 10,000 行。')
 let repeated=0,cacheCount=0
 for(const row of src){
  if(cooperative&&entries.length%400===0)yield entries.length
  let rec=null,issue='',duplicate=false
  try{
   rec=toRecord(row,kind,map,input.wb.date1904)
   const key=importKey(rec,kind)
   if(kind===1&&prior.has(key)){
    const old=prior.get(key)
    if(!old||['debit','credit','code','currency','voucherDate','summary','account'].some(f=>['debit','credit'].includes(f)?cents(old[f]||0)!==cents(rec[f]||0):(old[f]||'')!==(rec[f]||'')))throw Error('重复或修订凭证，请复核整张凭证')
   }
   if(prior.has(key)){
    const old=prior.get(key)
    const changed=old&&Object.keys(rec).filter(k=>moneyKeys.includes(k)?cents(old[k])!==cents(rec[k]):String(old[k]??'')!==String(rec[k]))
    const conflict=changed?.length?'同键内容变化，请复核：'+changed.map(k=>labels14[k]||k).join('、'):''
    if(kind&&conflict)throw Error(conflict)
    duplicate=true;repeated++;issue=conflict||'重复键，已跳过'
   }else {prior.set(key,rec);ok.push(rec)}
  }catch(e){
   const keys=Object.keys(map).filter(k=>e.message.includes(labels14[k]))
   const cols=keys.length?keys.map(k=>map[k]+1):relevant.map(i=>i+1)
   issue=e.message+(cols.length?' · '+(keys.length?'第':'请核对第')+cols.join('、')+'列':'')
  }
  if(relevant.some(i=>row.cells[i]?.formula))cacheCount++
  const example=rec?(rec.title||[rec.period,rec.voucher,rec.code,rec.account].filter(Boolean).join(' · ')):row.cells.filter(x=>x?.text).slice(0,3).map(x=>x.text).join(' · ')
  const line={number:row.number,example,issue,duplicate,rec}
  entries.push(line)
  if(issue)problems.push(line)
 }
 if(kind===1){
  const totals=new Map()
  for(const r of ok){
   const key=JSON.stringify([r.company,r.period,r.voucher,r.currency].map(normalized))
   const d=cents(r.debit||0),c=cents(r.credit||0)
   if(!!d===!!c)throw Error('凭证借贷方向异常 '+r.voucher)
   totals.set(key,(totals.get(key)||0n)+d-c)
  }
  if(problems.some(r=>!r.duplicate))ok.length=0
  else for(const [k,v] of totals)if(v)throw Error('凭证借贷不平，整批暂停 '+k)
 }
 if(kind&&problems.length)ok.length=0
 return {entries,ok,repeated,problems,cacheCount}
}
function saveFile14(name,body,type){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([body],{type}));link.download=name
 document.body.append(link);link.click();link.remove()
 setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
function exportWorkbook(name,sheets){
 saveFile14(name+'.xlsx',WorkbookIO.workbook(sheets),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
}
function template14(samples=false){
 const date=day(),month=date.slice(0,7)
 const examples=[
  [{title:'核对客户往来款',module:'台账核对',owner:'我',due:date,priority:'高',status:'进行中',project:'月度结账',period:month,partner:'示例客户',currency:'CNY',book:12050,actual:12000,reason:'核实手续费',ext:'EX-001'}, {title:'复核费用凭证附件',module:'账务审核',owner:'我',due:date,priority:'中',status:'待开始',period:month,ext:'EX-002'}],
  [{period:month,company:'示例公司',voucherDate:date,voucher:'记-0001',line:'01',summary:'差旅费报销',code:'6602',account:'管理费用',debit:320.5,currency:'CNY'}, {period:month,company:'示例公司',voucherDate:date,voucher:'记-0001',line:'02',summary:'差旅费报销',code:'1002',account:'银行存款',credit:320.5,currency:'CNY'}],
  [{period:month,company:'示例公司',code:'1002',account:'银行存款',opening:5000,debit:0,credit:320.5,closing:4679.5,currency:'CNY'}]
 ]
 return keys14.map((keys,i)=>({name:kinds14[i],rows:[keys.map(k=>labels14[k]),...(samples?examples[i].map(row=>keys.map(k=>row[k]??'')):[])],widths:keys.map(k=>['title','note','summary','reason','review'].includes(k)?32:18),text:keys.map((k,j)=>['period','voucher','code','line','ext'].includes(k)?j:-1).filter(j=>j>=0),money:keys.map((k,j)=>moneyKeys.includes(k)?j:-1).filter(j=>j>=0)}))
}
function importTemplate(example){exportWorkbook(example?'示例数据-仅供试用':'佳慧个人工作台导入模板',template14(example))}
function trySample(){
 if(!demo)return
 const bytes=WorkbookIO.workbook(template14(true))
 return openImport({name:'本月示例数据.xlsx',size:bytes.length,arrayBuffer:async()=>bytes})
}
const rowHead=['源行','日期','凭证','科目','供应商','币种','口径','原因','上行余额','借方','贷方','应有余额','表内余额','表内减应有']
let aoFaults=[]
function faultTable(){
 if(!aoResult.length)return ''
 return '<h3>逐行异常 · '+aoFaults.length+' 处</h3><p>同末级科目、供应商、币种按源行顺序计算，借正贷负。上行表内余额加借减贷，首行无期初时参考余额表期初。原币与宽扎分别核对。逆序或重复期初请先检查原表。最多预览 100 处。</p>'+(aoFaults.length?'<div class=scroll><table style="white-space:nowrap">'+[rowHead,...aoFaults.slice(0,100)].map((r,j)=>'<tr>'+r.map(x=>j?'<td>'+esc(x)+'</td>':'<th>'+esc(x)+'</th>').join('')+'</tr>').join('')+'</table></div>':'')
}
let aoSlots=[0,0],aoPending=new Set(),importRevision=0
function pendingImport(){return !!(aoBusy||importState?.working||importState?.raw||(!aoRead&&aoPair.some(Boolean)))}
function allowLeave(){return !reportFailed||confirm('月报保存失败，请先复制正文。仍要放弃未保存的修改？')}
if(typeof window!=='undefined')window.addEventListener('beforeunload',e=>{
 if(reportFailed||pendingImport()||document.querySelector?.('dialog[open]')||window.hasEngineeringModal?.()){e.preventDefault();e.returnValue=false}
})
let aoBusy=false,aoOpen=false,aoPair=[],aoResult=[],aoMsg='',aoRead=false,aoEpoch=0,aoFail=[null,null]
const aoHead=['末级科目','供应商','币种','口径','结果','表内期初','累计借方','累计贷方','表内期末','明细期初','明细借方','明细贷方','借方差额','贷方差额']
function aoReset(open=false){
 aoBusy=false;aoPending.clear();aoSlots=[0,0];aoFaults=[]
 aoEpoch++;aoOpen=open;aoPair=[];aoResult=[];aoMsg='';aoRead=false;aoFail=[null,null]
}
function aoPreview(){
 aoFaults=[]
 aoResult=aoPair[0]&&aoPair[1]?Angola.reconcile(aoPair[0].records,aoPair[1].records,aoFaults):[]
 aoResult.sort((a,b)=>Number(a[4]==='一致')-Number(b[4]==='一致'))
}
async function aoFiles(slot,files){
 if(files.length<2)return aoFile(slot,files[0])
 if(files.length!==2){alert('请一次选择两份 .xlsx，或分别选择');return}
 if(aoBusy){alert('请等待当前读取完成');return}
 if(!aoRead&&aoPair.some(Boolean)&&!confirm('替换当前两份表格？'))return
 aoReset(true)
 const epoch=aoEpoch,pair=[]
 aoBusy=true
 try{
  for(const file of files){
   aoMsg='正在识别 '+file.name;render()
   if(!/\.xlsx$/i.test(file.name)||file.size>20*1024*1024)throw Error('请选择 20 MB 以内的 xlsx 文件')
   const w=await WorkbookIO.openWorkbook(await file.arrayBuffer(),file.name)
   const rows=await w.rows(0)
   if(epoch!==aoEpoch)return
   const header=rows.findIndex(r=>r.cells.some(c=>c?.text==='会计科目末级'))
   const meta=rows.slice(0,Math.max(0,header)).map(r=>r.cells.map(c=>c?.text).join('')).join('').replace(/\s/g,'')
   const types=['发生额及余额表','明细账'].map(t=>meta.includes(t))
   if(types[0]===types[1])throw Error('无法唯一识别首表，请分别选择并人工复核')
   const k=Number(types[1])
   if(pair[k])throw Error('选择了两份同类报表，请核对文件')
   const item=Angola.parse(rows,k)
   pair[k]={...item,name:file.name,sheet:w.names[0],kind:2-k,aoa:true,count:item.records.length}
  }
  if(pair[0].end!==pair[1].end)throw Error('两表期间不一致')
  aoPair=pair;aoPreview();aoMsg='已识别两份表格，请核对文件与期间'
 }catch(e){
  if(epoch!==aoEpoch)return
  aoPair=[];aoResult=[];aoMsg=Array.from(files,f=>f.name).join('、')+' · '+e.message
 }finally{if(epoch===aoEpoch){aoBusy=false;render()}}
}
async function aoFile(k,file){
 if(aoBusy&&!aoPending.size){alert('正在识别双表，请稍候');return}
 if(!file)return
 if(aoRead)aoReset(true)
 const epoch=aoEpoch,token=++aoSlots[k]
 const stale=()=>epoch!==aoEpoch||token!==aoSlots[k]
 aoPending.delete(k);aoBusy=aoPending.size>0;aoResult=[];aoFaults=[]
 if(!/\.xlsx$/i.test(file.name)||file.size>20*1024*1024){aoPair[k]=null;aoFail[k]={name:file.name,error:'请选择 20 MB 以内的 xlsx 文件'};aoMsg='';render();return}
 aoPending.add(k);aoBusy=true
 aoPair[k]=null;aoFail[k]=null;aoMsg='正在检查 '+file.name;render()
 try{
 const w=await WorkbookIO.openWorkbook(await file.arrayBuffer(),file.name)
 const item=Angola.parse(await w.rows(0),k)
 if(stale())return
 if(aoPair[1-k]&&aoPair[1-k].end!==item.end)throw Error('两表期间不一致，请重新选择')
 aoPair[k]={...item,name:file.name,sheet:w.names[0],kind:2-k,aoa:true,count:item.records.length}
 aoFail[k]=null;aoMsg='';aoPreview()
 }catch(e){if(stale())return;aoPair[k]=null;aoFail[k]={name:file.name,error:e.message};aoMsg=''}
 aoPending.delete(k);aoBusy=aoPending.size>0;render()
}
function aoHistory(i){
 if(!aoRead&&(aoBusy||aoPair.some(Boolean))&&!confirm('查看快照将替换当前双表预览，继续？'))return
 const b=batches[i];aoReset(true)
 aoPair=[2,1].map(kind=>batches.find(t=>t.aoa&&t.group===b.group&&t.kind===kind))
 aoRead=true;aoMsg='查看历史 · 第 '+b.revision+' 版';aoPreview();render()
}
function aoCommit(){return runSubmission(submitPair)}
function submitPair(){
 if(aoBusy||aoRead||!aoPair[0]||!aoPair[1])return
 aoPreview()
 if(!aoResult.length)return
 const end=aoPair[0].end,old=batches.filter(t=>t.aoa&&t.end===end)
 const rev=Math.max(0,...old.map(t=>t.revision))+1
 if(aoPair.some(b=>b.records.length!==b.count)){alert("源表行数已变化，请重新选择");return}
 if(old.length&&aoPair.every(b=>JSON.stringify(b.records)===JSON.stringify(old.find(t=>t.kind===b.kind)?.records))){aoMsg='与当前版本完全相同，无需重复保存';render();return}
 const n=aoResult.filter(r=>r[4]!=='一致').length
 if(n||aoFaults.length){aoMsg='双表存在异常，请导出差异、修正源表后重新核对。未保存。';render();return}
 if(!confirm(end+' 年初累计，待核对 '+n+' 项。'+(old.length?'保存为新版本并保留旧版？':'确认保存两张表？')))return
 const group=uid()
 batches.unshift(...aoPair.map(b=>({...b,id:uid(),date:day(),time:now(),group,revision:rev})))
 if(save("双表导入",()=>batches.splice(0,2))){aoRead=true;aoHistory(0);aoMsg='已保存 '+end+' 第 '+rev+' 版';render()}
}
function aoExport(){
 exportWorkbook('往来核对-'+aoPair[0].end,[{name:'累计核对',rows:[aoHead,...aoResult]},{name:"逐行异常",rows:[rowHead,...aoFaults]},...aoPair.map((b,i)=>({name:i?'明细账':'余额表',rows:[['源行','期间','科目','供应商','币种','日期','凭证','摘要','期初','期初宽扎','借方','借方宽扎','贷方','贷方宽扎','余额','余额宽扎','账龄'],...b.records.map(t=>[t.line,t.period,t.code,t.vendor,t.currency,t.date,t.voucher,t.summary,t.open,t.openBase,t.dr,t.drBase,t.cr,t.crBase,t.close,t.closeBase,t.age])]}))])
}
function aoView(){
 const seen=new Set(),n=aoResult.filter(r=>r[4]!=='一致').length
 return '<div class=panel><div class=row><h3>安哥拉往来核对</h3>'+button('重新选择','aoReset(true);render()','push')+button('返回常规导入','aoReset();render()')+'</div><p>可一次选择或拖入两份文件，顺序不限。选择两份同年 1 月至当月的 .xlsx 首表。仅核对 2202、2241、1123，其他科目和汇总行跳过。每份最多 20 MB、5 万行。</p>'+
 [0,1].map(i=>{const b=aoPair[i],f=aoFail[i];return '<div class="file-zone'+(b?' has-file':'')+'" data-drop="ao:'+i+'"><b>'+(i?'② 明细账':'① 发生额及余额表')+'</b><div>'+esc(b?('✓ 已选文件：'+b.name):f?('⚠ '+f.name):'待选择（可拖入文件）')+(b?'<small>截至 '+esc(b.end)+' · 有效 '+b.count+' 行 · 跳过 '+b.skipped+' 行</small>':f?'<small class=danger>'+esc(f.error)+'</small>':'<small>拖入 .xlsx 到此处，或点击右侧选择</small>')+'</div>'+button('选择文件','document.getElementById("ao'+i+'").click()','push quick')+'<input hidden multiple type=file accept=".xlsx" id=ao'+i+' data-ui-change="aoFile('+i+',this.files[0])"></div>'}).join('')+
 (aoMsg?'<p class=callout>'+esc(aoMsg)+'</p>':'')+
 faultTable()+(aoResult.length?'<div class=row><h3>待核对 '+n+' / '+aoResult.length+' 项</h3>'+button('导出全部核对结果','aoExport()','push')+(aoRead?'':button('保存双表','aoCommit()','primary'))+'</div><p>按供应商名称精确匹配，借正贷负。核对期初、累计借贷和余额表平衡关系，同时检查明细逐行滚动余额。差额为余额表减明细账。优先展示差异，最多预览 100 行。</p><div class=scroll><table style="white-space:nowrap">'+[aoHead,...aoResult.slice(0,100)].map((r,j)=>'<tr>'+r.map(v=>j?'<td>'+esc(v)+'</td>':'<th>'+esc(v)+'</th>').join('')+'</tr>').join('')+'</table></div>':'')+
 '</div><div class="panel section14"><h3>累计快照</h3><p>各月独立保存，不跨月相加，不计入常规工作月报。</p>'+batches.map((b,i)=>{
 if(!b.aoa||b.kind!==2)return ''
 const current=!seen.has(b.end);seen.add(b.end)
 return '<div class=file-zone><b>'+esc(b.end)+' · 第 '+Number(b.revision)+' 版</b>'+(current?'当月当前版':'历史版')+'　'+esc(b.time)+button('查看核对','aoHistory('+i+')','push')+'</div>'
 }).join('')+(seen.size?'':'暂无快照')+'</div>'
}
function importView(){
 if(aoOpen)return aoView()
 const s=importState
 return '<div class="panel row"><h3>安哥拉往来核对</h3> 余额表与明细账 · 年初累计 '+button('安哥拉双表导入','aoReset(true);render()','primary push')+'</div><div class="panel section14"><div class="row file14"><h3>选择本地文件</h3>'+button('下载空白模板','importTemplate(false)','push quick')+button('下载示例','importTemplate(true)')+(demo?button('直接载入示例','trySample()','primary'):'')+'</div>'+
 '<div class="file-zone'+(s?.name?' has-file':'')+'" data-drop="import"><i>'+icon(6)+'</i><div><b>'+esc(s?.name?(s.working?'正在读取：':'✓ 已选文件：')+s.name:'Excel 工作簿或 CSV')+'</b><small>'+esc(s?.name?(s.size?prettyBytes(s.size)+' · ':'')+(s.error?'读取失败，可重新选择或拖入其他文件':s.working?'正在读取…':s.raw?'工作表 '+s.wb.names[s.sheet]+' · '+(s.raw.length-s.header-1)+' 行 · 请核对目标和字段':'请核对下方工作表'):'拖入文件到此处，或点击右侧选择。支持 .xlsx 和 .csv，最多 20 MB；文件仅在本机解析。')+'</small>'+(importFail?'<small class=danger>'+esc(importFail)+'</small>':'')+'</div>'+
 button(s?.name?'重新选择':'选择文件','document.getElementById("importFile").click()','primary push')+(s?.name&&!s.working?button('清除','clearImport()'):'')+'<input hidden type=file id=importFile accept=".xlsx,.csv" data-ui-change="openImport(this.files[0])"></div>'+
 (importMessage?'<p class=callout role=status>'+esc(importMessage)+'</p>':'')+
 (s?.wb?'<div class="import-settings"><label>工作表<select data-ui-change="readSheet(Number(this.value))">'+s.wb.names.map((name,i)=>'<option value="'+i+'" '+(i===s.sheet?'selected':'')+'>'+esc(name)+'</option>').join('')+'</select></label>'+
 '<label>导入到<select data-ui-change="remap(Number(this.value),null)">'+optsIndexed(kinds14,s.kind)+'</select></label>'+
 '<label>表头行<select data-ui-change="remap(null,Number(this.value))">'+optsIndexed((s.raw||[]).slice(0,50).map(r=>'第 '+r.number+' 行 · '+r.cells.filter(c=>c?.text)[0]?.text.slice(0,12)),s.header)+'</select></label></div>':'')+
 (s?.raw?.length?renderMapping(s):'<p class=muted>工作事项会进入待办列表。凭证和科目余额按批次保存，不会生成待办。可选表头行和字段，分工作表导入。</p>')+
 '</div><div class="panel section14"><div class=row><h3>导入历史</h3><small>共 '+batches.filter(b=>!b.aoa).length+' 批</small></div>'+batchHistory()+'</div>'
}
function optsIndexed(labels,index){return labels.map((v,i)=>'<option value="'+i+'" '+(index===i?'selected':'')+'>'+esc(v)+'</option>').join('')}
async function openImport(file){
 if(!file)return
 if(importState?.raw&&!confirm('重新选择将清除当前预览，继续？'))return
 const token=++importToken
 importFail=''
 importState={name:file.name,size:file.size,working:true};importMessage='正在读取，请稍候…';render()
 try{
  if(file.size>20*1024*1024)throw Error('文件超过 20 MB，请拆分后导入。')
  const wb=await WorkbookIO.openWorkbook(await file.arrayBuffer(),file.name)
  if(token!==importToken||page!==7)return
  importState.wb=wb
  const matches=wb.names.map((name,i)=>kinds14.some(k=>name.includes(k))?i:-1).filter(i=>i>=0)
  await readSheet(matches.length===1?matches[0]:0)
 }catch(e){if(token===importToken){importMessage='没有写入数据。'+e.message;importFail=e.message;importState={name:file.name,size:file.size,error:true};render()}}
}
async function readSheet(i){
 const s=importState
 if(s.raw&&!confirm('切换工作表将重置当前预览，继续？')){render();return}
 const token=++importToken
 s.info=null;s.stamp=null;s.columns=null
 Object.assign(s,{sheet:i,raw:null,kind:0,header:0,working:true});importMessage='读取工作表中…';render()
 try{
  const raw=await s.wb.rows(i)
  if(token!==importToken||page!==7)return
  if(!raw.length)throw Error('这个工作表没有可读取的数据，请切换工作表。')
  let best=-1
  s.raw=raw
  raw.slice(0,50).forEach((r,h)=>keys14.forEach((keys,k)=>{
   const mapping=autoMapping(r,k),hits=Object.keys(mapping).length
   const score=hits+required14[k].filter(key=>mapping[key]!=null).length*3+(s.wb.names[i].includes(kinds14[k])?12:0)+(mapping.title!=null?10:0)
   if(score>best){best=score;s.header=h;s.kind=k}
  }))
  if(raw.length>400&&typeof requestAnimationFrame==='function'){
   remap(s.kind,s.header,true)
   const revision=importRevision,stamp=previewStamp(s)
   const scan=scanImport(s,true)
   try{
    for(let part=scan.next();;part=scan.next()){
     if(part.done){if(revision===importRevision){s.info=part.value;s.stamp=stamp}break}
     $('saved').textContent='正在预检 '+part.value+' / '+(raw.length-s.header-1)
     await new Promise(resolve=>setTimeout(resolve,0))
     if(token!==importToken||page!==7)return
    }
   }catch(e){s.info=null}
   s.working=false;$('saved').textContent='预检结束 · 尚未入库';render()
  }else {s.working=false;remap(s.kind,s.header)}
 }catch(e){if(token===importToken){s.working=false;importMessage=e.message;render()}}
}
// 只记成功提交的列号。忽略列、复核结论和单元格内容均不记录。
function mappings(s,remember=false){
 try{
  const cols=s.raw[s.header].cells
  const scope='jh-columns-v1-'+key()+'-'+s.kind
  const id=desk('headerId',key(),JSON.stringify(cols.map(c=>c?.text||'')))
  if(!id)return
  const last=JSON.parse(localStorage.getItem(scope)||'[]')
  if(remember){
   localStorage.setItem(scope,JSON.stringify([{id,map:s.map},...last.filter(x=>x.id!==id)].slice(0,8)))
   return
  }
  const prev=last.find(x=>x.id===id)
  if(!prev)return last.length?'表头与已保存格式不同，请重新核对列名和顺序。':''
  if(!Object.entries(prev.map).every(([k,j])=>keys14[s.kind].includes(k)&&Number.isInteger(j)&&cols[j]?.text))return '历史匹配无效，请人工核对。'
  const changed=keys14[s.kind].filter(k=>prev.map[k]!==s.map[k])
  if(changed.length){
   const list=changed.map(k=>labels14[k]+' ← '+(cols[prev.map[k]]?.text||'不匹配')).join('，')
   if(!confirm('表头一致，是否沿用上次人工匹配？'+list))return '已采用当前识别结果，请人工检查。'
   s.map=prev.map
  }
  return '已匹配历史表头，请核对本次期间、币种及字段。'
 }catch{return '历史匹配不可用，请核对字段。'}
}
function remap(k,h,prepare=false){
 const s=importState;if(!s?.raw?.length)return
 s.kind=k??s.kind;s.header=h??s.header;s.ignored=new Set();s.map=autoMapping(s.raw[s.header],s.kind);s.onlyIssues=false;s.previewPage=0;s.info=null;s.columns=null;importMessage=mappings(s)||'';s.mapOpen=!!importMessage;if(!prepare)render()
}
function mapColumn(key,val){const s=importState;s.columns=null;s.ignored=new Set();if(val==='')delete s.map[key];else s.map[key]=Number(val);s.previewPage=0;s.mapOpen=true;render()}
function previewStamp(s){
 return JSON.stringify([importRevision,day(),s.kind,s.sheet,s.header,s.map,[...(s.ignored||[])]])
}
function renderMapping(s){
 const kind=s.kind,header=s.raw[s.header]
 let info,error=''
 const stamp=previewStamp(s)
 try{
  info=s.info&&s.stamp===stamp?s.info:precheck(s)
  s.stamp=stamp
 }catch(e){error=e.message}
 s.info=info
 const duplicateRule=['有外部编号按编号去重，否则按名称、模块、负责人、截止日、期间、项目、核对对象、核算主体、凭证和科目去重。','按核算主体、期间、凭证字号和分录行号去重。借贷金额至少填一项。','按核算主体、期间、科目编码、币种、部门、往来单位、辅助核算去重。'][kind]
 const mapped=Object.keys(s.map).length
 const controls=keys14[kind].map(k=>'<label>'+labels14[k]+(required14[kind].includes(k)?' *':'')+
 '<select data-ui-change="mapColumn(\''+k+'\',this.value)"><option value="">不导入</option>'+header.cells.map((c,j)=>c?.text?'<option value="'+j+'" '+(s.map[k]===j?'selected':'')+'>'+(j+1)+' · '+esc(c.text)+'</option>':'').join('')+'</select></label>').join('')
 const review=(s.columns??=extraColumns(s)).map(j=>'<label style="display:block"><input type="checkbox" '+(s.ignored?.has(j)?'checked':'')+' data-ui-change="if(this.checked)importState.ignored.add('+j+');else importState.ignored.delete('+j+');render()">已核对，忽略第 '+(j+1)+' 列 · '+esc(header.cells[j]?.text||'无表头')+'</label>').join('')
 const lead=review+'<p class=muted>'+duplicateRule+' 重复键不覆盖旧记录。'+(kind===0?' 空白负责人默认为我，模块默认为账务审核，金额成对出现时默认为台账核对。未填创建日期时，按完成日期或导入日期记入新增。':' 空白币种默认 CNY，请核对辅助核算列。')+'</p>'+
 '<details '+(error||s.mapOpen?'open':'')+' class=mapbox data-ui-toggle="if(importState)importState.mapOpen=this.open"><summary>核对字段匹配 · 已匹配 '+mapped+' 列，带 * 为必填</summary><div class=mapgrid>'+controls+'</div></details>'
 if(error)return lead+'<p class=danger>'+esc(error)+'</p>'
 const list=s.onlyIssues?info.problems:info.entries
 const current=Math.min(s.previewPage||0,Math.max(0,Math.ceil(list.length/25)-1))
 const controlsRow='<div class="row flow14"><b>可导入 '+info.ok.length+' 行</b><span>重复 '+info.repeated+' 行</span><span class=danger>异常 '+(info.problems.length-info.repeated)+' 行</span>'+
 (info.problems.length?button(s.onlyIssues?'查看全部':'仅看问题','importState.onlyIssues=!importState.onlyIssues;importState.previewPage=0;render()')+button('下载问题清单','exportIssues()'):'')+
 (info.ok.length?button('确认导入 '+info.ok.length+' 行','applyImport()','primary push'):'')+'</div>'
 const sample=keys14[kind].filter(k=>s.map[k]!=null)
 const summary=info.grouped??=new Map()
 if(!summary.size)for(const row of info.problems)summary.set(row.issue,(summary.get(row.issue)||0)+1)
 const groups=[...summary].slice(0,6).map(([msg,n])=>'<li>'+esc(msg)+' × '+n+'</li>').join('')
 return lead+controlsRow+(groups?'<ul>'+groups+'</ul>':'')+(info.cacheCount?'<p class=danger>'+info.cacheCount+' 行含公式。只读取文件内已保存的计算结果，请确认公式已重新计算并保存。</p>':'')+
 '<div class="scroll preview-grid"><table><thead><tr><th>行号</th><th>预检</th>'+sample.map(k=>'<th>'+labels14[k]+'</th>').join('')+'</tr></thead><tbody>'+
 list.slice(current*25,current*25+25).map(e=>'<tr><td>'+e.number+'</td><td class="'+(e.issue?'danger':'good14')+'">'+esc(e.issue||'可导入')+'</td>'+sample.map(k=>'<td>'+esc((e.rec?.[k]??s.raw.find(r=>r.number===e.number)?.cells[s.map[k]]?.text??'').slice(0,110))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+pager14(current,list.length,'importState.previewPage')
}
function pager14(cur,length,target){
 const count=Math.ceil(length/25)
 return count<=1?'':'<div class="row pagebar">'+(cur?button('上一页',target+'='+(cur-1)+';render()'):'')+'<small>'+(cur+1)+' / '+count+'</small>'+(cur<count-1?button('下一页',target+'='+(cur+1)+';render()'):'')+'</div>'
}
function exportIssues(){
 const s=importState
 exportWorkbook('导入问题清单',[{name:'问题清单',rows:[['来源文件','工作表','原始行号','问题','行内容摘要'],...s.info.problems.map(e=>[s.name,s.wb.names[s.sheet],e.number,e.issue,e.example.slice(0,150)])],widths:[32,20,12,46,50]}])
}
function commitBatch(s,ok){
 const original=data,n=members.length,prior=reports.slice()
 const kind=s.kind,id=uid(),batch={id,kind,name:s.name,sheet:s.wb.names[s.sheet],date:day(),time:now(),count:ok.length,records:kind?ok:[]}
 if(!kind){
  const added=ok.map(t=>({...t,id:uid(),batchId:id,created:t.created||t.done||day(),done:t.done||'',importKey:importKey(t,0),history:now()+'　从 '+s.name+' 导入\n'}))
  data=added.concat(data)
  const present=new Set(members.map(m=>normalized(m.name)))
  for(const t of added)if(t.owner!=='我'&&!present.has(normalized(t.owner))){
   members.push({name:t.owner,role:'',skills:[],archived:false});present.add(normalized(t.owner))
  }
 }
 batches.unshift(batch)
 buildLastReport(day())
 return save("表格导入",()=>{data=original;members.length=n;batches.shift();reports=prior})
}
let submitting=false
function applyImport(){return runSubmission(submitImport)}
function runSubmission(action){
 if(submitting)return
 submitting=true
 if(typeof requestAnimationFrame!=='function'||typeof document.createElement!=='function'){
  try{return action()}finally{submitting=false}
 }
 const modal=document.createElement('dialog')
 modal.textContent='正在重新核对源表与入库数据，请稍候…'
 modal.oncancel=e=>e.preventDefault()
 document.body.appendChild(modal)
 try{modal.showModal()}catch(e){submitting=false;modal.remove();throw e}
 requestAnimationFrame(()=>setTimeout(()=>{
  try{action()}finally{submitting=false;modal.close();modal.remove()}
 },0))
}
function submitImport(){
 const s=importState
 if(!s?.raw||s.working)return
 let info;try{info=precheck(s)}catch(e){alert(e.message);return}
 if(!s.kind&&info.problems.some(x=>x.issue.startsWith('同键内容变化'))&&!confirm('同一编号存在不同工作内容。请先查看问题清单，确认保留首条或原有记录，跳过冲突行？'))return
 if(info.cacheCount&&!confirm('有 '+info.cacheCount+' 行使用公式缓存。请先在 Excel 重算并核对，确认数值无误后继续。'))return
 if(!info.ok.length){alert('没有可提交的数据。财务表中存在异常或重复时，须整批修正后重新提交。');return}
 const totals=new Map()
 if(s.kind)for(const t of info.ok){
  const key=JSON.stringify([t.company,t.period,t.currency])
  const pair=totals.get(key)||[0n,0n]
  pair[0]+=cents(t.debit||0);pair[1]+=cents(t.credit||0);totals.set(key,pair)
 }
 const money=n=>(n<0n?'-':'')+String((n<0n?-n:n)/100n)+'.'+String((n<0n?-n:n)%100n).padStart(2,'0')
 const amounts=[...totals].map(([k,[d,c]])=>JSON.parse(k).join(' · ')+' 借 '+money(d)+' / 贷 '+money(c))
 const summary=amounts.slice(0,8).join('\n')+(amounts.length>8?'\n共 '+amounts.length+' 组，以上仅列前 8 组':'')
 if(!confirm((summary?summary+'\n':'')+'将新增 '+info.ok.length+' 行'+kinds14[s.kind]+'，跳过 '+info.problems.length+' 行。'+(!s.kind?'新负责人会加入团队名单。':'')+(demo?'预览模式刷新后重置。':'导入前会创建本机备份。')))return
 if(!demo){try{desk(typeof window==='undefined'?'manual':'op16')}catch(e){alert('备份失败，未导入。'+e.message);return}}
 if(info.entries.length!==info.ok.length+info.problems.length){alert('行数不一致，已停止导入');return}
 if(!commitBatch(s,info.ok))return
 mappings(s,true)
 importMessage='源表 '+info.entries.length+' 行，已导入 '+info.ok.length+' 行'+kinds14[s.kind]+'，跳过 '+info.problems.length+' 行。可在下方查看批次。'+summary
 s.previewPage=0;s.onlyIssues=false;s.mapOpen=false
 if(s.wb.names.length===1)importState=null
 else {s.raw=null;s.info=null;importMessage+=' 可切换到同文件的其他工作表。'}
 render()
}
function batchRows(b){return b.kind?b.records:data.filter(t=>t.batchId===b.id)}
function batchHistory(){
 return batches.filter(b=>!b.aoa).length?'<div class=scroll><table><thead><tr><th>来源文件</th><th>类型</th><th>导入时间</th><th>新增行数</th><th>操作</th></tr></thead><tbody>'+batches.map((b,i)=>b.aoa?'':'<tr><td>'+esc(b.name)+'<small>'+esc(b.sheet)+'</small></td><td>'+kinds14[b.kind]+'</td><td>'+esc(b.time)+'</td><td>'+b.count+'</td><td><div class="row actions">'+button('明细','batchDetails('+i+')')+button('导出','exportBatch('+i+')')+(b.kind?button('撤销','removeLedgerBatch('+i+')','danger'):'')+'</div></td></tr>').join('')+'</tbody></table></div>':blank('完成导入后，可在这里查看或导出批次。')
}
function removeLedgerBatch(i){
 const b=batches[i]
 if(!b||!b.kind||!confirm('撤销「'+b.name+' / '+b.sheet+'」的 '+b.count+' 行'+kinds14[b.kind]+'？月报统计会更新，已编辑的正文将保留。'+(demo?'':'撤销前将先备份。')))return
 if(!demo){try{desk(typeof window==='undefined'?'manual':'op16')}catch(e){alert('备份失败，未撤销。'+e.message);return}}
 batches.splice(i,1)
 if(save('撤销导入')){importMessage='已撤销该批资料。可导入修正后的文件。';render()}
}
function exportBatch(i){
 const b=batches[i],keys=keys14[b.kind]
 exportWorkbook(kinds14[b.kind]+'-'+b.date,[{...template14()[b.kind],rows:[keys.map(k=>labels14[k]),...batchRows(b).map(r=>keys.map(k=>valueCell(k,r[k])))]}])
}
function valueCell(key,value){
 return moneyKeys.includes(key)&&value&&String(value).length<=15?Number(value):(value??'')
}
let batchPage=0
function batchDetails(i,num=0){
 const b=batches[i],list=batchRows(b),keys=keys14[b.kind]
 const p=$('memberDialog');p.classList.add('wide14')
 p.innerHTML='<div class=row><h3 id=memberHeading>'+kinds14[b.kind]+' · '+list.length+' 行</h3>'+button('关闭','document.getElementById("memberDialog").close()','flat push')+'</div><p class=muted>'+esc(b.name)+' / '+esc(b.sheet)+'</p><div class="scroll preview-grid"><table><thead><tr>'+keys.map(k=>'<th>'+labels14[k]+'</th>').join('')+'</tr></thead><tbody>'+
 list.slice(num*25,num*25+25).map(r=>'<tr>'+keys.map(k=>'<td>'+esc(r[k]??'')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div><div class="row pagebar">'+(num?button('上一页','batchDetails('+i+','+(num-1)+')'):'')+'<small>'+(num+1)+' / '+Math.max(1,Math.ceil(list.length/25))+'</small>'+(num*25+25<list.length?button('下一页','batchDetails('+i+','+(num+1)+')'):'')+'</div>'
 p.onclose=()=>{p.classList.remove('wide14');p.onclose=null}
 if(!p.open)p.showModal()
}

let reportMonth=day().slice(0,7),currentReport=null
function inMonth(s,m){return Boolean(s&&s.slice(0,7)===m)}
function countBy(list,fn){
 const by=new Map()
 for(const x of list){let name=fn(x)||'未指定';by.set(name,(by.get(name)||0)+1)}
 return [...by]
}
function fmtFen(n){
 const a=n<0n?-n:n
 return (n<0n?'-':'')+(a/100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g,',')+'.'+pad(a%100n)
}
function calcMonth(m,source=data,allBatches=batches,today=day(),plan=rules){
 const start=m+'-01',finish=monthEnd(m),cut=finish<today?finish:today,following=prevMonth(m,1)
 const work=source.filter(t=>!material(t))
 const completed=work.filter(t=>inMonth(t.done,m)&&t.done<=cut)
 const added=work.filter(t=>inMonth(t.created,m)&&t.created<=cut)
 const withDue=completed.filter(t=>validDate(t.due))
 const timely=withDue.filter(t=>t.done<=t.due)
 const open=work.filter(t=>(!t.created||t.created<=cut)&&(!t.done||t.done>cut))
 const overdue=open.filter(t=>t.due&&(cut===today?late({...t,status:states[1]}):t.due<=cut))
 const unresolved=open.filter(t=>t.module===mods[2]&&t.diff&&cents(t.diff)!==0n)
 const upcoming=work.filter(t=>(!t.done||t.done>cut)&&inMonth(t.due,following)).map(t=>({title:t.title,due:t.due,owner:t.owner,project:t.project}))
 const future=planCycles(plan,source,monthEnd(following)).emitted.filter(t=>inMonth(t.due,following))
 upcoming.push(...future.map(t=>({title:t.title+'（计划）',due:t.due,owner:t.owner,project:t.project})))
 upcoming.sort((a,b)=>cmpDate(a.due,b.due))
 const owners=[...new Set([...completed,...open].map(t=>t.owner||'未指定'))]
 const assigned=new Map(owners.map(name=>[name,[name,0,0,0]]))
 for(const [i,rows] of [completed,open,overdue].entries())for(const t of rows)assigned.get(t.owner||'未指定')[i+1]++
 const perOwner=[...assigned.values()]
 const byProject=countBy(completed.filter(t=>t.project),t=>t.project)
 const byModule=countBy(completed,t=>t.module)
 const vouchers=[],balances=[]
 for(const b of allBatches)if(!b.aoa&&(b.kind===1||b.kind===2)){
  const list=b.kind===1?vouchers:balances
  for(const x of b.records)if(x.period===m)list.push(x)
 }
 const voucherCount=new Set(vouchers.map(x=>JSON.stringify([x.company||'',x.period,x.voucher]))).size
 const groups=new Map()
 for(const item of vouchers){
  const key=JSON.stringify([item.company||'',item.currency||'待复核'])
  if(!groups.has(key))groups.set(key,[item.company||'未填主体',item.currency||'待复核',0n,0n])
  const sum=groups.get(key)
  sum[2]+=cents(item.debit)||0n;sum[3]+=cents(item.credit)||0n
 }
 const totals=[...groups.values()]
 const meetings=source.filter(t=>t.module===mods[5]&&inMonth(t.done,m)&&t.done<=cut)
 const ratio=withDue.length?(timely.length*100/withDue.length).toFixed(1)+'%':'—'
 const textList=items=>items.map(([name,n])=>name+' '+n+' 项').join('、')
 const summaries=completed.filter(t=>t.review?.trim()).slice(0,5).map(t=>'• '+t.title+'　'+t.review.trim())
 const rows=[
  m.replace('-',' 年 ')+' 月工作月报','统计截至 '+cut,'',
  '一、工作概况',
  '本月新增 '+added.length+' 项，完成 '+completed.length+' 项，其中本人完成 '+completed.filter(t=>t.owner==='我').length+' 项。'+
  (withDue.length?'已完成事项中，'+withDue.length+' 项设有截止日期，按时完成 '+timely.length+' 项，按时率 '+ratio+'。':'没有可计算按时率的完成事项。'),
  '期末未完成 '+open.length+' 项，其中逾期 '+overdue.length+' 项。',
  ...(byModule.length?['按模块统计，'+textList(byModule)+'。']:[]),
  '', '二、财务资料与核对',
  vouchers.length?'已导入本期凭证 '+voucherCount+' 张，共 '+vouchers.length+' 行分录。':'未导入本期凭证明细。',
  ...totals.map(([co,cur,dr,cr])=>co+'（'+cur+'）借方 '+fmtFen(dr)+'，贷方 '+fmtFen(cr)+'，借贷差额 '+fmtFen(dr-cr)+'。'),
  balances.length?'本期科目余额记录 '+balances.length+' 行。':'未导入本期科目余额。',
  '仍有 '+unresolved.length+' 项未结核对差异。',...unresolved.slice(0,6).map(t=>'• '+t.title+'，差异 '+t.diff+(t.currency?' '+t.currency:'')+'，经办人 '+t.owner+(t.reason?'，'+t.reason:'')),
  '', '三、项目与团队',
  byProject.length?'已完成的项目关联工作包括 '+textList(byProject)+'。':'本月无已完成的项目关联工作。',
  '另有 '+meetings.length+' 条会议记录标记为已完成。',
  ...perOwner.map(([name,done,active,behind])=>'• '+name+'　完成 '+done+' 项，期末未结 '+active+' 项，逾期 '+behind+' 项。'),
  '', '四、复盘与跟进',
  ...(summaries.length?summaries:['本月暂无已填写的复盘。']),
  ...overdue.slice(0,6).map(t=>'• 跟进 '+t.title+'（'+t.owner+'，截止 '+t.due+'）'),
  '', '五、下月计划',
  ...(upcoming.length?['目前排定 '+upcoming.length+' 项。',...upcoming.slice(0,10).map(t=>'• '+t.due+'　'+t.title+'（'+t.owner+'）')]:['暂无已安排的事项。']),
  '', '统计说明　工作量不计项目进展、会议、纪要和笔记。财务资料按会计期间汇总，仅覆盖已导入的行。'
 ]
 return {m,cut,completed,added,open,overdue,unresolved,perOwner,byProject,byModule,upcoming,totals,vouchers,balances,voucherCount,ratio,withDue,timely,text:rows.join('\n')}
}
// The automatic copy is kept once. Edits always take precedence over generated text.
function buildLastReport(today){
 const m=prevMonth(today)
 if(reports.some(r=>r.month===m))return false
 const end=monthEnd(m)
 if(!data.some(t=>inMonth(t.done,m)||inMonth(t.created,m)||(t.created&&t.created<=end&&(!t.done||t.done>end)))&&!batches.some(b=>!b.aoa&&b.records.some(t=>t.period===m)))return false
 const x=calcMonth(m,data,batches,today,rules)
 reports.unshift({month:m,text:x.text,time:now(),auto:true})
 return true
}
function setMonth(m){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)||m>day().slice(0,7)||m<'2000-01'){alert('请选不晚于本月的月份');render();return}
 if(!allowLeave())return
 reportFailed=false;checkMonth=reportMonth=m;if(typeof linkAnalysisMonth==='function')linkAnalysisMonth();render()
}
function monthlyView(){
 currentReport=calcMonth(reportMonth)
 const x=currentReport,saved=reports.find(r=>r.month===reportMonth),stored=saved?.auto?null:saved
 const cards=[['已完成工作',x.completed.length,'新增 '+x.added.length+' 项'],['按时完成率',x.ratio,x.timely.length+' / '+x.withDue.length+' 项有截止日期'],['期末逾期',x.overdue.length,'未完成 '+x.open.length+' 项'],['已导入凭证',x.voucherCount+' 张',x.vouchers.length+' 行分录 · '+x.balances.length+' 行余额']]
 return '<div class="row periodbar">'+button('上月','setMonth(prevMonth(reportMonth))')+
 '<input aria-label="月报月份" id=reportMonthInput type=month min="2000-01" max="'+day().slice(0,7)+'" value="'+reportMonth+'" data-ui-change="setMonth(this.value)">'+
 (reportMonth<day().slice(0,7)?button('下月','setMonth(prevMonth(reportMonth,1))')+button('本月','setMonth(day().slice(0,7))','quick'):'')+
 '<small class=push>统计截至 '+x.cut+'</small></div><div class="metrics14">'+cards.map(([title,value,explain])=>'<div><small>'+title+'</small><b>'+value+'</b><small>'+explain+'</small></div>').join('')+'</div>'+
 '<div class="report-layout"><div class="panel report-paper"><div class=row><h3>工作月报</h3><small id=reportSaved>'+(stored?'已保存修改 · '+esc(stored.time):saved?.auto?'已自动生成 · 按最新数据展示':'已根据当前记录生成')+'</small>'+button('重新生成','regenerateReport()','flat push')+'</div>'+
 '<textarea aria-label="月报正文" spellcheck=false id=reportText data-ui-input="storeReport()">'+esc(stored?stored.text:x.text)+'</textarea>'+
 '<div class="row flow14">'+button('复制全文','copyReport()','primary')+button('下载文本','textReport()')+button('导出 Excel','xlsxReport()')+'</div>'+
 '<small>正文可直接编辑。修改后保留该月草稿，新增数据后可点“重新生成”。导出的明细始终取当前记录。</small></div>'+
 '<div class="panel report-side"><h3>完成工作分布</h3>'+
 (x.byModule.map(([k,n])=>'<div class="row line">'+esc(k)+'<small class=push>'+n+' 项</small><progress value="'+n+'" max="'+x.completed.length+'"></progress></div>').join('')||'<p class=muted>暂时没有完成记录</p>')+
 '<hr><h3>团队进度</h3><div class=scroll><table><thead><tr><th>人员</th><th>完成</th><th>未结</th><th>逾期</th></tr></thead><tbody>'+x.perOwner.map(row=>'<tr>'+row.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+
 '<hr><h3>统计口径</h3><p>按完成日期统计，截止日当天完成算按时。新建与完成分别计算。会议、笔记、纪要和进展记录不计任务量。</p><p>期末状态按当前记录的创建和完成日期回推。财务资料按会计期间归属，凭证按主体、期间、字号去重。不同币种分开计算。</p></div></div>'
}
let reportFailed=false
function storeReport(){
 const original=reports
 const entry={month:reportMonth,text:$('reportText').value,time:now()}
 reports=[entry,...reports.filter(r=>r.month!==reportMonth)]
 try{
  if(demo||typeof window==='undefined'){
   if(!save(undefined,()=>{reports=original}))throw Error('未保存')
  }else if(!desk('reportOnly',key(),{entry,expected:original.find(r=>r.month===reportMonth)||null}))throw Error('未保存')
  reportFailed=false
  $('saved').textContent=$('reportSaved').textContent='已保存修改 · '+entry.time
 }catch(e){
  reports=original;reportFailed=true
  $('saved').textContent=$('reportSaved').textContent='保存失败，请复制正文后重试 · '+e.message
 }
}
function regenerateReport(){
 if(!allowLeave())return
 if(reports.some(r=>r.month===reportMonth&&!r.auto)&&!confirm('按最新工作记录重新生成本月月报？这会覆盖本月手动修改的正文。'))return
 reports=reports.filter(r=>r.month!==reportMonth||r.auto)
 buildLastReport(day())
 if(save()){reportFailed=false;render()}
}
async function copyReport(){
 const t=$('reportText')
 try{await navigator.clipboard.writeText(t.value);$('reportSaved').textContent='已复制全文'}
 catch{t.focus();t.select();$('reportSaved').textContent='全文已选中，请按 Ctrl+C 复制'}
}
function textReport(){saveFile14(reportMonth+'-工作月报.txt','\ufeff'+$('reportText').value,'text/plain;charset=utf-8')}
function reportSheets(x,content){
 const brief=(name,list)=>({name,rows:[['事项名称','工作模块','经办人','项目','截止日期','完成日期','备注','复盘'],...list.map(t=>[t.title,t.module,t.owner,t.project,t.due,t.done,t.note,t.review])],widths:[42,20,16,26,16,16,50,50]})
 return [
  {name:'月报正文',rows:[['工作月报 · '+x.m],...content.split('\n').map(s=>[s])],widths:[110]},
  {name:'工作概况',rows:[['指标','数值','口径'],['新增工作',x.added.length,'本月创建'],['已完成',x.completed.length,'按完成日统计'],['按时完成率',x.ratio,'有截止日期的已完成任务'],['期末逾期',x.overdue.length,'逾期未结'],['凭证张数',x.voucherCount,'按核算主体、期间、字号统计'],['凭证分录',x.vouchers.length,'行数'],['科目余额',x.balances.length,'行数']],widths:[24,20,48]},
  {name:'团队分工',rows:[['经办人','本月完成','期末未结','期末逾期'],...x.perOwner]},
  {name:'凭证汇总',rows:[['核算主体','币种','借方合计','贷方合计','借贷差额'],...x.totals.map(([co,cur,d,c])=>[co,cur,...[d,c,d-c].map(n=>{const s=fmtFen(n).replaceAll(',','');return s.length<16?Number(s):s})])],money:[2,3,4]},
  brief('完成明细',x.completed),brief('逾期明细',x.overdue),
  {name:'未结差异',rows:[['事项','经办人','差异金额','币种','原因'],...x.unresolved.map(t=>[t.title,t.owner,valueCell('book',t.diff),t.currency,t.reason])],widths:[45,20,20,14,55],money:[2]},
  {name:'下月计划',rows:[['计划截止日','任务','经办人','项目'],...x.upcoming.map(t=>[t.due,t.title,t.owner,t.project])],widths:[16,42,16,30]}
 ]
}
function xlsxReport(){exportWorkbook(reportMonth+'-工作月报',reportSheets(calcMonth(reportMonth),$('reportText').value))}

// Monthly review is organized by due date. Future rule occurrences stay separate.
const defaultReminder=()=>({enabled:true,date:25,time:'09:00',seen:'',snooze:''})
let reminder=defaultReminder(),docs=[],checkMonth='',checkTab=0,checkPerson='',checkModule='',vaultSearch='',vaultType='',vaultStar=false
function dueWindow(today,clock,r){
 function slot(m){return m+'-'+pad(Math.min(r.date,Number(monthEnd(m).slice(-2))))}
 const current=slot(today.slice(0,7))
 return current+'T'+r.time<=today+'T'+clock?current:slot(prevMonth(today))
}
function checklist(m,source=data,plan=rules,today=day()){
 const start=m+'-01',all=source.filter(t=>!material(t))
 const due=all.filter(t=>inMonth(t.due,m))
 const pending=due.filter(t=>!t.done)
 const carry=all.filter(t=>!t.done&&t.due&&t.due<start)
 const floating=all.filter(t=>!t.done&&!t.due)
 const compare=(a,b)=>cmpDate(a.due||'9999',b.due||'9999')||cmpDate(a.clock||'24',b.clock||'24')||pri.indexOf(a.priority)-pri.indexOf(b.priority)
 const open=[...carry,...pending].sort(compare)
 const future=m<today.slice(0,7)?[]:planCycles(plan,source,monthEnd(m)).emitted.filter(t=>!material(t)&&inMonth(t.due,m)).sort(compare)
 const behind=t=>t.due<today||t.due===today&&late(t)
 return {due,pending,carry,floating,future,open,done:due.filter(t=>t.done),overdue:pending.filter(behind),lateAll:open.filter(behind)}
}
const checklistTabs=['待处理','本月未完成','以前未完成','已逾期','未设截止日','已完成','待生成','本月全部']
function checklistItems(c){
 return [c.open,c.pending,c.carry,c.lateAll,c.floating,c.done,c.future,c.due]
}
function monthJump(m=day().slice(0,7),tab=0){
 if(typeof linkAnalysisMonth==='function')linkAnalysisMonth()
 if(m<=day().slice(0,7))reportMonth=m
 checkMonth=m;checkTab=tab;checkPerson='';checkModule='';pageSlice=0;page=9;render()
}
function changeCheck(m,tab=0){
 if(!/^20\d\d-(0[1-9]|1[0-2])$/.test(m)){render();return}
 if(typeof linkAnalysisMonth==='function')linkAnalysisMonth()
 if(m<=day().slice(0,7))reportMonth=m
 checkMonth=m;checkTab=tab;pageSlice=0;render()
}
function home15(){
 const m=day().slice(0,7),x=checklist(m)
 const pinned=docs.filter(d=>d.star).slice(0,3)
 return '<div class=home15><div class="row homecheck"><i>'+icon(8)+'</i><div><b>'+Number(m.slice(-2))+' 月工作检查</b><small>本月未完成 '+x.pending.length+' 项　·　以前未完成 '+x.carry.length+' 项　·　未设截止日 '+x.floating.length+' 项'+(x.future.length?'　·　待生成 '+x.future.length+' 项':'')+'</small></div>'+button('查看清单 ›','go(9)','push quick')+'</div>'+
 '<div class="row homedocs"><i>'+icon(3)+'</i><div><b>固定资料库</b><div class="row pins15">'+(pinned.length?pinned.map(d=>button(esc(d.title),'viewDoc('+docs.indexOf(d)+')','flat')).join(''):'<small>收藏常用资料后可在这里直接查阅</small>')+'</div></div>'+button('全部资料 ›','go(10)','push flat')+'</div></div>'
}
function checkedRows(x){
 return checklistItems(x)[checkTab].filter(t=>(!checkPerson||checkPerson===t.owner)&&(!checkModule||checkModule===t.module))
}
function checkView(){
 const x=checklist(checkMonth),r=reminder
 const rows=checkedRows(x)
 const options=(items,chosen,label)=>'<option value="">'+label+'</option>'+opts([...new Set(items.filter(Boolean))],chosen)
 const persons=[...data,...rules].map(t=>t.owner)
 const next=checkMonth<day().slice(0,7)?'（按当前状态）':''
 const nums=[['应完成',x.due.length,7,'本月截止的已建事项'],['已完成',x.done.length,5,'按截止月份归属'],['未完成',x.pending.length,1,'其中逾期 '+x.overdue.length+' 项'],['以前未完成',x.carry.length,2,'不计入本月应完成']]
 return '<div class="row wrap15">'+button('上月','changeCheck(prevMonth(checkMonth))')+
 '<input type=month aria-label="检查月份" value="'+checkMonth+'" min="2000-01" max="2099-12" data-ui-change="changeCheck(this.value)">'+button('下月','changeCheck(prevMonth(checkMonth,1))')+button('回到本月','monthJump()','flat')+
 '<small class=push>'+(r.enabled?'每月 '+r.date+' 日 '+r.time+' 提醒':'已关闭自动提醒')+'</small>'+button('提醒设置','configReminder()','quick')+'</div>'+
 '<div class="row wrap15 deadlineStrip"><small>'+(demo?'示例模式仅供测试，不自动提醒。':r.timed===false?'单项到期提醒已关闭':'单项到期提醒已开启 · 按每条事项的截止日期和时刻提醒')+'</small><button id=deadlineTrial class="push quick" data-ui-click="startTrial()" '+(deadlineTrial?'disabled':'')+'>'+(deadlineTrial?'等待测试弹窗…':'10 秒测试提醒')+'</button></div>'+
 '<div class="metrics14 checknums">'+nums.map(([label,n,i,note])=>'<div><small>'+label+'</small>'+button('<b>'+n+'</b>','changeCheck(checkMonth,'+i+')','flat')+'<small>'+note+'</small></div>').join('')+'</div>'+
 '<div class="panel checklist15"><div class="row wrap15"><h3>'+checkMonth+' 工作清单'+next+'</h3>'+button('导出当前清单','exportChecklist()','push')+'</div>'+
 '<nav class=strip>'+checklistItems(x).map((arr,i)=>button(checklistTabs[i]+' '+arr.length,'changeCheck(checkMonth,'+i+')',i===checkTab?'on':'')).join('')+'</nav>'+
 '<div class="row wrap15"><select aria-label="负责人" data-ui-change="checkPerson=this.value;pageSlice=0;render()">'+options(persons,checkPerson,'全部负责人')+'</select><select aria-label="模块" data-ui-change="checkModule=this.value;pageSlice=0;render()">'+options(mods,checkModule,'全部模块')+'</select><small>筛选后 '+rows.length+' 项</small></div>'+
 '<p class=muted>'+['待处理包含所选月和此前到期、至今未完成的工作。无截止日和待生成计划单列。','仅列出截止日在所选月份、尚未完成的事项。','截止日在所选月之前且至今未完成。','截至现在已经逾期的待处理事项，含以前月份。','未设置截止日期的未完成工作，不限月份。点击标题可补日期。','截止日在所选月且已完成，完成日可在事项详情中查看。','按启用的周期规则预测，生成后才计入应完成数。','已建立且截止日在所选月份的所有工作。'][checkTab]+' 项目进展、会议、笔记和纪要不计入工作量。</p>'+
 (rows.length?slice14(rows).map(t=>checkTab===6?'<div class="row plan15"><b>'+esc(t.title)+'</b><small>'+esc(t.owner)+' · '+esc(t.module)+'</small><span class=push>'+esc(t.due)+'</span>'+button('查看规则','go(6)')+'</div>':taskLine(t)).join('')+pages14(rows):blank('这个范围内没有事项'))+'</div>'
}
function exportChecklist(){
 const rows=checkedRows(checklist(checkMonth))
 if(!rows.length){alert('当前筛选没有可导出的事项。');return}
 exportWorkbook(checkMonth+'-'+checklistTabs[checkTab],[{name:'月度检查',widths:[38,18,20,24,18,15,16,18,16,42],rows:[['工作内容','负责人','模块','项目','截止日期','截止时刻','优先级','状态','完成日期','备注'],...rows.map(t=>[t.title,t.owner,t.module,t.project,t.due,t.clock,t.priority,checkTab===6?'待生成':t.done?'已完成':late(t)?'已逾期':t.status,t.done,t.note])]}])
}
function configReminder(){
 const p=$('memberDialog'),r=reminder
 p.innerHTML='<div class=row><h3 id=memberHeading>提醒设置</h3>'+button('关闭','closeTools()','flat push')+'</div><form id=remForm>'+
 '<label class=full><span><input type=checkbox name=timed '+(r.timed!==false?'checked':'')+'> 单项到期提醒</span></label>'+
 '<small class=full>所有负责人均适用。只有设定截止日期和时刻的未完成事项会在本机弹窗。关闭工作台后下次启动补提醒。</small>'+
 '<label class=full><span><input type=checkbox name=enabled '+(r.enabled?'checked':'')+'> 每月提醒未完成工作</span></label>'+
 '<label>每月几日<input required type=number name=date min=1 max=31 value="'+r.date+'"></label>'+
 '<label>提醒时间<input required type=time name=at value="'+r.time+'"></label>'+
 '<small class=full>按本机时间，短月自动取月末。程序关闭时不运行，下次启动补提醒。有待处理、未设截止日或本月待生成的工作时才会弹出。</small>'+
 button('预览月度提醒','showReminder(true)','quick')+'<button class=primary>保存设置</button></form>'
 $('remForm').onsubmit=e=>{
  e.preventDefault()
  const a=new FormData(e.currentTarget),enable=a.has('enabled'),date=Number(a.get('date')),time=a.get('at')
  const timed=a.has('timed')
  const changed=enable!==r.enabled||date!==r.date||time!==r.time
  if(changed||timed!==(r.timed!==false)){
   reminder={...r,date,time,enabled:enable,timed,...(changed?{seen:'',snooze:''}:{})}
   if(!save())return
  }
  closeTools();render();checkReminder()
 }
 p.showModal()
}
function closeTools(){$('memberDialog').close()}
function reminderDue(today,clock,r=reminder,source=data,plan=rules){
 if(!r.enabled||r.snooze>today||(r.snooze===today&&clock<r.time))return ''
 const slot=dueWindow(today,clock,r)
 if(r.seen>=slot)return ''
 const m=slot.slice(0,7)
 const end=monthEnd(m)
 if(source.some(t=>!material(t)&&!t.done&&(t.due?t.due<=end:!t.created||t.created<=end)))return slot
 if(m===today.slice(0,7)&&plan.length&&planCycles(plan,source,end).emitted.some(t=>!material(t)&&inMonth(t.due,m)))return slot
 return ''
}
// Acknowledgements belong to a saved item's ID and local due minute, not to the monthly report.
function deadlineAt(t){
 if(t.done||t.status==='已完成'||!t.due||!t.clock||!/^([01]\d|2[0-3]):[0-5]\d$/.test(t.clock)||!validDate(t.due))return ''
 return t.due+'T'+t.clock
}
function pruneDeadlineLog(){
 if(!reminder.timedLog?.length)return
 const times=new Map(data.map(t=>[t.id,deadlineAt(t)]))
 reminder.timedLog=reminder.timedLog.filter(x=>x.at===times.get(x.id))
}
function pendingDeadlines(date=day(),clock=new Date().toTimeString().slice(0,5),ms=Date.now(),items=data,r=reminder){
 if(r.timed===false)return []
 const nowKey=date+'T'+clock
 const log=new Map((r.timedLog||[]).map(x=>[x.id,x]))
 return items.filter(t=>{
  const at=deadlineAt(t)
  if(!at||at>nowKey)return false
  const last=log.get(t.id)
  return !last||last.at!==at||last.until>0&&last.until<=ms
 }).sort((a,b)=>cmpDate(deadlineAt(b),deadlineAt(a)))
}
let deadlineTrial=0
function startTrial(){
 if(deadlineTrial)return
 deadlineTrial=Date.now()+10000
 const b=$('deadlineTrial')
 if(b){b.textContent='10 秒后弹窗…';b.disabled=true}
 setTimeout(checkDeadlines,10020)
}
function checkDeadlines(){
 if(typeof document.addEventListener!=='function')return false
 const box=$('deadlineDialog')
 if(box.open)return true
 if(deadlineTrial&&Date.now()>=deadlineTrial){
  deadlineTrial=0
  const b=$('deadlineTrial')
  if(b){b.textContent='10 秒测试提醒';b.disabled=false}
  showDeadlineBox([],true)
  return true
 }
 if(demo)return false
 const rows=pendingDeadlines()
 if(!rows.length)return false
 showDeadlineBox(rows,false)
 return true
}
function showDeadlineBox(rows,trial){
 const p=$('deadlineDialog'),visible=rows.slice(0,20)
 p.batch=visible.map(t=>({id:t.id,at:deadlineAt(t)}))
 p.trial=trial
 const details=visible.map(t=>'<div class="row plan15"><div class=dueItem><b>'+esc(t.title)+'</b><small>'+esc(t.owner||'我')+' · '+esc(t.module)+'</small></div><span class="push danger">'+esc(t.due)+' '+esc(t.clock)+'</span></div>').join('')
 p.innerHTML='<div class=row><i>'+icon(8)+'</i><h3 id=deadlineHeading>'+(trial?'测试提醒已触发':'事项到期提醒')+'</h3></div>'+
 (trial?'<p>工作台可以弹出提醒。此测试没有新建或修改事项。</p>':'<p>有 '+rows.length+' 项工作已到截止时间。'+(rows.length>20?'本次显示最近的 20 项，处理后会继续显示其余事项。':'')+'</p><div class=dueList>'+details+'</div><p class=muted>确认提醒不会改变任务状态，也不会通知其他人。</p>')+
 '<div class="row wrap15 end15">'+(trial?button('关闭','resolveDeadline(false)','primary'):button('10 分钟后再提醒','resolveDeadline(true)')+button(visible.length===1?'已知晓':'以上 '+visible.length+' 项已知晓','resolveDeadline(false)','primary'))+'</div>'
 p.oncancel=e=>{e.preventDefault();resolveDeadline(true)}
 p.showModal()
 try{desk('attention',trial?'test':'deadline')}catch{}
}
function resolveDeadline(later){
 const p=$('deadlineDialog')
 if(!p.open)return
 if(!p.trial){
  const old=reminder.timedLog||[],batch=new Set(p.batch.map(x=>x.id))
  const until=later?Date.now()+600000:0
  reminder.timedLog=[...old.filter(x=>!batch.has(x.id)),...p.batch.map(x=>({...x,until}))]
  if(!save()){p.close();return}
 }
 p.close()
 if(!p.trial&&page===0&&!$('pop').open&&!$('memberDialog').open&&!$('alert15').open)render()
}
function checkReminder(){
 if(checkDeadlines()||demo||typeof document.addEventListener!=='function'||$('pop')?.open||$('memberDialog')?.open||$('alert15')?.open)return
 const slot=reminderDue(day(),new Date().toTimeString().slice(0,5))
 if(slot)showReminder(false,slot)
}
function showReminder(test,slot=day()){
 const m=slot.slice(0,7),x=checklist(m),p=$('alert15')
 const list=x.open.concat(x.floating,x.future.map(t=>({...t,title:t.title+'（待生成）'})))
 p.innerHTML='<div class="row wrap15"><i>'+icon(8)+'</i><h3 id=remTitle>'+m+' 月度工作提醒</h3><small class=push>'+(test?'预览':slot<day()?'补提醒':'今日提醒')+'</small></div>'+
 '<p>本月应完成 '+x.due.length+' 项，已完成 '+x.done.length+' 项。<b>还剩 '+x.pending.length+' 项</b>，其中逾期 '+x.overdue.length+' 项。</p>'+
 '<div class=callout>以前未完成 '+x.carry.length+' 项　·　未设截止日 '+x.floating.length+' 项　·　待生成 '+x.future.length+' 项</div>'+
 (list.slice(0,5).map(t=>'<div class="row plan15"><b>'+esc(t.title)+'</b><small>'+esc(t.owner)+'</small><span class=push>'+dueText(t)+'</span></div>').join('')||blank('当前没有未完成工作'))+
 (list.length>5?'<p>另有 '+(list.length-5)+' 项，进入清单查看。</p>':'')+
 '<div class="row wrap15 end15">'+(test?button($('memberDialog').open?'返回设置':'关闭预览','document.getElementById("alert15").close()','primary'):button('明天再提醒','finishReminder(1)')+button('本次已阅','finishReminder(2)')+button('查看清单','finishReminder(3)','primary'))+'</div>'
 p.slotDate=slot;p.firstTab=x.open.length?0:x.floating.length?4:6
 p.oncancel=test?null:e=>{e.preventDefault();finishReminder(1)}
 p.showModal()
 if(!test)try{desk('attention')}catch{}
}
function finishReminder(op){
 const p=$('alert15')
 if(op===1)reminder.snooze=day(1)
 else{reminder.seen=p.slotDate;reminder.snooze=''}
 if(save()){p.close();if(op===3)monthJump(p.slotDate.slice(0,7),p.firstTab)}
}

const fileTypes15=['pdf','docx','xlsx','pptx','jpg','jpeg','png','webp','txt','csv']
const docGroups=['财务制度','操作手册','常用模板','月结流程','历史报表','岗位职责','其他']
function sampleDocs(){
 return [
 ['月末结账检查清单','月结流程','关账、核对','1. 核对凭证及附件是否齐全。\n2. 比对银行对账单与台账，记录差异原因。\n3. 复核往来款与科目余额，跟进未结事项。\n4. 保存经营分析报表和本月复盘。'],
 ['SAP 导出核对要点','操作手册','SAP、凭证','记录公司代码、期间、账套及币种。\n导出后核对分录行数和借贷合计。\n科目编码保留前导零。'],
 ['团队工作交接记录','岗位职责','分工、交接','负责模块\n交接人及接收人\n当前进度与未结事项\n常用资料位置\n下一次检查日期']
 ].map(([title,category,tags,note],i)=>({title,category,tags,note,id:'demo-doc-'+i,star:i!==2,updated:day(),link:'',filename:'',hash:'',size:0}))
}
function readableSize(n){return n>=1048576?(n/1048576).toFixed(1)+' MB':Math.ceil(n/1024)+' KB'}
function filteredDocs(){
 return docs.map((d,i)=>({d,i})).filter(({d})=>(!vaultStar||d.star)&&(!vaultType||d.category===vaultType)&&normalized([d.title,d.category,d.tags,d.note,d.filename,d.link].join(' ')).includes(normalized(vaultSearch)))
 .sort((a,b)=>Number(b.d.star)-Number(a.d.star)||cmpDate(b.d.updated,a.d.updated))
}
function docFilter(type='',star=false){
 vaultType=type;vaultStar=star;pageSlice=0;render()
}
function findDoc(value){
 vaultSearch=value;pageSlice=0;$('docList').innerHTML=docListHTML()
}
function format15(d){return d.filename?d.filename.split('.').pop().toUpperCase():d.link?'链接':'笔记'}
function fileMark(d){
 const fmt=format15(d),color=['XLSX','CSV'].includes(fmt)?2:fmt==='PDF'?3:fmt==='DOCX'?1:fmt==='链接'?4:0
 return '<i class=fileMark style="'+tone(color)+'">'+esc(fmt)+'</i>'
}
function docListHTML(){
 const items=filteredDocs()
 return '<div class="row wrap15 docSub"><small>共 '+items.length+' 条　·　收藏优先，按更新日期排序</small></div>'+
 (items.length?'<div class=docGrid>'+slice14(items).map(({d,i})=>
 '<div class=docCard><div class=row>'+fileMark(d)+'<div class=docLead><small>'+esc(d.category)+'</small>'+button(esc(d.title),'viewDoc('+i+')','docTitle')+'</div>'+
 button(d.star?'★ 已收藏':'☆ 收藏','toggleDoc('+i+')','push flat star15 '+(d.star?'gold15':''))+'</div>'+
 '<p>'+esc(d.note||d.link||d.filename)+'</p><div class="row wrap15"><small>'+esc(d.tags||'无标签')+'</small></div>'+
 '<div class="row wrap15 action15"><small>'+esc(d.updated)+'</small>'+button('编辑','docEditor('+i+')','push flat')+button('查阅','viewDoc('+i+')','quick')+'</div></div>').join('')+'</div>'+pages14(items):
 blank(docs.length?'没有符合条件的资料，试试其他分类或关键词。':'还没有固定资料。点右上角「添加资料」，可保存文件、链接或文字。'))
}
function vaultView(){
 const groups=[...new Set([...docGroups,...docs.map(d=>d.category)])]
 const stars=docs.filter(d=>d.star).length,total=docs.reduce((sum,d)=>sum+d.size,0)
 return '<div class="panel vault15"><div class="row wrap15">'+
 '<input id=vaultInput type=search aria-label="搜索资料" placeholder="搜索名称、标签、文件名或正文" value="'+esc(vaultSearch)+'" data-ui-input="findDoc(this.value)">'+
 button('全部资料 '+docs.length,'docFilter()' ,!vaultStar&&!vaultType?'on':'')+button('★ 我的收藏 '+stars,'docFilter(\'\',true)',vaultStar?'on':'')+
 '<small class=push>文件占用 '+readableSize(total)+' / 50 MB</small></div>'+
 '<nav class=strip>'+groups.map((g,i)=>button(esc(g)+' '+docs.filter(d=>d.category===g).length,'groupDoc('+i+')',vaultType===g?'on':'')).join('')+'</nav>'+
 '<small>'+(demo?'当前为示例空间，请勿上传真实财务资料。':'文件以副本归档，原件移动后仍可查阅。链接只保存地址。')+'</small></div><div id=docList>'+docListHTML()+'</div>'
}
function groupDoc(i){
 const name=[...new Set([...docGroups,...docs.map(d=>d.category)])][i]
 docFilter(vaultType===name?'':name)
}
function toggleDoc(i){
 docs[i].star=!docs[i].star
 if(save())render()
}
function viewDoc(i){
 const d=docs[i],p=$('memberDialog')
 p.innerHTML='<div class=row>'+fileMark(d)+'<h3 id=memberHeading>'+esc(d.title)+'</h3>'+button('关闭','closeTools()','push flat')+'</div>'+
 '<p class=muted>'+esc([d.category,d.tags,'更新于 '+d.updated].filter(Boolean).join(' · '))+'</p>'+
 (d.note?'<div class=note15>'+esc(d.note)+'</div>':'')+
 (d.filename?'<div class="row wrap15 docFile"><span>'+esc(d.filename)+'　'+readableSize(d.size)+'</span>'+
 (typeof mockData==='undefined'?button('打开文件','openDoc('+i+')','primary'):'')+button('另存副本','saveDocCopy('+i+')','quick')+'</div>':'')+
 (d.link?'<p class=docURL><a rel="noreferrer noopener" target="_blank" href="'+esc(d.link)+'">打开资料链接 ↗　'+esc(d.link)+'</a></p>':'')+
 '<div class="row wrap15 end15">'+button('删除','deleteDoc('+i+')','flat danger')+button(d.star?'取消收藏':'收藏','toggleDoc('+i+');closeTools()','push')+button('编辑资料','docEditor('+i+')','quick')+'</div>'
 if(!p.open)p.showModal()
}
function openDoc(i){try{desk('openDocument',key(),docs[i].id)}catch(e){alert(e.message)}}
async function background(op,k,v){
 if(typeof deskAsync!=='function')return desk(op,k,v)
 const status=$('stamp')
 if(status)status.textContent='正在处理，请稍候…'
 try{return await deskAsync(op,k,v)}finally{if(status&&status.textContent==='正在处理，请稍候…')refresh()}
}
async function saveDocCopy(i){
 const d=docs[i]
 try{
  const bytes=d.payload?Uint8Array.from(atob(d.payload),ch=>ch.charCodeAt(0)):await background('fileBytes',key(),d.id)
  saveFile14(d.filename,bytes,'application/octet-stream')
 }catch(e){alert('无法读取文件。'+e.message)}
}
function manual15(){
 if(demo)return true
 try{desk(typeof window==='undefined'?'manual':'op16');return true}catch(e){alert('备份失败，已取消操作。'+e.message);return false}
}
function deleteDoc(i){
 if(!confirm('从资料库删除「'+docs[i].title+'」？不会改动原文件。'+(demo?'':'删除前会创建备份。'))||!manual15())return
 docs.splice(i,1)
 if(save()){closeTools();docFilter()}
}
async function attach15(d,file){
 if(!file.size||file.size>20*1024*1024)throw Error('请选择非空且不超过 20 MB 的文件。')
 if(!fileTypes15.includes(file.name.split('.').pop().toLowerCase())||!file.name.includes('.')||/[\\/:*?"<>|\x00-\x1f]/.test(file.name))throw Error('不支持这个文件格式或名称。')
 const bytes=new Uint8Array(await file.arrayBuffer())
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
 let binary=''
 for(let n=0;n<bytes.length;n+=16384)binary+=String.fromCharCode(...bytes.subarray(n,n+16384))
 Object.assign(d,{filename:file.name,hash,size:bytes.length,payload:btoa(binary)})
}
function clearImport(){if(importState?.raw&&!confirm("清除当前表格和未提交的修改？"))return;importToken++;importState=null;importMessage='';importFail='';render()}
function dropFile(kind,arg,file){
 if(!file)return
 if(kind==='import'){if(page!==7)go(7);if(page===7)openImport(file);return}
 if(kind==='ao'){const k=Number(arg)||0;if(page!==7){go(7)}if(page!==7)return;aoOpen=true;aoFile(k,file);return}
 if(kind==='doc'){if(!$('memberDialog').open)docEditor();applyDocFile(file);return}
}
function docFileCardHTML(file){
 return '<div class="file-card'+(docDropFail?' error':'')+'"><div class=fc-main><b>✓ 已选文件：'+esc(file.name)+'</b><small>'+prettyBytes(file.size||0)+(docDropFail?' · '+esc(docDropFail):'')+'</small></div>'+button('重新选择','document.getElementById("pick15").click()')+button('清除','clearDocFile()')+'</div>'
}
function applyDocFile(file){
 if(!file)return
 pickedFile15=file;docDropFail=''
 const form=$('docForm')
 if(form&&!form.elements.title.value.trim())form.elements.title.value=file.name.replace(/\.[^.]+$/,'')
 const box=$('docFileCard');if(box)box.innerHTML=docFileCardHTML(file)
}
function clearDocFile(){pickedFile15=null;docDropFail='';const box=$('docFileCard');if(box)box.innerHTML='';const fi=$('pick15');if(fi){try{fi.value=''}catch{}}}
function docEditor(i=-1){
 pickedFile15=null;docDropFail=''
 const old=docs[i],d=old||{title:'',category:vaultType||'财务制度',tags:'',note:'',link:'',filename:'',star:true}
 const p=$('memberDialog'),groups=[...new Set([...docGroups,...docs.map(x=>x.category)])]
 p.innerHTML='<div class=row><h3 id=memberHeading>'+(old?'编辑资料':'添加资料')+'</h3>'+button('关闭','closeTools()','push flat')+'</div>'+
 '<form id=docForm><label class=full>资料名称<input name=title required maxlength=120 value="'+esc(d.title)+'" placeholder="如 月结操作手册"></label>'+
 '<label>分类（可自填）<input required name=category list=groups15 maxlength=40 value="'+esc(d.category)+'"><datalist id=groups15>'+opts(groups)+'</datalist></label>'+
 '<label>标签<input name=tags placeholder="如 银行、月末" value="'+esc(d.tags)+'"></label>'+
 '<label class=full>文字内容或说明<textarea rows=4 name=note placeholder="可直接粘贴常用流程、注意事项或资料摘要">'+esc(d.note)+'</textarea></label>'+
 '<label class=full>资料网址<input name=link type=url placeholder="https://" value="'+esc(d.link)+'"></label>'+
 (d.filename?'<label class=full><span><input type=checkbox name=removeFile> 移除当前文件　'+esc(d.filename)+'</span></label>':'')+
 '<div class="full"><span class="muted">'+(d.filename?'替换文件':'选择本机文件（可拖入）')+'</span><div class="file-drop" data-drop="doc">拖入文件到此处，或点击选择<input type=file id=pick15 accept="'+fileTypes15.map(t=>'.'+t).join(',')+'"></div><div id=docFileCard>'+(pickedFile15?docFileCardHTML(pickedFile15):'')+'</div></div>'+
 '<small class=full>文字、网址或文件至少填一项。每条最多一个文件，支持 PDF、DOCX、XLSX、PPTX、TXT、CSV 及常用图片，单个文件限 20 MB。</small>'+
 '<label class=full><span><input name=star type=checkbox '+(d.star?'checked':'')+'> 加入收藏，在首页快速查阅</span></label>'+
 '<span role=alert class="full danger" id=docError></span><button class="primary full" id=save15>保存资料</button></form>'
 const form=$('docForm')
 const dropZone=p.querySelector?p.querySelector('.file-drop'):null
 if(dropZone)dropZone.addEventListener('click',e=>{if(e.target&&e.target.id==='pick15')return;$('pick15').click()})
 $('pick15').onchange=()=>{const file=$('pick15').files[0];if(file)applyDocFile(file)}
 form.onsubmit=async e=>{
  e.preventDefault()
  const input=new FormData(form),file=pickedFile15||$('pick15').files[0],remove=input.has('removeFile')
  const value=k=>String(input.get(k)||'').trim()
  const item={id:uid(),filename:'',size:0,hash:'',...old,title:value('title'),category:value('category'),tags:value('tags'),link:value('link'),note:value('note'),updated:day(),star:input.has('star')}
  const submit=$('save15'),err=$('docError')
  submit.disabled=true
  try{
   if(!item.title||!item.category)throw Error('请填写资料名称和分类。')
   if(item.link&&(!/^https?:\/\/[^\s]+$/i.test(item.link)||!new URL(item.link).hostname))throw Error('请使用有效的 http 或 https 地址。')
   if(remove){item.filename='';item.hash='';item.size=0;delete item.payload}
   if(file){await attach15(item,file);if(!p.open||form!==$('docForm'))return}
   if(!item.filename&&!item.note&&!item.link)throw Error('请填写文字、网址或选择文件。')
   if(docs.reduce((n,d,j)=>j===i?n:n+d.size,item.size)>50*1024*1024)throw Error('资料文件合计超过 50 MB，请先整理。')
   if(old&&(file||remove)&&!manual15())return
   if(old)docs[i]=item;else docs.unshift(item)
   if(!save())return
   if(typeof mockData==='undefined')delete item.payload
   closeTools();vaultSearch='';docFilter()
  }catch(ex){err.textContent=ex.message}
  finally{submit.disabled=false}
 }
 if(!p.open)p.showModal()
}

const prettyBytes=n=>n>=1073741824?(n/1073741824).toFixed(2)+' GB':n>=1048576?(n/1048576).toFixed(2)+' MB':Math.ceil(n/1024)+' KB'
function storagePanel(){
 const p=$('storage16')
 try{
  const x=desk('stats')
  let paths=null;try{paths=desk('paths')}catch{}
  const pathInfo=paths?'<div class="callout" style="overflow-wrap:anywhere"><b>当前版本 v'+esc(paths.version||deskVersion)+'</b><br>程序目录：'+esc(paths.app||'—')+'<br>数据目录：'+esc(paths.data||'—')+'<br><small>旧快捷方式可在侧栏底部整理。请保留旧数据目录。</small></div>':''
  const warning=x.over?'受保护的恢复点超过自动配额，需调整配额。':x.free<5368709120?'剩余空间不足 5 GB，建议尽快腾出空间。':x.free<10737418240?'剩余空间不足 10 GB，请关注容量。':''
  let upgradeNote=''
  try{const u=desk('upgradeDiff');if(u&&u.diff)upgradeNote='<p class="muted">版本升级基线对比（'+esc(u.from||'legacy')+' → '+esc(u.to)+'）：'+(u.diff.hasChanges?'数量变化 '+u.diff.countChanges+' 项，金额变化 '+u.diff.amountChanges+' 项。':'数量与金额未发现变化。')+'</p>'}catch{}
  p.innerHTML=pathInfo+'<div class="row wrap15"><h3>存储空间 · 试用库</h3>'+button('完整性检查','health16()','push quick')+button('财务对账','reconcile16()','push quick')+'</div>'+upgradeNote+'<div class=metrics14>'+
  [['业务库（含资料）',x.db],['自动快照（去重后）',x.auto],['完整备份',x.full],['磁盘剩余',x.free]].map(([t,n])=>'<div><small>'+t+'</small><b style="font-size:20px">'+prettyBytes(n)+'</b></div>').join('')+'</div>'+
  (warning?'<p class=danger>'+warning+'</p>':'')+
  '<p>自动快照按块压缩，未变化的内容只保留一份。达到配额后优先清理较早的未锁定快照。最新一份、锁定项和完整备份受保护，实际占用可能超过配额。</p>'+
  '<form id=limits16 style="display:flex;flex-wrap:wrap;align-items:end">'+Object.entries({hour:'小时保留数',day:'每日保留数',week:'每周保留数',month:'每月保留数',operation:'操作前保留数',mb:'自动配额 MB'}).map(([k,label])=>'<label>'+label+'<input type=number min=1 max='+(k==='mb'?1048576:500)+' name='+k+' required value='+x.config[k]+' style="width:108px"></label>').join('')+'<button class=primary>预览并保存</button></form><p class=muted>完整备份包含手动、升级前、恢复前及旧版副本，单独计量。快照依赖共享块，请勿单独移动 .snap 或 chunks-v2。跨电脑迁移请导出完整 JSON。</p>'
  $('limits16').onsubmit=e=>{
   e.preventDefault()
   try{
    const cfg=Object.fromEntries([...new FormData(e.currentTarget)].map(([k,n])=>[k,Number(n)]))
    const plan=desk('plan16',cfg)
    const msg='保存策略并立即清理 '+plan.count+' 份自动快照？预计释放 '+prettyBytes(plan.release)+'。'+(plan.over?'受保护内容仍会超出配额。':'')
    if(confirm(msg)&&(plan.count===0||confirm('确定删除上述旧快照？此操作无法撤销。')))desk('apply16',cfg,plan.token)
   }catch(e){alert(e.message)}
   storagePanel();refresh()
  }
 }catch(e){p.textContent='空间检查异常，未清理。'+e.message}
}
async function health16(){
 try{const rec=await background('reconcile'),n=await background('health16');alert('个人库账务、工程关联、财务对账、数据库、归档文件及完整备份校验通过（七项勾稽 '+rec.summary.passedRules+' / '+rec.summary.totalRules+'），已验证 '+n+' 个自动恢复点。')}catch(e){alert('检查失败。'+e.message)}
}
function pin16(name,lock){
 try{desk('pin16',name,lock);refresh();storagePanel()}catch(e){alert(e.message)}
}

function askText(title,label,onOk){
 const modal=document.createElement('dialog');modal.style.cssText='max-width:520px;padding:24px;border:0;border-radius:16px'
 modal.innerHTML='<h2>'+esc(title)+'</h2><form><label>'+esc(label)+'<input type="text" required maxlength="300" style="width:100%"></label><p><button type="button">取消</button> <button class="primary" type="submit">确定</button></p></form>'
 document.body.appendChild(modal);modal.onclose=()=>modal.remove()
 modal.querySelector('button').onclick=()=>modal.close()
 modal.querySelector('form').onsubmit=e=>{e.preventDefault();const val=modal.querySelector('input').value.trim();if(!val)return;try{onOk(val);modal.close()}catch(err){alert(err.message)}}
 modal.showModal()
}
function periodPanel(){
 const p=$('periods16');if(!p)return
 try{
  const list=desk('periods')||[]
  p.innerHTML='<h3>会计期间锁定</h3><p class=muted>锁定期间需先通过财务对账。锁定后，该期间内付款、应付、核销、进度、在建工程、转固、资产及资产变更、手工台账和导入批次的新增、修改、删除都会被阻止。解锁必须填写原因并自动创建备份。</p><form id=lockPeriodForm style="display:flex;gap:8px;flex-wrap:wrap;align-items:end"><label>会计期间<input id=lockPeriodInput type=month required></label><label style="flex:1">锁定原因<input id=lockReasonInput type=text required maxlength=200 placeholder="例如：2026-11 结账完成"></label><button class=primary type=submit>锁定期间</button></form><table><thead><tr><th>期间</th><th>锁定原因</th><th>锁定时间</th><th>操作</th></tr></thead><tbody>'+list.map((r,i)=>'<tr><td>'+esc(r.period)+'</td><td>'+esc(r.reason)+'</td><td>'+esc(new Date(r.stamp).toLocaleString('zh-CN'))+'</td><td><button data-unlock="'+i+'">解锁</button></td></tr>').join('')+'</tbody></table>'
  $('lockPeriodForm').onsubmit=e=>{e.preventDefault();const period=$('lockPeriodInput').value,reason=$('lockReasonInput').value.trim();if(!/^\d{4}-\d{2}$/.test(period)||!reason)return alert('请填写期间和锁定原因');if(!confirm('锁定会计期间 '+period+'？锁定后该期间业务数据不可修改。'))return;try{desk('lockPeriod',period,reason);periodPanel();alert('会计期间 '+period+' 已锁定')}catch(err){alert('锁定失败：'+err.message)}}
  p.querySelectorAll('[data-unlock]').forEach(b=>b.onclick=()=>{const r=list[Number(b.dataset.unlock)];askText('解锁会计期间 '+r.period,'必填：解锁原因',reason=>{desk('unlockPeriod',r.period,reason);periodPanel();alert('已解锁 '+r.period+'，并已创建恢复前备份')})})
 }catch(e){p.textContent='会计期间锁定读取失败：'+e.message}
}
async function reconcile16(){
 try{
  const rec=await background('reconcile')
  const d=rec.discrepancies||[]
  const modal=document.createElement('dialog');modal.style.cssText='max-width:720px;padding:24px;border:0;border-radius:16px'
  modal.innerHTML='<h2>财务对账结果</h2><p>规则通过 '+rec.summary.passedRules+' / '+rec.summary.totalRules+'，错误 '+rec.summary.failedCount+' 项，提示 '+rec.summary.warningCount+' 项。检查时间 '+esc(new Date(rec.checkedAt).toLocaleString('zh-CN'))+'</p><table style="width:100%;table-layout:fixed;overflow-wrap:anywhere;white-space:normal"><thead><tr><th>级别</th><th>规则</th><th>记录</th><th>说明</th></tr></thead><tbody>'+(d.slice(0,40).map(x=>'<tr><td>'+esc(x.severity==='error'?'错误':'提示')+'</td><td>'+esc(x.rule)+'</td><td>'+esc(x.entity+' '+x.recordId)+'</td><td>'+esc(x.message||'')+'</td></tr>').join('')||'<tr><td colspan=4>七项勾稽关系全部通过。</td></tr>')+'</tbody></table><p><button type="button" id=reconcileExport>导出对账结果 JSON</button> <button type="button" class="primary" id=reconcileClose>关闭</button></p>'
  document.body.appendChild(modal);modal.onclose=()=>modal.remove()
  modal.querySelector('#reconcileClose').onclick=()=>modal.close()
  modal.querySelector('#reconcileExport').onclick=()=>saveFile14('财务对账-'+day()+'.json',JSON.stringify(rec,null,2),'application/json')
  modal.showModal()
 }catch(e){alert('对账失败：'+e.message)}
}
const kinds={operation:'操作前',week:'每周',month:'每月',hour:'小时',day:'每日',before:'恢复前',manual:'手动',upgrade:'升级前'}
function refresh(){
 try{
 const {items,problem}=desk('info')
 $('stamp').textContent=problem?'备份失败 · '+problem:items.length?'最近备份 '+new Date(items[0].time).toLocaleString('zh-CN'):'等待首次备份'
 $('stamp').className='push '+(problem?'danger':'')
 if(page===5&&$('copies'))$('copies').innerHTML=items.map((r,i)=>'<tr><td>'+kinds[r.type]+'</td><td>'+new Date(r.time).toLocaleString('zh-CN')+'</td><td><button id="restore'+i+'">恢复此版本</button>'+(r.name.endsWith('.snap')?button(r.locked?'解除锁定':'锁定','pin16('+JSON.stringify(r.name)+','+(!r.locked)+')','flat'):'')+'</td></tr>').join('')
 if(page===5&&$('copies'))items.forEach((r,i)=>$('restore'+i).onclick=()=>recover('restore',r.name))
 }catch(e){$('stamp').textContent='无法读取备份：'+e.message}
}
async function recover(op,value,file){
 let plan
 try{plan=await background('preview',value,op);if(demo||page!==5)return}catch(e){alert('恢复预检未通过：'+e.message);return}
 const modal=document.createElement('dialog')
 modal.style.cssText='max-width:620px;padding:24px;border:0;border-radius:16px'
 const warning=plan.losses?.length?'<p style="color:#b42318"><strong>以下工程数据将全部清空：</strong>'+esc(plan.losses.join('、'))+'</p><label><input type="checkbox" required>我确认清空上述数据，仅保留备份中的内容</label>':''
 const bd=plan.baselineDiff,base=bd?.hasChanges?'<p><strong>基线对比</strong></p><p class=muted>记录数变化 '+bd.countChanges.length+' 项，金额变化 '+bd.amountChanges.length+' 项。</p><table style="table-layout:fixed;width:100%;overflow-wrap:anywhere;white-space:normal"><thead><tr><th>指标</th><th>当前</th><th>恢复后</th><th>变化</th></tr></thead><tbody>'+bd.changes.slice(0,24).map(x=>'<tr><td>'+esc(x.label)+'</td><td>'+esc(String(x.before))+'</td><td>'+esc(String(x.after))+'</td><td>'+esc(String(x.delta))+'</td></tr>').join('')+'</tbody></table>'+(bd.changes.length>24?'<p class=muted>其余 '+(bd.changes.length-24)+' 项变化已省略。</p>':''):'<p class=muted>基线对比：数量、金额与余额未发现变化。</p>'
 modal.innerHTML='<h2>恢复前复核</h2><p>来源：'+esc(file||value)+'</p><p>当前：'+esc(plan.before)+'</p><p>恢复后：'+esc(plan.after)+'</p>'+base+'<p>将先创建备份，再替换个人库全部业务数据，保留本机历史。'+(op==='restore'?'本机快照不回滚操作日志。':plan.logs?'来源日志 '+plan.logs+' 条，将去重并标注迁入。':'旧文件不含历史日志。')+'</p><form>'+warning+'<input type="text" required maxlength="300" placeholder="必填：恢复原因" style="width:100%"><p><button type="button">取消</button> <button class="primary" type="submit">确认恢复</button></p></form>'
 document.body.appendChild(modal)
 modal.onclose=()=>modal.remove()
 modal.querySelector('button').onclick=()=>modal.close()
 modal.querySelector('form').onsubmit=e=>{
  e.preventDefault()
  const reason=modal.querySelector('input[type=text]').value.trim()
  if(!reason)return alert('请填写恢复原因')
  try{desk(op,value,{file,reason,hash:plan.hash,currentHash:plan.currentHash});modal.close();load();generateCycles(true);render();refresh();alert('恢复成功，共 '+data.length+' 条事项')}catch(e){if(e.message.includes('预检')||e.message.includes('已变化'))modal.close();alert('恢复失败：'+e.message)}
 }
 modal.showModal()
}
function backup(){
 $('app').innerHTML+='<br><div class=panel><h3>个人数据库 · SQLite</h3><p>事项、人员、项目、草稿、周期规则、导入数据、月报、工程台账、提醒设置和固定资料均保存在本机。完整 JSON 包含个人库历史日志及本版起删除或改写的导入批次明细，请在授权范围内妥善保管。归档文件包含在快照及 JSON 备份中，网址仅保存链接。运行期间自动创建小时、每日、每周和每月恢复点。关机后下次启动补做当前快照。手动及恢复前备份不会自动清理。</p>'+(demo?'<p>请返回个人模式管理备份。</p>':'<nav><button class=primary id=manual>立即备份</button><button id=folder>打开备份目录</button><button id=exportJson>导出 JSON</button><button id=importJson>导入 JSON</button><input hidden id=file type=file accept=".json"></nav><p>请定期把 JSON 另存到安全的其他磁盘。导入会替换个人数据。</p><table><thead><tr><th>备份类型</th><th>备份时间</th><th>操作</th></tr></thead><tbody id=copies></tbody></table>')+'</div>'
 if(demo)return
 $('app').innerHTML+='<div id=periods16 class="panel section14"></div><div id=storage16 class="panel section14"></div>';storagePanel();periodPanel()
 $('manual').onclick=async()=>{try{await background('manual');refresh();storagePanel()}catch(e){alert('备份失败：'+e.message)}}
 $('folder').onclick=()=>desk('folder')
 $('exportJson').onclick=async()=>{try{if(await background('exportLocal'))alert('个人库 JSON 已写入并校验');refresh()}catch(e){alert('导出失败。'+e.message)}}
 $('importJson').onclick=()=>$('file').click()
 $('file').onchange=async e=>{
 try{
 const v=JSON.parse(await e.target.files[0].text())
 if(!Array.isArray(v.data)||!v.data.every(r=>mods.includes(r.module))||v.draft&&!mods.includes(v.draft.module))throw Error()
 recover('import',JSON.stringify(v),e.target.files[0].name)
 }catch{alert('请选择旧版工作台导出的完整 JSON 备份')}finally{e.target.value=''}
 }
 refresh()
}
load();$('saved').textContent='SQLite 已连接';generateCycles(true);render();refresh();checkReminder();setInterval(refresh,60000)
setInterval(schedulePulse,5000)
if(typeof document.addEventListener==='function')document.addEventListener('visibilitychange',schedulePulse)
if(typeof window!=='undefined')window.addEventListener('focus',()=>setTimeout(schedulePulse,100))
