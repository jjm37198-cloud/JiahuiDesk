'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),vm=require('node:vm'),{DatabaseSync}=require('node:sqlite')
const {separate,protect}=require('./lifecycle.cjs'),Store=require('./store.cjs')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'desk-cross-'))
try{
 const app=path.join(dir,'app'),data=path.join(dir,'data'),alias=path.join(dir,'alias')
 fs.mkdirSync(app);fs.mkdirSync(data)
 fs.symlinkSync(app,alias,process.platform==='win32'?'junction':'dir')
 for(const file of [alias,path.join(alias,'new','db')])assert.throws(()=>separate(app,file),/安装目录/)
 const safety=path.join(data,'local-safety.json')
 fs.writeFileSync(safety,JSON.stringify({folder:alias}))
 assert.throws(()=>protect(app,data,dir),/安装目录/)
 fs.unlinkSync(safety)
 const dbfile=path.join(data,'accounting.sqlite'),db=new DatabaseSync(dbfile)
 db.exec(`CREATE TABLE desk(k TEXT PRIMARY KEY,v TEXT NOT NULL);INSERT INTO desk VALUES('deskV1','{"data":[],"draft":null}'),('personal','1');PRAGMA user_version=1`)
 db.close()
 const exec=DatabaseSync.prototype.exec
 try{
  DatabaseSync.prototype.exec=function(sql){
   if(sql==='COMMIT')throw Error('interrupted after version update')
   return exec.call(this,sql)
  }
  assert.throws(()=>new Store(data),/interrupted/)
 }finally{DatabaseSync.prototype.exec=exec}
 const raw=new DatabaseSync(dbfile,{readOnly:true})
 assert.equal(raw.prepare('pragma user_version').get().user_version,1)
 assert.equal(raw.prepare("select count(*) n from sqlite_master where name='desk_release'").get().n,0)
 raw.close()
 fs.mkdirSync(path.join(data,'version.txt'))
 const s=new Store(data),num=s.list().length,initial=s.get('deskV1')
 assert.equal(s.db.prepare('select version from desk_release').get().version,require('./package.json').version)
 assert.equal(s.db.prepare('pragma user_version').get().user_version,3)
 s.db.close()
 assert.throws(()=>new Store(data,'2.0.0-beta.4'),/较新/)
 const again=new Store(data);assert.equal(again.list().length,num);assert.equal(again.get('deskV1'),initial);again.db.close()
 const hook=fs.readFileSync('preserve.nsh','utf8')
 assert.match(hook,/customUnInstall[\s\S]*ExecWait.*--desk-uninstall-check[\s\S]*Abort/)
 console.log('PASS real paths, backup aliases, transactional version, retry and downgrade protection, uninstall hook wiring')
}finally{fs.rmSync(dir,{recursive:true,force:true})}

async function race(){
 const s=fs.readFileSync('engineering.html','utf8')
 let task,resolve,preview=0
 const imp={file:{size:11,name:'a.xlsx'}},fields={'#impEnt':{value:'payments'},'#impAutoCreate':{},'#impPaste':{value:''},'#impLine':{},'#modalMask':{classList:{remove(){}}}}
 const ctx=vm.createContext({AbortController,IMPORT:imp,$:key=>fields[key],FileReader:class{readAsArrayBuffer(){task=this}},isolatedRead:(_,name,signal)=>new Promise(r=>{resolve=r;task.signal=signal}),toast:assert.fail,selectSheet:()=>preview++})
 vm.runInContext(s.slice(s.indexOf('let modalOnConfirm='),s.indexOf("$('#modalClose').onclick"))+s.slice(s.indexOf('function parseImportFile('),s.indexOf('function parseCell(')),ctx)
 ctx.parseImportFile();const first=task.onload(),stale=resolve,old=task
 ctx.closeModal();assert(old.signal.aborted)
 fields['#impEnt'].value='contracts';ctx.parseImportFile();const second=task.onload()
 stale({SheetNames:['old']});await first;assert.equal(preview,0);assert(imp.loading)
 resolve({SheetNames:['new']});await second;assert.equal(preview,1);assert.equal(imp.wb.SheetNames[0],'new')
 console.log('PASS late completion never replaces a new import')
}
race().catch(e=>{console.error(e);process.exitCode=1})
