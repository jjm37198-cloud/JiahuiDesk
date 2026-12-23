const Angola=(()=>{
const templates=[[["","","","","","","","","","","","","","","","","","","","","","","","","","","","页号： 1/1"],["","","","","","","","","","","","","发生额及余额表","","",""],["","","","","","","","","","","","","","期间： 2026-01～2026-11","","","","","","","","","","","","","","本币名称：宽扎"],["","会计科目末级","","原币","","","客户","","供应商","","银行","","银行账号","","在建工程项目","","机器设备项目","","期初余额","","","本期借方","","本期贷方","","期末余额","",""],["","编码","名称","编码","","名称","编码","名称","编码","名称","编码","名称","编码","名称","编码","名称","编码","名称","方向","原币","本币","原币","本币","原币","本币","方向","原币","本币"]],[["","","","","","","","","","","","","","","","","","","","","","页号： 1/1"],["","","","","","","","","","明细账","","","","",""],["","","","","","","","","","","原币名称：宽扎",""],["","","","","","","","","","","期间: 2026-01～2026-11","","",""],["","","","","","","","","","","","","","","","","","","","","","本币名称:宽扎"],["","2026年","","会计科目1级","","会计科目末级","","原币","","供应商","摘要","凭证类型","","凭证号","单价","借方","","贷方","","余额","",""],["","月","日","编码","名称","编码","名称","编码","名称","名称","","","","","","原币","本币","原币","本币","方向","原币","本币"]]]
const currencies=[['美元','USD'],['人民币','CNY','RMB'],['欧元','EUR'],['宽扎','AOA','宽扎币','安哥拉宽扎','KZ']]
function money(s){
 if(!s)return 0n
 const m=/^([+-]?)(\d{1,30}|\d{1,3}(?:,\d{3}){1,9})(?:\.(\d{1,10}))?$/.exec(s)
 if(!m)throw Error('金额格式错误或超过 10 位小数 '+s)
 return BigInt(m[1]+m[2].replaceAll(',','')+(m[3]||'').padEnd(10,'0'))
}
function fmt(n){let v=(n<0n?-n:n).toString().padStart(11,'0');return (n<0n?'-':'')+v.slice(0,-10)+'.'+v.slice(-10).replace(/0+$/,'').padEnd(2,'0')}
function parse(rows,k){
 const raw=rows.map(r=>Array.from(r.cells,c=>c?.text||''))
 const ix=raw.findIndex(r=>r.includes('会计科目末级')&&r.includes('原币'))
 const meta=raw.slice(0,ix).flat().join(' ').replace(/\s/g,'')
 const period=meta.match(/期间[:：](\d{4})-01[～~至—-](\d{4}-(?:0[1-9]|1[012]))/)
 if(ix<0||!meta.includes(k?'明细账':'发生额及余额表'))throw Error('第一张工作表未识别到'+(k?'明细账':'发生额及余额表'))
 if(!period||!period[2].startsWith(period[1])||!(/本币名称[:：](宽扎|AOA)/i.test(meta)))throw Error('需要同年 1 月起累计报表，本币名称为宽扎')
 const end=period[2],year=period[1],head=templates[k].slice(-2)
 for(let j=0;j<2;j++)head[j].forEach((s,i)=>{
 if((raw[ix+j]?.[i]||'').replace(/\s/g,'')!==s.replace('2026年',year+'年'))throw Error('表头第 '+(i+1)+' 列应为 '+(s||'空列'))
 })
 if(rows.length-ix-2>50000)throw Error('数据超过 5 万行')
 let records=[],skipped=0
 for(let p=ix+2;p<rows.length;p++){
 const r=raw[p],line=String(rows[p].number)
 try{
 if(rows[p].cells.some(c=>c?.error||c?.formula))throw Error('请先将公式或错误单元格转成有效数值')
 const code=r[k?5:1],vendor=r[k?9:10]||'',summary=k?r[10]||'':''
 if([r[1],r[2],summary].some(x=>/^(?:本月合计|本年累计|本期合计|本页合计|合计|总计|小计)$/.test(x))&&(!code||!k&&!/^\d/.test(code)||k&&!r[13])){skipped++;continue}
 if(!code)throw Error('缺少末级科目编码')
 if(!/^(2202|2241|1123)/.test(code)&&!(k&&/^(2202|2241|1123)$/.test(r[3]))){skipped++;continue}
 if(!vendor)throw Error('缺少供应商名称')
 const cur=[r[k?8:5],r[k?7:3]].map(x=>currencies.find(a=>a.includes(x?.toUpperCase()))?.[1])
 if(!cur.some(Boolean)||cur[0]&&cur[1]&&cur[0]!==cur[1])throw Error('原币不支持或编码与名称冲突')
 const opening=k&&/^(期初余额|年初余额|上年结转|期初|年初结转)$/.test(summary)
 let date=''
 if(k&&!opening){
 date=year+'-'+String(r[1]).padStart(2,'0')+'-'+String(r[2]).padStart(2,'0')
 const d=new Date(date+'T00:00:00Z')
 if(isNaN(d)||d.toISOString().slice(0,10)!==date||date.slice(0,7)>end)throw Error('日期无效或超出期间')
 }
 const rec={period:end,code,account:r[k?6:2]||'',vendor,currency:cur[0]||cur[1],line,summary,date,voucher:k?r[13]||'':'',type:k?r[11]||'':'',source:JSON.stringify(r)}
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
 if(opening){if(['dr','cr','drBase','crBase'].some(x=>money(rec[x])))throw Error('期初行存在发生额');rec.age='账龄待确认'}
 records.push(rec)
 }catch(e){throw Error('第 '+line+' 行 · '+e.message)}
 }
 if(!records.length)throw Error('未找到 2202、2241、1123 的有效记录，请检查是否为空模板')
 return {records,end,skipped}
}
function reconcile(b,l,exceptions=[]){
 const groups=new Map()
 for(const [i,list] of [b,l].entries())for(const t of list)for(const suffix of ['','Base']){
 const id=[t.code,t.vendor,t.currency,suffix?'本币 AOA':'原币'],key=JSON.stringify(id)
 if(!groups.has(key))groups.set(key,{id,v:Array(8).fill(0n),seen:[false,false],hasOpening:false,running:0n,started:false,date:'',faults:0})
 const a=groups.get(key),v=a.v;a.seen[i]=true
 if(!i){v[0]+=money(t['open'+suffix]);v[3]+=money(t['close'+suffix])}
 if(i){
  const actual=money(t['close'+suffix]),debit=money(t['dr'+suffix]),credit=money(t['cr'+suffix])
  const previous=a.running
  let reason='',expected=previous+debit-credit
  if(t.age){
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
 return Array.from(groups.values(),({id,v,seen,hasOpening,faults,running})=>{
 const [o,d,c,e,x,y,z]=v,issues=[]
 if(!seen.every(Boolean))issues.push('缺一张表')
 if(o+d-c!==e)issues.push('余额不平')
 if(o!==x||o&&!hasOpening)issues.push('期初待核')
 if(d!==y||c!==z)issues.push('发生额不符')
 if(faults)issues.push('逐行异常 '+faults+' 处')
 if(seen.every(Boolean)&&running!==e)issues.push('明细期末不符')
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
return {parse,reconcile,sample,money,fmt}
})()
if(typeof module!=='undefined')module.exports=Angola
