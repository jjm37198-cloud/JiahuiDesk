const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),Store=require('./store.cjs')
const d=fs.mkdtempSync(path.join(os.tmpdir(),'fusion-'))
let db=new Store(d,'1.6.0-beta.2')
try{
 const key='deskV1',old=db.get(key)
 db.db.close();db=new Store(d)
 assert.equal(db.get(key),old)
 const engineering={projects:[{id:'A',name:'工程甲'}],suppliers:[],projectSuppliers:[],contracts:[],documents:[{id:'D',name:'模拟'}],progress:[{id:'g',projectId:'A',month:'2026-11'}],payments:[],payables:[],cip:[],transfers:[],assets:[],assetChanges:[]}
 const record={...JSON.parse(old),engineering}
 db.set(key,JSON.stringify(record));db.draftOnly(key,null)
 db.set('exampleV1',old)
 db.copy('manual');const backup=db.list().find(r=>r.type==='manual').name,json=db.exportJSON()
 db.db.close();db=new Store(d)
 const verify=()=>assert.deepEqual(JSON.parse(db.get(key)).engineering,engineering)
 verify();assert(!JSON.parse(db.get('exampleV1')).engineering)
 db.set(key,old);db.replace(json);verify()
 db.set(key,old);db.recover(backup);verify()
 assert.throws(()=>db.replace(JSON.stringify({...record,engineering:{...engineering,projects:[{id:'1'},{id:'1'}]}})));verify()
 assert.throws(()=>db.set(key,JSON.stringify({...record,engineering:{}})));verify()
 console.log('PASS engineering DB upgrade, isolated spaces, draft, restart, backup, JSON, invalid input')
}finally{db.db.close();fs.rmSync(d,{recursive:true,force:true})}
