'use strict'
// Dedicated temporary browser profile. Only the Electron bridge is substituted.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {spawnSync}=require('node:child_process'),{pathToFileURL}=require('node:url')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'jh-ui-'))
const chrome=process.env.CHROME_BIN||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':process.platform==='win32'?path.join(process.env.ProgramFiles,'Google','Chrome','Application','chrome.exe'):'google-chrome')
try{
 const pkg=require('./package.json')
 for(const f of pkg.build.files.filter(f=>/\.js$/.test(f)||f==='engineering.html'))fs.copyFileSync(f,path.join(dir,f))
 fs.mkdirSync(path.join(dir,'vendor'))
 fs.copyFileSync('vendor/sax.js',path.join(dir,'vendor/sax.js'))
 const html=fs.readFileSync('index.html','utf8').replace('<script src="vendor','<script src="fixture.js"></script><script src="vendor').replace('</html>','<script src="run.js"></script></html>')
 fs.writeFileSync(path.join(dir,'index.html'),html)
 fs.writeFileSync(path.join(dir,'fixture.js'),`
 const uiFailures=[]
 addEventListener('error',e=>uiFailures.push(String(e.message)))
 window.alert=m=>uiFailures.push(m)
 window.confirm=()=>true
 const state={personal:'1'}
 window.desk=(op,k,v)=>{
  if(op==='paths')return {version:'${pkg.version}'}
  if(op==='read')return state[k]||null
  if(op==='write')state[k]=v
  if(op==='testing')return true
  if(op==='info')return {items:[]}
  if(op==='history')return []
  if(op==='checkReview')return {items:[]}
  if(op==='safety')return {rows:0,stats:{db:1,full:0,auto:0,free:1e9}}
 }
 window.deskAsync=async op=>op==='health16'?0:true
 `)
 fs.writeFileSync(path.join(dir,'run.js'),`
 async function testUI(){
  const ok=await ${fs.readFileSync('desktop-smoke.js','utf8')}
  if(!ok)throw Error('desktop smoke returned false on '+fusionActiveKey())
  if(uiFailures.length)throw Error(uiFailures.join(' / '))
  document.body.prepend(Object.assign(document.createElement('span'),{textContent:'JH_UI_PASS'}))
 }
 testUI().catch(e=>document.body.textContent='JH_UI_FAIL '+e.stack+' '+uiFailures.join(' / '))
 `)
 const r=spawnSync(chrome,['--headless','--no-first-run','--disable-background-networking','--disable-extensions','--user-data-dir='+path.join(dir,'profile'),'--virtual-time-budget=24000','--dump-dom',pathToFileURL(path.join(dir,'index.html')).href],{encoding:'utf8',timeout:45000,maxBuffer:8000000})
 if(r.error)throw r.error
 if(r.status!==0||!r.stdout.includes('JH_UI_PASS'))throw Error(String(r.status)+' '+r.signal+' '+(r.stdout.match(/JH_UI_FAIL[^<]+/)||[r.stdout.slice(-400)])[0]+' '+r.stderr.slice(-350))
 console.log('PASS Chrome DOM navigation, engineering iframe, task review, monthly report, CSV file selection and preview')
}finally{fs.rmSync(dir,{recursive:true,force:true,maxRetries:4})}
