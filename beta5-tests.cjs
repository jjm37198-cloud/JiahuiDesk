'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),vm=require('node:vm')
const {DatabaseSync}=require('node:sqlite'),Store=require('./store.cjs'),Copies=require('./documents-temp.cjs'),{verify,separate}=require('./lifecycle.cjs')
const root=fs.mkdtempSync(path.join(os.tmpdir(),'desk5-')),file=path.join(root,'accounting.sqlite')
try{
 const pkg=require('./package.json')
 verify(pkg)
 for(const flag of [true,undefined])assert.throws(()=>verify({...pkg,build:{...pkg.build,nsis:{...pkg.build.nsis,deleteAppDataOnUninstall:flag}}}))
 separate(path.join(root,'app'),path.join(root,'app-data'))
 assert.throws(()=>separate(root,path.join(root,'data')))
 const c=new Copies(root),target=c.create('.pdf',Buffer.from('temp')),other=path.join(path.dirname(target),'other.pdf')
 fs.writeFileSync(other,'untouched');assert.throws(()=>c.create('../foo',Buffer.alloc(1)))
 assert.equal(c.clean(),0);assert(fs.existsSync(target))
 const next=new Copies(root),unlink=fs.unlinkSync
 try{fs.unlinkSync=p=>{if(p===target)throw Error('locked');unlink(p)};assert.equal(next.clean(),1)}finally{fs.unlinkSync=unlink}
 assert.equal(next.clean(),0);assert(!fs.existsSync(target));assert.equal(fs.readFileSync(other,'utf8'),'untouched')
 const f=next.create('.xlsx',Buffer.from('file'));next.clean(true);assert(!fs.existsSync(f))
 const src=new DatabaseSync(file)
 src.exec(`CREATE TABLE desk(k TEXT PRIMARY KEY,v TEXT NOT NULL);INSERT INTO desk VALUES('deskV1','{"data":[],"draft":null}'),('personal','1');PRAGMA user_version=1`)
 src.close()
 const audit=require('./audit.cjs'),init=audit.init,copy=Store.prototype.copy
 try{
  Store.prototype.copy=()=>{throw Error('backup failed')}
  assert.throws(()=>new Store(root),/backup failed/)
  Store.prototype.copy=copy
  audit.init=db=>{init(db);throw Error('interrupt')}
  assert.throws(()=>new Store(root),/interrupt/)
 }finally{audit.init=init;Store.prototype.copy=copy}
 const before=new DatabaseSync(file,{readOnly:true})
 assert.equal(before.prepare('pragma user_version').get().user_version,1)
 assert.equal(before.prepare("select count(*) n from sqlite_master where name in ('tasks','audit','vault')").get().n,0)
 before.close()
 const s=new Store(root,'2.0.0-beta.4'),v=s.get('deskV1');s.db.close()
 const upgraded=new Store(root);assert.equal(upgraded.get('deskV1'),v);assert(upgraded.list().some(x=>x.type==='upgrade'));upgraded.db.close()
 const html=fs.readFileSync('engineering.html','utf8'),lib=html.split('<script>')[1].split('</script>')[0]
 const ctx=vm.createContext({Uint8Array,DataView,ArrayBuffer})
 vm.runInContext(lib+'\n'+html.slice(html.indexOf('function readEngineering('),html.indexOf('function isolatedRead(')),ctx)
 assert.equal(ctx.XLSX.version,'0.20.3')
 const x=ctx.XLSX,w=x.utils.book_new()
 x.utils.book_append_sheet(w,x.utils.aoa_to_sheet([['编号','金额'],['0001',123.45]]),'表')
 for(const ext of ['xls','xlsx']){
  const bytes=new Uint8Array(x.write(w,{type:'array',bookType:ext}))
  const sheet=ctx.readEngineering(bytes,'test.'+ext).Sheets['表']
  assert.equal(sheet.A2.v,'0001');assert.equal(sheet.B2.v,123.45)
  if(ext==='xlsx'){
   const view=new DataView(bytes.buffer),j=view.getUint32(bytes.length-6,true)
   view.setUint32(j+24,170*1048576,true);assert.throws(()=>ctx.readEngineering(bytes,'big.xlsx'),/160 MB/)
  }
 }
 assert.throws(()=>ctx.readEngineering(new Uint8Array(40),'bad.xlsx'))
 assert.throws(()=>ctx.readEngineering(new Uint8Array(33*1048576),'big.csv'))
 assert.equal(ctx.readEngineering(Buffer.from('id,amount\n001,12'),'test.csv').Sheets.Sheet1.A2.v,'001')
 console.log('PASS Beta5 parser, limits, copy cleanup, retry, installer policy, backup failure, rollback and upgrade')
}finally{fs.rmSync(root,{recursive:true,force:true})}

// Execute the actual Blob worker source and transfer list using Node's worker_threads.
async function isolated(){
 const html=fs.readFileSync('engineering.html','utf8')
 const lib=html.split('<script>')[1].split('</script>')[0]
 let blob
 class WebWorker{
  constructor(){
   this.w=new (require('node:worker_threads').Worker)(`
    const {parentPort}=require('node:worker_threads')
    global.self=global;global.postMessage=v=>parentPort.postMessage(v)
    parentPort.on('message',data=>self.onmessage({data}))
    ;(function(module,exports,require){\n`+blob+'\n})()',{eval:true})
   this.w.on('message',data=>this.onmessage({data}))
   this.w.on('error',e=>this.onerror(e))
  }
  postMessage(v,transfer){this.w.postMessage(v,transfer)}
  terminate(){return this.w.terminate()}
 }
 const ctx=vm.createContext({Worker:WebWorker,document:{scripts:[{textContent:lib}]},Blob:class{constructor([src]){blob=src}},URL:{createObjectURL(){return 'test'},revokeObjectURL(){}},setTimeout,clearTimeout})
 vm.runInContext(lib+'\n'+html.slice(html.indexOf('function readEngineering('),html.indexOf('function parseImportFile(')),ctx)
 const x=ctx.XLSX,w=x.utils.book_new()
 x.utils.book_append_sheet(w,x.utils.aoa_to_sheet([['ID','amount'],['0001',123.45]]),'A')
 for(const bookType of ['xlsx','xls','csv']){
  const bytes=x.write(w,{type:'array',bookType,compression:true})
  const parsed=await ctx.isolatedRead(bytes,'test.'+bookType)
  const sheet=parsed.Sheets[parsed.SheetNames[0]]
  assert.equal(sheet.A2.v,'0001');assert.equal(+sheet.B2.v,123.45)
 }
 const controller=new AbortController()
 const pending=ctx.isolatedRead(new ArrayBuffer(5),'bad.xlsx',controller.signal)
 controller.abort()
 await assert.rejects(pending,/取消/)
 await assert.rejects(ctx.isolatedRead(new ArrayBuffer(13*1048576),'large.csv'),/12 MB/)
 await assert.rejects(ctx.isolatedRead(new ArrayBuffer(5),'bad.xlsx'))
 console.log('PASS isolated parser thread XLSX XLS CSV and invalid file rejection')
}
isolated().catch(e=>{console.error(e);process.exitCode=1})
