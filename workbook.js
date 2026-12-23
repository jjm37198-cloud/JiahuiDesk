// Local OOXML reader and writer. No network, file extraction, macros or formula execution.
;(function(global){
'use strict'
const xmlParser=typeof module==='object'?require('./vendor/sax.js'):global.sax
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true})
const bytes=t=>enc.encode(t),utf=b=>dec.decode(b)
const table=Array.from({length:256},(_,i)=>{for(let k=0;k<8;k++)i=i&1?(i>>>1)^0xedb88320:i>>>1;return i>>>0})
function crc(b){let n=-1;for(let i=0;i<b.length;i++)n=table[(n^b[i])&255]^(n>>>8);return (n^-1)>>>0}
const check=(ok,msg='工作簿不完整或不支持此格式，请用 Excel 另存为标准 .xlsx')=>{if(!ok)throw Error(msg)}
function buffer(n){let a=new Uint8Array(n),v=new DataView(a.buffer);return {a,u:(k,x)=>v.setUint16(k,x,true),w:(k,x)=>v.setUint32(k,x,true)}}
function concat(parts){let a=new Uint8Array(parts.reduce((n,p)=>n+p.length,0)),at=0;for(const part of parts){a.set(part,at);at+=part.length}return a}
function makeZip(files){
 const list=[],dir=[];let offset=0
 for(const [name,src] of Object.entries(files)){
  const key=bytes(name),data=bytes(src),sum=crc(data),l=buffer(30),c=buffer(46)
  l.w(0,0x04034b50);c.w(0,0x02014b50);c.u(4,20)
  for(const [h,o] of [[l,0],[c,2]]){
   h.u(4+o,20);h.u(6+o,0x800);h.u(12+o,33);h.w(14+o,sum);h.w(18+o,data.length);h.w(22+o,data.length);h.u(26+o,key.length)
  }
  c.w(42,offset);list.push(l.a,key,data);dir.push(c.a,key);offset+=30+key.length+data.length
 }
 const end=buffer(22),n=dir.length/2
 end.w(0,0x06054b50);end.u(8,n);end.u(10,n);end.w(12,dir.reduce((k,a)=>k+a.length,0));end.w(16,offset)
 return concat([...list,...dir,end.a])
}
function unpack(b){
 const v=new DataView(b.buffer,b.byteOffset,b.byteLength),u=i=>v.getUint16(i,true),w=i=>v.getUint32(i,true)
 let p=b.length-22
 while(p>=0&&p>=b.length-65557&&w(p)!==0x06054b50)p--
 check(p>=0&&w(p)===0x06054b50&&u(p+10)<3500)
 const idx=new Map(),n=u(p+10)
 let j=w(p+16),size=0
 for(let i=0;i<n;i++){
  check(w(j)===0x02014b50&&!(u(j+8)&1))
  const path=utf(b.subarray(j+46,j+46+u(j+28))),len=w(j+24)
  check(!idx.has(path))
  if(path.endsWith('.xml'))size+=len
  check(size<=160*1024*1024,'工作簿解压后超过 160 MB，请按月拆分。')
  idx.set(path,{offset:w(j+42),packed:w(j+20),len,method:u(j+10),sum:w(j+16)})
  j+=46+u(j+28)+u(j+30)+u(j+32)
 }
 return async function read(name,optional=false){
  if(!idx.has(name)&&optional)return ''
  const item=idx.get(name);check(item)
  let {offset:o,packed,len,method,sum}=item
  check(len<=128*1024*1024&&w(o)===0x04034b50&&[0,8].includes(method))
  o+=30+u(o+26)+u(o+28)
  check(o+packed<=b.length)
  let val=b.subarray(o,o+packed)
  if(method===8){
   const reader=new Blob([val]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
   const out=new Uint8Array(len);let at=0
   for(;;){
    const {value,done}=await reader.read();if(done)break
    if(at+value.length>len){await reader.cancel();throw Error('压缩内容与声明长度不符')}
    out.set(value,at);at+=value.length
   }
   check(at===len);val=out
  }
  check(val.length===len&&crc(val)===sum,'文件校验失败，请重新导出。')
  return utf(val)
 }
}
function parse(xml,open,close=()=>{},text=()=>{}){
 if(!xml)return
 check(!/<!DOCTYPE|<!ENTITY/i.test(xml),'工作表包含不受支持的声明')
 const p=xmlParser.parser(true,{strictEntities:true})
 const tag=s=>s.split(':').pop()
 p.onopentag=t=>open(tag(t.name),t.attributes)
 p.onclosetag=t=>close(tag(t))
 p.ontext=p.oncdata=text
 p.write(xml).close()
}
function getColumn(ref){
 let n=0;for(const ch of ref.match(/^[A-Z]+/)?.[0]||'')n=n*26+ch.charCodeAt(0)-64
 return n-1
}
function col(n){let s='';for(n++;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s}
function excelDate(num,date1904){
 if(!Number.isFinite(num)||num<0||num>2958465||(!date1904&&Math.floor(num)===60))return ''
 const utc=(date1904?Date.UTC(1904,0,1):Date.UTC(1899,11,num<60?31:30))+Math.floor(num)*86400000
 return new Date(utc).toISOString().slice(0,10)
}
function extractSheet(xml,strings){
 let out=[],row,number=0,cell,ix=-1,read='',skip=false,count=0
 parse(xml,(tag,a)=>{
  if(tag==='row'){check(!/^(1|true)$/i.test(a.hidden||''),'第 '+(a.r||number+1)+' 行被隐藏，请人工复核，取消隐藏或将可见行复制到新表后导入');row=[];number=Number(a.r)||number+1;ix=-1}
  if(tag==='c'&&row){ix=a.r?getColumn(a.r):ix+1;cell={type:a.t||'n',v:'',f:false}}
  if(!cell)return
  if(tag==='rPh')skip=true
  if(tag==='f')cell.f=true
  if(!skip&&(tag==='v'||tag==='t'))read=tag
 },tag=>{
  if(tag==='rPh')skip=false
  if(tag===read)read=''
  if(tag==='c'&&cell){
   const {v,type,f}=cell
   if(v!==''||f){
    check(ix>=0&&ix<512,'有效数据超过 512 列，请仅保留需要的列。')
    check(++count<=1500000,'单表超过 150 万个非空单元格，请分开导入。')
    const value=type==='s'?strings[Number(v)]:v
    check(value!=null,'共享字符串索引无效')
    row[ix]={text:String(value).trim(),type,formula:f,error:type==='e'||(f&&!v)}
   }
   cell=null
  }
  if(tag==='row'&&row){
   if(row.length)out.push({number,cells:row})
   row=null
   check(out.length<=50020,'单次最多 50,000 行数据，请拆分工作表。')
  }
 },str=>{if(read&&cell)cell.v+=str})
 return out
}
function csvRows(s){
 s=s.replace(/^\uFEFF/,'')
 const delim=s.split(/\r?\n/)[0].includes('\t')?'\t':','
 const rows=[];let quote=false,row=[],field='',number=1
 for(let i=0;i<=s.length;i++){
  const c=s[i]
  if(c==='"'){
   if(quote&&s[i+1]==='"'){field+='"';i++}
   else if(!field||quote)quote=!quote
   else field+=c
  }else if(!quote&&(c===delim||c==='\n'||c==='\r'||c===undefined)){
   row.push({text:field.trim(),type:'str'});field=''
   check(row.length<=512,'超过 512 列，请先拆分')
   if(c!==delim){
    if(row.some(x=>x.text))rows.push({number,cells:row})
    if(c==='\r'&&s[i+1]==='\n')i++
    row=[];number++;check(rows.length<=10050,'单次最多 10,000 行数据')
   }
  }else if(c!==undefined)field+=c
 }
 check(!quote,'CSV 文件引号不完整')
 return rows
}
async function openWorkbook(input,name){
 const b=input instanceof Uint8Array?input:new Uint8Array(input)
 check(b.length<=20*1024*1024,'请将文件拆分至每份 20 MB 以内。')
 if(/\.csv$/i.test(name)){
  let s
  try{s=utf(b)}catch{s=new TextDecoder('gb18030',{fatal:true}).decode(b)}
  return {names:['CSV'],rows:async()=>csvRows(s),date1904:false}
 }
 check(/\.xlsx$/i.test(name),'请选择 .xlsx 或 .csv 文件。旧版 .xls 请先另存为 .xlsx。')
 const get=unpack(b),links=new Map(),sheets=[],strings=[]
 let date1904=false
 parse(await get('xl/_rels/workbook.xml.rels'),(n,a)=>{
  if(n==='Relationship'&&a.Type?.endsWith('/worksheet')&&a.TargetMode!=='External'){
   let path=a.Target.replace(/^\//,'')
   if(!path.startsWith('xl/'))path='xl/'+path
   if(/^xl\/worksheets\/[^/]+\.xml$/.test(path))links.set(a.Id,path)
  }
 })
 parse(await get('xl/workbook.xml'),(n,a)=>{
  if(n==='workbookPr')date1904=['true','1'].includes(a.date1904)
  if(n==='sheet'&&links.has(a['r:id']))sheets.push({name:a.name,path:links.get(a['r:id'])})
 })
 check(sheets.length,'未找到可读的工作表')
 let inText=false,skip=false,current=''
 parse(await get('xl/sharedStrings.xml',true),n=>{
  if(n==='rPh')skip=true
  if(n==='si')current=''
  if(n==='t'&&!skip)inText=true
 },n=>{if(n==='rPh')skip=false;if(n==='t')inText=false;if(n==='si')strings.push(current)},s=>{if(inText)current+=s})
 return {date1904,names:sheets.map(s=>s.name),rows:async i=>extractSheet(await get(sheets[i].path),strings)}
}
const xml=s=>String(s??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function workbook(sheets){
 const files={},header='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',main='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
 const relationships=rels=>header+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+rels.map(([t,p],i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/'+t+'" Target="'+p+'"/>').join('')+'</Relationships>'
 files['_rels/.rels']=relationships([['officeDocument','xl/workbook.xml']])
 files['xl/_rels/workbook.xml.rels']=relationships([...sheets.map((s,i)=>['worksheet','worksheets/sheet'+(i+1)+'.xml']),['styles','styles.xml']])
 files['[Content_Types].xml']=header+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+[['workbook','sheet.main'],['styles','styles'],...sheets.map((s,i)=>['worksheets/sheet'+(i+1),'worksheet'])].map(([k,t])=>'<Override PartName="/xl/'+k+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.'+t+'+xml"/>').join('')+'</Types>'
 files['xl/workbook.xml']=header+'<workbook xmlns="'+main+'" xmlns:r="'+rel+'"><sheets>'+sheets.map((s,i)=>'<sheet name="'+xml(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>'
 files['xl/styles.xml']=header+'<styleSheet xmlns="'+main+'"><fonts count="2"><font><sz val="11"/><name val="Microsoft YaHei"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Microsoft YaHei"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF453A91"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" applyFill="1" applyFont="1"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" applyNumberFormat="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'
 sheets.forEach(({rows,widths=[],money=[],text=[]},idx)=>{
  const n=rows[0].length
  const columns=rows[0].map((_,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" customWidth="1" width="'+(widths[i]||20)+'" style="'+(text.includes(i)?2:money.includes(i)?3:0)+'"/>').join('')
  const data=rows.map((r,j)=>'<row r="'+(j+1)+'" ht="'+(j?22:28)+'" customHeight="1">'+r.map((cell,i)=>{
   if(cell==null||cell==='')return ''
   const numeric=typeof cell==='number'&&Number.isFinite(cell)
   const style=!j?1:text.includes(i)?2:money.includes(i)?3:0
   return '<c r="'+col(i)+(j+1)+'" s="'+style+'" '+(numeric?'t="n"><v>'+cell+'</v>':'t="inlineStr"><is><t xml:space="preserve">'+xml(cell)+'</t></is>')+'</c>'
  }).join('')+'</row>').join('')
  files['xl/worksheets/sheet'+(idx+1)+'.xml']=header+'<worksheet xmlns="'+main+'"><sheetViews><sheetView workbookViewId="0" showGridLines="1"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+columns+'</cols><sheetData>'+data+'</sheetData><autoFilter ref="A1:'+col(n-1)+rows.length+'"/></worksheet>'
 })
 return makeZip(files)
}
const api={openWorkbook,workbook,excelDate}
if(typeof module==='object')module.exports=api
else global.WorkbookIO=api
})(globalThis)
