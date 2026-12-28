'use strict'
const assert=require('node:assert/strict'),os=require('node:os'),fs=require('node:fs'),path=require('node:path')
const profiles=require('./profile.cjs'),shortcuts=require('./shortcuts.cjs'),Store=require('./store.cjs')
const pkg=require('./package.json'),root=fs.mkdtempSync(path.join(os.tmpdir(),'jh16-check-'))
const join=(...parts)=>path.join(root,...parts)
const base=join('JMAccountingDesk'),k='deskV1'
function seed(dir,version,title){
 const db=new Store(dir,version)
 try{
  db.set(k,JSON.stringify({data:[{id:'1',title,module:'台账核对',priority:'高',status:'进行中'}]}))
  return db.get(k)
 }finally{db.db.close()}
}
try{
 const a=seed(base+'-Trial17','2.0.0-beta.13','甲')
 const b=seed(base+'-Trial16','2.0.0-beta.13','乙')
 assert.notEqual(a,b)
 const target=profiles.profile(base).root
 assert.equal(profiles.open(base,()=>null),null)
 assert(!fs.existsSync(target))
 assert.throws(()=>profiles.open(base,()=>join('wrong')),/无效/)
 let s=profiles.open(base,list=>{assert.equal(list.length,2);return list[1]})
 assert.equal(s.get(k),b)
 s.db.close()
 s=profiles.open(base,()=>assert.fail('升级不应再次询问'))
 assert.equal(s.get(k),b);s.db.close()
 s=new Store(base+'-Trial17');assert.equal(s.get(k),a);s.db.close()
 const prev=seed(join('same-Trial18'),'2.0.0-beta.16','升级前')
 s=profiles.open(join('same'),()=>assert.fail())
 assert.equal(s.get(k),prev)
 assert(s.list().some(x=>x.type==='upgrade'))
 assert.equal(s.db.prepare('select version from desk_release').get().version,pkg.version)
 s.db.close()
 assert.throws(()=>new Store(join('same-Trial18'),'2.0.0-beta.16'),/较新/)
 fs.mkdirSync(join('broken-Trial18'));fs.mkdirSync(join('broken-Trial18','backups'))
 assert.throws(()=>profiles.open(join('broken'),()=>false),/缺少/)
 assert.throws(()=>require('./trial.cjs')(join('empty'),join('gone'),()=>true,true),/迁移条件/)
 assert(!fs.existsSync(join('empty')))
 const badBase=join('bad')
 fs.mkdirSync(badBase+'-Trial17')
 const damaged=path.join(badBase+'-Trial17','accounting.sqlite')
 fs.writeFileSync(damaged,'not a database')
 assert.throws(()=>profiles.open(badBase,sources=>sources[0]))
 assert.equal(fs.readFileSync(damaged,'utf8'),'not a database')
 assert(!fs.existsSync(badBase+'-Trial18'))
 const desk=join('desktop'),exe=join('new','AccountingDesk.exe'),links=new Map()
 fs.mkdirSync(desk)
 function link(name,target,appUserModelId,args=''){
  const f=path.join(desk,name+'.lnk');fs.writeFileSync(f,name)
  links.set(f,{target,appUserModelId,args});return f
 }
 const keep=link(pkg.build.productName,exe)
 const alias=link('佳慧个人工作台 (2)',exe)
 const old=link('佳慧个人工作台 试用版',join('old','AccountingDesk.exe'),'com.jm.accountingdesk.trial16')
 const ignore=[link('其他程序',exe),link('佳慧个人工作台 其他',join('other','AccountingDesk.exe')),link('AccountingDesk 参数',exe,'','--different')]
 const shell={readShortcutLink:f=>links.get(f)}
 shortcuts.organize(desk,exe,shell,()=>false);assert(fs.existsSync(alias))
 shortcuts.organize(desk,exe,shell,(file,list)=>{assert.equal(file,keep);assert.equal(list.length,2);return true})
 assert([keep,...ignore].every(f=>fs.existsSync(f)))
 assert([alias,old].every(f=>!fs.existsSync(f)))
 const folder=fs.readdirSync(desk).find(n=>n.startsWith('佳慧旧快捷方式-'))
 assert.equal(fs.readdirSync(path.join(desk,folder)).length,2)
 assert.equal(shortcuts.scan(desk,exe,shell.readShortcutLink).links.length,0)
 console.log('PASS Beta16 old source selection, cancel, stable upgrade, downgrade protection, missing DB, shortcut recovery and isolation')
}finally{fs.rmSync(root,{recursive:true,force:true})}
