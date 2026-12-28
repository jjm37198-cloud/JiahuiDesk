const Angola=(()=>{
const templates=[[["","","","","","","","","","","","","","","","","","","","","","","","","","","","页号： 1/1"],["","","","","","","","","","","","","发生额及余额表","","",""],["","","","","","","","","","","","","","期间： 2026-01～2026-11","","","","","","","","","","","","","","本币名称：宽扎"],["","会计科目末级","","原币","","","客户","","供应商","","银行","","银行账号","","在建工程项目","","机器设备项目","","期初余额","","","本期借方","","本期贷方","","期末余额","",""],["","编码","名称","编码","","名称","编码","名称","编码","名称","编码","名称","编码","名称","编码","名称","编码","名称","方向","原币","本币","原币","本币","原币","本币","方向","原币","本币"]],[["","","","","","","","","","","","","","","","","","","","","","页号： 1/1"],["","","","","","","","","","明细账","","","","",""],["","","","","","","","","","","原币名称：宽扎",""],["","","","","","","","","","","期间: 2026-01～2026-11","","",""],["","","","","","","","","","","","","","","","","","","","","","本币名称:宽扎"],["","2026年","","会计科目1级","","会计科目末级","","原币","","供应商","摘要","凭证类型","","凭证号","单价","借方","","贷方","","余额","",""],["","月","日","编码","名称","编码","名称","编码","名称","名称","","","","","","原币","本币","原币","本币","方向","原币","本币"]]]
const currencies=[['美元','USD','C009'],['人民币','CNY','RMB','C001'],['欧元','EUR','C005'],['宽扎','AOA','宽扎币','安哥拉宽扎','KZ','C019']]
function money(s){
 if(!s)return 0n
 const m=/^([+-]?)(\d{1,30}|\d{1,3}(?:,\d{3}){1,9})(?:\.(\d{1,10}))?$/.exec(s)
 if(!m)throw Error('金额格式错误或超过 10 位小数 '+s)
 return BigInt(m[1]+m[2].replaceAll(',','')+(m[3]||'').padEnd(10,'0'))
}
function fmt(n){let v=(n<0n?-n:n).toString().padStart(11,'0');return (n<0n?'-':'')+v.slice(0,-10)+'.'+v.slice(-10).replace(/0+$/,'').padEnd(2,'0')}
const manualFields=[
 {1:'末级科目编码',2:'科目名称',5:'币种',10:'供应商名称',18:'期初方向',19:'期初原币',20:'期初宽扎',21:'借方原币',22:'借方宽扎',23:'贷方原币',24:'贷方宽扎',25:'期末方向',26:'期末原币',27:'期末宽扎'},
 {5:'末级科目编码',6:'科目名称',8:'币种',9:'供应商名称',10:'摘要（含期初标识）',11:'凭证类型',13:'凭证号',15:'借方原币',16:'借方宽扎',17:'贷方原币',18:'贷方宽扎',19:'余额方向',20:'余额原币',21:'余额宽扎',date:'完整日期',year:'年',month:'月',day:'日'}
]
const isOpening=s=>/^(期初余额|年初余额|上年结转|期初|年初结转)$/.test(s)
const startOf=b=>b.start===undefined?b.end.slice(0,4)+'-01':b.start
function range(start,end){
 if(![start,end].every(x=>typeof x==='string'&&/^(19|20|21)\d\d-(0[1-9]|1[012])$/.test(x))||start>end)throw Error('请核对报表起止月，格式 YYYY-MM')
}
function checkMap(k,m){
 const cols=new Set()
 for(const j of Object.keys(manualFields[k])){
  const n=m[j]
  if(n==null&&(['date','year','month','day','11'].includes(j)||j===(k?'6':'2')))continue
  if(!Number.isInteger(n)||n<0||n>=512)throw Error('请指定列：'+manualFields[k][j])
  if(cols.has(n))throw Error('同一列不能重复指定，请复核')
  cols.add(n)
 }
 if(k&&(m.date!=null?[m.year,m.month,m.day].some(n=>n!=null):m.month==null||m.day==null))
  throw Error('日期请选择完整日期一列，或分别指定年月日')
}
function manualRow(raw,k,opt){
 const m=opt.columns,r=Array(k?22:28).fill('')
 for(const j of Object.keys(manualFields[k]))if(/^\d+$/.test(j))r[j]=raw[m[j]]||''
 if(!/^\d/.test(r[k?5:1]))throw Error('请核对科目编码列，汇总行请在副本中单独处理')
 if(k){
  let y='',mo='',d=''
  if(m.date!=null){
   let text=raw[m.date]||''
   if(/^\d{4,5}$/.test(text)){
    const W=typeof WorkbookIO!=='undefined'?WorkbookIO:require('./workbook.js')
    text=W.excelDate(Number(text),opt.date1904===true)
    if(!text)throw Error('Excel 日期无效')
   }
   const match=/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(text)
   if(text&&!match)throw Error('完整日期请转为 YYYY-MM-DD 文本')
   if(match)[,y,mo,d]=match
  }else{
   y=raw[m.year]||'';mo=raw[m.month]||'';d=raw[m.day]||''
   if(m.year!=null&&!y&&!isOpening(r[10]))throw Error('已选年份列存在空值，请人工复核')
   if(!y&&m.year==null&&opt.start.slice(0,4)===opt.end.slice(0,4))y=opt.start.slice(0,4)
  }
  r[0]=y;r[1]=mo;r[2]=d
 }
 return r
}
function sourceDate(r,start,end){
 const year=r[0]||(start.slice(0,4)===end.slice(0,4)?start.slice(0,4):'')
 if(!/^\d{4}$/.test(year))throw Error('跨年明细缺少明确年份，请提供完整日期或年、月、日列')
 const date=year+'-'+String(r[1]).padStart(2,'0')+'-'+String(r[2]).padStart(2,'0')
 const d=new Date(date+'T00:00:00Z')
 if(isNaN(d)||d.toISOString().slice(0,10)!==date||date.slice(0,7)<start||date.slice(0,7)>end)throw Error('日期无效或超出期间')
 return date
}
function carryYear(raw,start,end){
 if(!isOpening(raw[10])||!raw[0])return ''
 const y=raw[0]
 if(!/^\d{4}$/.test(y)||y<start.slice(0,4)||y>end.slice(0,4))throw Error('结转年份无效或超出期间')
 return y>start.slice(0,4)?y:''
}
// Only allocate credits whose original dates are known. No inferred settlement order.
const bands=['1年以内','1–2年','2–3年','3–4年','4–5年','5年及以上','账龄待核实']
function datedCredits(records,end){
 const map=new Map()
 for(const r of records){
  if(!/^2202/.test(r.code)||r.carry)continue
  const id=JSON.stringify([r.code,r.vendor,r.currency])
  let a=map.get(id)
  if(!a){a=Array(bands.length).fill(0n);map.set(id,a)}
  const outstanding=-money(r.close),credit=money(r.cr)
  if(outstanding<=0n){a.fill(0n);continue}
  if(r.age||!r.date||money(r.dr)!==0n||credit<0n||a.reduce((x,y)=>x+y,0n)+credit!==outstanding){
   a.fill(0n);a[bands.length-1]=outstanding
   continue
  }
  const years=Number(end.slice(0,4))-Number(r.date.slice(0,4))-(r.date.slice(5,7)>end.slice(5)?1:0)
  a[Math.min(5,Math.max(0,years))]+=credit
 }
 return map
}
// U9 monthly reports have two header rows and a variable left print margin.
const u9Head=[
 ['会计科目1级','','会计科目末级','','原币','','供应商','会计年度','会计期间','','摘要','凭证类型','凭证号','单价','借方','','贷方','','余额','',''],
 ['编码','名称','编码','名称','编码','名称','名称','','','','','','','','原币','本币','原币','本币','方向','原币','本币']
]
function layoutOf(raw,ix,k){
 const header=raw[ix],monthly=k&&header.includes('会计年度')&&header.includes('会计期间')
 if(k&&!monthly)return null
 const offset=header.indexOf(monthly?'会计科目1级':'会计科目末级')
 const expected=monthly?u9Head:templates[0].slice(-2).map(r=>r.slice(1))
 if(offset<0||header.slice(0,offset).some(Boolean))throw Error('请核对 U9 报表左侧列')
 for(const [j,row] of expected.entries()){
  const line=raw[ix+j]||[]
  if(line.slice(0,offset).some(Boolean)||line.slice(offset+row.length).some(Boolean))throw Error('U9 表头存在未识别列，请人工复核')
  row.forEach((name,i)=>{
   if((line[offset+i]||'').replace(/\s/g,'')!==name)throw Error('U9 表头第 '+(offset+i+1)+' 列应为 '+(name||'空列'))
  })
 }
 return {offset,monthly:!!monthly}
}
function u9Row(original,k,layout){
 const {offset,monthly}=layout
 if(!Number.isInteger(offset)||offset<0||offset>511||monthly!==!!k||!Array.isArray(original))throw Error('U9 原始列信息无效')
 const a=original.slice(offset)
 if(original.slice(0,offset).some(Boolean)||a.slice(k?21:27).some(Boolean))throw Error('存在未识别的数据列，请复核')
 if(!k)return ['',...a]
 if(a[9])throw Error('会计期间后存在未知列，请复核')
 return [a[7]||'',a[8]||'','',...a.slice(0,7),a[10]||'',a[11]||'','',...a.slice(12)]
}
function u9Skip(r,k,parents){
 if(k){
  if(/^(核算单位|账簿)[:：]/.test((r[3]||'').replace(/\s/g,''))&&r.filter(Boolean).length===1)return true
  if(/^(当前合计|当前累计|本期合计|本年累计|本月合计|本页合计|合计|总计|小计)$/.test(r[10])&&!r[13]&&!r[11]&&!r[9])return true
 }else if(parents.has(r[1])&&!r[9]&&!r[10]&&!r[3]&&!r[5])return true
 return false
}
function monthDate(r,start,end){
 const value=r[0]+'-'+String(r[1]).padStart(2,'0')
 if(!/^\d{4}-(0[1-9]|1[012])$/.test(value)||value<start||value>end)throw Error('会计年度或会计期间无效、超出报表范围')
 return value
}
function parse(rows,k,manual){
 const raw=rows.map(r=>Array.from(r.cells,c=>c?.text||''))
 const ix=raw.findIndex(r=>r.includes('会计科目末级')&&r.includes('原币'))
 let start,end,first,layout
 if(manual){
  if(ix>=0)throw Error('检测到 U9 表头，请按标准双表导入')
  if(manual.base!=='AOA'||manual.confirmed!==true)throw Error('请人工复核列、期间和本位币')
  ;({start,end}=manual);range(start,end);checkMap(k,manual.columns);first=0
  if(k&&start.slice(0,4)!==end.slice(0,4)&&manual.columns.date==null&&manual.columns.year==null)throw Error('跨年明细须指定年份列或完整日期')
 }else{
  if(ix<0)throw Error('首表未识别到表头，无表头文件请单独选择并人工指定列')
  const meta=raw.slice(0,ix).flat().join(' ').replace(/\s/g,'')
  const period=meta.match(/期间[:：](\d{4}-\d\d)[～~至—-](\d{4}-\d\d)/)
  if(!meta.includes(k?'明细账':'发生额及余额表'))throw Error('第一张工作表未识别到'+(k?'明细账':'发生额及余额表'))
  if(!period)throw Error('无法识别报表期间，请核对起止月')
  ;[,start,end]=period;range(start,end)
  if(!/本币名称[:：](宽扎|AOA)/i.test(meta))throw Error('本币名称须为宽扎或 AOA')
  const head=templates[k].slice(-2)
  layout=layoutOf(raw,ix,k)
  if(!layout)for(let j=0;j<2;j++)head[j].forEach((s,i)=>{
   const v=(raw[ix+j]?.[i]||'').replace(/\s/g,'')
   if(k&&!j&&i===1&&s==='2026年'&&start.slice(0,4)!==end.slice(0,4)&&['',end.slice(0,4)+'年'].includes(v))return
   if((k&&!j&&i===0&&v==='年')||(k&&j&&i===0&&v==='年'))return
   if(v!==s.replace('2026年',start.slice(0,4)+'年'))throw Error('表头第 '+(i+1)+' 列应为 '+(s||'空列'))
  })
  first=ix+2
 }
 if(rows.length-first>50000)throw Error('数据超过 5 万行')
 const parents=new Set()
 if(layout&&!k)for(const row of raw.slice(first)){
  const code=row[layout.offset]||''
  if(/^(1123|2202|2241)\d/.test(code))parents.add(code.slice(0,4))
 }
 let records=[],skipped=0
 for(let p=first;p<rows.length;p++){
 const line=String(rows[p].number)
 try{
 const r=manual?manualRow(raw[p],k,manual):layout?u9Row(raw[p],k,layout):raw[p]
 if(rows[p].cells.some(c=>c?.error||c?.formula))throw Error('请先将公式或错误单元格转成有效数值')
 const code=r[k?5:1],vendor=r[k?9:10]||'',summary=k?r[10]||'':''
 if(layout&&u9Skip(r,k,parents)){skipped++;continue}
 if(!manual&&!layout&&[r[1],r[2],summary].some(x=>/^(?:本月合计|本年累计|本期合计|本页合计|合计|总计|小计)$/.test(x))&&(!code||!k&&!/^\d/.test(code)||k&&!r[13])){skipped++;continue}
 if(manual&&!/^(2202|2241|1123)/.test(code))throw Error('无表头文件仅接受 2202、2241、1123，请先筛选并复核')
 if(!code)throw Error('缺少末级科目编码')
 if(!/^(2202|2241|1123)/.test(code)&&!(k&&/^(2202|2241|1123)$/.test(r[3]))){skipped++;continue}
 if(!vendor)throw Error('缺少供应商名称，请检查是否使用了脱敏副本')
 if((manual||layout)&&k&&!isOpening(summary)&&!r[13])throw Error('明细缺少凭证号，请人工复核')
 const cur=[r[k?8:5],r[k?7:3]].map(x=>currencies.find(a=>a.includes(x?.toUpperCase()))?.[1])
 if([r[k?8:5],r[k?7:3]].some((v,i)=>v&&!cur[i]))throw Error('币种编码或名称未识别，请人工复核：'+[r[k?7:3],r[k?8:5]].join(' / '))
 if(!cur.some(Boolean)||cur[0]&&cur[1]&&cur[0]!==cur[1])throw Error('原币不支持或编码与名称冲突')
 const opening=k&&isOpening(summary)
 const date=k&&!opening?(layout?monthDate:sourceDate)(r,start,end):''
 const rec={period:end,code,account:r[k?6:2]||'',vendor,currency:cur[0]||cur[1],line,summary,date,voucher:k?r[13]||'':'',type:k?r[11]||'':'',source:JSON.stringify(r)}
 if(opening){
  const y=carryYear(r,start,end)
  if(y)rec.carry=y
 }
 if(manual||layout)rec.original=JSON.stringify(raw[p])
 function balance(i,key){
 const dir=r[i],a=money(r[i+1]),b=money(r[i+2])
 if(!['借','贷','平'].includes(dir)||dir==='平'&&(a||b))throw Error('余额方向须为借、贷、平，平的金额须为零')
 if(a<0n||b<0n)throw Error('余额为负，请确认方向与符号')
 rec[key+'Dir']=dir
 rec[key]=fmt(dir==='贷'?-a:a);rec[key+'Base']=fmt(dir==='贷'?-b:b)
 }
 balance(k?19:25,'close')
 if(!k)balance(18,'open')
 if(!r.slice(k?15:19,k?22:28).some(s=>s&&s!=='平'&&s!=='借'&&s!=='贷'))throw Error('金额全空')
 for(const [j,key] of ['dr','drBase','cr','crBase'].entries())rec[key]=fmt(money(r[(k?15:21)+j]))
 if(opening){if(['dr','cr','drBase','crBase'].some(x=>money(rec[x])))throw Error('期初行存在发生额');rec.age=rec.carry?'年度结转':'账龄待确认'}
 records.push(rec)
 }catch(e){throw Error('第 '+line+' 行 · '+e.message)}
 }
 if(!records.length)throw Error('未找到 2202、2241、1123 的有效记录，请检查是否为空模板')
 return {records,start,end,skipped,...(manual?{manual}:layout?{layout}:{})}
}
function review(t,i){
 const issues=[]
 const raw=t.source?JSON.parse(t.source):null
 if(!currencies.some(a=>a[1]===t.currency))issues.push('币种未知')
 if(raw){
  if(t.original&&['借','贷'].includes(raw[i?19:25])&&(!raw[i?20:26]||!raw[i?21:27]))issues.push('余额金额缺失，请核实原币和本币，零值请明确填 0')
  for(const j of i?[7,8]:[3,5])if(raw[j]&&!currencies.some(a=>a[1]===t.currency&&a.includes(String(raw[j]).toUpperCase())))issues.push('源币种待复核')
 }
 for(const [k,j] of (i?[['dr',15],['cr',17],['close',20]]:[['open',19],['dr',21],['cr',23],['close',26]])){
  const x=money(t[k]),y=money(t[k+'Base'])
  if(t.currency==='AOA'&&x!==y)issues.push('宽扎原本币不符')
  if((!x)!==(!y))issues.push('单边金额待复核')
  if(['open','close'].includes(k)&&t[k+'Dir']!==(x<0n||y<0n?'贷':x||y?'借':'平')&&(x||y||t[k+'Dir']==null))issues.push('余额方向待核')

 }
 return [...new Set(issues)]
}
function reconcile(b,l,exceptions=[]){
 const seenKeys=new Map()

 const groups=new Map()
 for(const [i,list] of [b,l].entries())for(const t of list)for(const suffix of ['','Base']){
 const id=[t.code,t.vendor,t.currency,suffix?'本币 AOA':'原币'],key=JSON.stringify(id)
 if(!groups.has(key))groups.set(key,{id,v:Array(8).fill(0n),seen:[false,false],hasOpening:false,running:0n,started:false,date:'',faults:0})
 const a=groups.get(key),v=a.v;a.seen[i]=true
 if(!suffix){
  const dup=JSON.stringify([i,t.code,t.vendor,t.currency,t.carry||'',t.date,t.type,t.voucher,t.summary,t.open,t.openBase,t.dr,t.drBase,t.cr,t.crBase,...(i?[]:[t.close,t.closeBase])])
  const reasons=review(t,i)
  if(seenKeys.has(dup))reasons.push('疑似重复，另见第'+seenKeys.get(dup)+'行')
  else seenKeys.set(dup,t.line)
  if(reasons.length){
   const msg=(i?'明细':'余额')+'第'+t.line+'行 '+reasons.join('/')
   a.flags??=new Set();if(a.flags.size<5)a.flags.add(msg)
   exceptions.push([t.line,t.date,t.voucher,...id,msg,'','','','','',''])
  }
 }
 if(!i){v[0]+=money(t['open'+suffix]);v[3]+=money(t['close'+suffix])}
 if(i){
  const actual=money(t['close'+suffix]),debit=money(t['dr'+suffix]),credit=money(t['cr'+suffix])
  const previous=a.running
  let reason='',expected=previous+debit-credit
  if(t.carry){
   const jan=t.carry+'-01'
   if(a.date&&a.date.slice(0,7)>=jan||a.lastCarry===t.carry)reason='年度结转顺序错误或重复'
   if(actual!==previous)reason='年度结转与上期余额不符'
   a.lastCarry=t.carry
   a.date=jan
  }else if(t.age){
   if(a.started||a.hasOpening)reason=a.started?'交易后出现期初':'重复期初'
   expected=v[0]
   if(actual!==expected&&!reason)reason='期初不符'
   v[4]+=actual;a.hasOpening=true
  }else{
   if(!a.started&&!a.hasOpening&&v[0]!==0n){expected+=v[0];reason='缺明细期初'}
   if(a.date&&t.date<a.date)reason='日期逆序'
   a.date=t.date;a.started=true
  }
  if(actual!==expected||reason){
   a.faults++
   exceptions.push([t.line,t.date,t.voucher,...id,reason||'滚动余额不符',fmt(previous),fmt(debit),fmt(credit),fmt(expected),fmt(actual),fmt(actual-expected)])
  }
  a.running=actual
 }
 v[1+i*4]+=money(t['dr'+suffix]);v[2+i*4]+=money(t['cr'+suffix])
 }
 return Array.from(groups.values(),({id,v,seen,hasOpening,faults,running,flags})=>{
 const [o,d,c,e,x,y,z]=v,issues=[]
 if(!seen.every(Boolean))issues.push('缺一张表')
 if(o+d-c!==e)issues.push('余额不平')
 if(o!==x||o&&!hasOpening)issues.push('期初待核')
 if(d!==y||c!==z)issues.push('发生额不符')
 if(faults)issues.push('逐行异常 '+faults+' 处')
 if(seen.every(Boolean)&&running!==e)issues.push('明细期末不符')
 if(flags)issues.push(...flags)
 return [...id,issues.join('、')||'一致',...[o,d,c,e,x,y,z,d-y,c-z].map(fmt)]
 })
}
function sample(){return templates.map((h,k)=>({name:k?'明细账':'发生额及余额表',rows:[...h,...currencies.map(([name,code],i)=>{
 const r=Array(k?22:28).fill(''),n=[100,200,0,400][i],b=[90000,24000,0,400][i],dir=['借','贷','平','借'][i]
 r[k?5:1]='220201';r[k?9:10]='练习供应商'+(i+1);r[k?7:3]=code;r[k?8:5]=name
 if(k){r[1]=11;r[2]=1;r[10]='测试';r[13]='001'}else r[18]='平'
 r.splice(k?15:21,7,...(i===1?[0,0,n,b]:[n,b,0,0]),dir,n,b)
 return r
 })]}))}
function verify(t,i){
 const raw=JSON.parse(t.source)
 if(!Array.isArray(raw))throw Error('缺少原始行')
 for(const [k,j] of (i?[['dr',15],['cr',17],['close',20]]:[['open',19],['dr',21],['cr',23],['close',26]])){
  for(const h of [0,1]){
   const n=money(t[k+(h?'Base':'')])
   if(money(raw[j+h])!==(n<0n&&['open','close'].includes(k)?-n:n))throw Error('原始行与金额不一致，请人工复核第 '+t.line+' 行')
  }
 }
 const codes=[raw[i?8:5],raw[i?7:3]].filter(Boolean)
 if(!codes.length||codes.some(x=>currencies.find(a=>a.includes(String(x).toUpperCase()))?.[1]!==t.currency))
  throw Error('原始币种不一致，请人工复核第 '+t.line+' 行')
 if(raw[i?5:1]!==t.code||raw[i?9:10]!==t.vendor)throw Error('原始科目或供应商不一致，请人工复核')
}
return {u9Row,monthDate,carryYear,bands,datedCredits,manualFields,checkMap,manualRow,range,startOf,sourceDate,isOpening,parse,reconcile,sample,money,fmt,verify}
})()
if(typeof module!=='undefined')module.exports=Angola
