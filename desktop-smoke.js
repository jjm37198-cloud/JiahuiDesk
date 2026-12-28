(async()=>{
   if(demo||key()!=='deskV1'||document.getElementById('mode')||typeof switchMode!=='undefined')throw Error('正式版启动库或入口异常')
   await fusionCheck()
   {
    const line=['220201','核验供应商','AOA','2024-02-29','设备','001','0','0','25','25','贷','25','25']
    const mapped=aoMapDialog([{number:1,cells:line.map(text=>({text}))}],1,{name:'无表头.xlsx'})
    const dialog=document.querySelector('#aoFrom').closest('dialog')
    dialog.querySelector('#aoFrom').value='2024-01'
    dialog.querySelector('#aoTo').value='2026-11'
    const submit=dialog.querySelector('button.primary')
    submit.click()
    if(!dialog.open||!dialog.querySelector('[role=alert]').textContent)throw Error('无表头未确认仍通过')
    for(const [n,key] of ['5','9','8','date','10','13','15','16','17','18','19','20','21'].entries())
     dialog.querySelector('#aoCol'+key).value=String(n)
    dialog.querySelector('#aoChecked').checked=true
    submit.click()
    if(dialog.open)throw Error(dialog.querySelector('[role=alert]').textContent)
    if((await mapped).records[0].date!=='2024-02-29')throw Error('跨年日期识别失败')
   }
   if(document.getElementById('versionBadge').textContent!=='v'+desk('paths').version)throw Error('版本显示不一致')
   document.querySelector('#nimport').click()
   for(const target of ['center','ao','7']){
    const tab=Array.from(document.querySelectorAll('#sectionNav button')).find(b=>b.getAttribute('data-ui-click')==="jump('"+target+"')")
    if(!tab)throw Error('导入页签缺失 '+target)
    tab.click()
    if(fusionActiveKey()!==target)throw Error('导入导航失败 '+target)
   }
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
   go(5)
   if(!document.body.innerText.includes('立即备份')||JSON.parse(window.desk('read','deskV1')).data[0].status!=='已完成')return false
   jump('7')
   const pick=document.getElementById('importFile'),transfer=new DataTransfer()
   transfer.items.add(new File(['标题,负责人\n界面验收,我'],'验收.csv',{type:'text/csv'}))
   pick.files=transfer.files
   pick.dispatchEvent(new Event('change',{bubbles:true}))
   for(let i=0;i<150&&!importState?.info;i++)await new Promise(r=>setTimeout(r,20))
   if(importState?.info?.ok.length!==1||!document.body.innerText.includes('验收.csv'))throw Error('CSV 预览失败：'+importMessage)
   return true
})()
