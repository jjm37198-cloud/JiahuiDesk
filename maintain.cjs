'use strict'
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process')
const pkg=require('./package.json'),lock=require('./package-lock.json')
const text=f=>fs.readFileSync(path.join(__dirname,f),'utf8')
require('./lifecycle.cjs').verify(pkg)
if(pkg.version!==lock.version||pkg.version!==lock.packages[''].version)throw Error('版本与依赖锁文件不符')
const original=text('engineering.html')
let output=original
for(const file of ['finance.js','input.js']){
 const start='<!-- generated:'+file+' -->',end='<!-- /generated:'+file+' -->'
 const a=output.indexOf(start),b=output.indexOf(end)
 if(a<0||b<a||output.lastIndexOf(start)!==a||output.lastIndexOf(end)!==b)throw Error('缺失或重复的共享模块 '+file)
 const moduleText=text(file)
 if(/<\/script/i.test(moduleText))throw Error('共享模块不能直接嵌入 '+file)
 output=output.slice(0,a)+start+'\n<script>\n'+moduleText+'\n</script>\n'+output.slice(b)
}
if(original!==output){
 if(!process.argv.includes('--sync'))throw Error('共享代码过期，请执行 npm run sync')
 fs.writeFileSync(path.join(__dirname,'engineering.html'),output)
}
if(!process.argv.includes('--sync')){
 for(const file of pkg.build.files){
  if(file==='vendor/**/*')continue
  if(file.includes('.fixture.')||file.includes('*'))throw Error('安装包禁止包含测试样本或未审核通配符')
  if(!fs.existsSync(path.join(__dirname,file)))throw Error('打包文件缺失 '+file)
  if(!/\.c?js$/.test(file))continue
  const r=spawnSync(process.execPath,['--check',file],{cwd:__dirname,stdio:'inherit'})
  if(r.status!==0)throw Error('语法检查失败 '+file)
 }
 for(const file of ['app.js','index.html','fusion.js','store.cjs'])if(/\d+\.\d+\.\d+-beta\.\d+/.test(text(file)))throw Error('不得硬编码产品版本 '+file)
 console.log('PASS syntax, identity, version, packaged files and shared modules')
}
