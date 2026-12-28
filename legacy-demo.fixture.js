function legacyTestSpace(){return desk('read','personal')!=='1'}
const seed=()=>['审核本月费用报销凭证','核对应收账款明细与总账','整理 SAP 蓝图评审会议纪要','汇总各部门费用台账','编制月度经营分析报表','检查固定资产盘点表','确认 SAP 科目映射关系','分享月末结账检查清单','归档银行回单','复核上月结账凭证','完成项目阶段验收','更新团队分工表'].map((title,i)=>({id:'s'+i,title,module:mods[[0,2,8,1,3,11,7,12,1,0,9,13][i]],project:[2,6,10].includes(i)?'SAP项目':i===5?'资产盘点':'月度结账',owner:['我','林悦','陈明','我'][i%4],due:day([-1,0,0,1,2,3,4,6,-1,-2,-3,-4][i]),priority:pri[[0,0,1,1,0,2,1,2][i]??1],status:states[i>=8?2:i%2],done:i>=8?day(7-i):'',created:day(-7),history:''}))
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
function switchMode(){
 if(typeof window!=='undefined'&&window.hasEngineeringModal?.()){alert('请先保存或关闭工程窗口');return}
 if(!allowLeave()||(pendingImport()&&!confirm('切换工作库将清除未提交的导入，仍要切换？')))return
 if(!write('personal',demo?'1':'0'))return;demo=!demo;page=0;f={focus:0};load();generateCycles(true);render();checkReminder()}
function sampleDocs(){
 return [
 ['月末结账检查清单','月结流程','关账、核对','1. 核对凭证及附件是否齐全。\n2. 比对银行对账单与台账，记录差异原因。\n3. 复核往来款与科目余额，跟进未结事项。\n4. 保存经营分析报表和本月复盘。'],
 ['SAP 导出核对要点','操作手册','SAP、凭证','记录公司代码、期间、账套及币种。\n导出后核对分录行数和借贷合计。\n科目编码保留前导零。'],
 ['团队工作交接记录','岗位职责','分工、交接','负责模块\n交接人及接收人\n当前进度与未结事项\n常用资料位置\n下一次检查日期']
 ].map(([title,category,tags,note],i)=>({title,category,tags,note,id:'demo-doc-'+i,star:i!==2,updated:day(),link:'',filename:'',hash:'',size:0}))
}
