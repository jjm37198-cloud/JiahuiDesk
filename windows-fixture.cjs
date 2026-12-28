'use strict'
// Only the disposable hosted Windows runner may create the installation fixture.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {profile,open}=require('./profile.cjs'),Store=require('./store.cjs')
assert(process.platform==='win32'&&process.env.GITHUB_ACTIONS==='true'&&process.env.RUNNER_ENVIRONMENT==='github-hosted')
const base=path.join(process.env.LOCALAPPDATA,'JMAccountingDesk')
const {root,sources}=profile(base),stage=process.argv[2]
const k='deskV1',id='jh-ci-upgrade-16'
if(stage==='seed'){
 assert(!fs.existsSync(root)&&sources.length===0,'Refusing to seed an existing profile')
 const db=new Store(root,'2.0.0-beta.16')
 try{
  db.set(k,JSON.stringify({data:[{id,title:id,module:'台账核对',priority:'中',status:'进行中'}]}))
  db.copy('manual')
 }finally{db.db.close()}
}else{
 assert.equal(stage,'verify')
 assert(fs.existsSync(path.join(root,'accounting.sqlite')))
 const db=open(base,()=>assert.fail('Unexpected migration prompt'))
 try{
  assert.equal(JSON.parse(db.get(k)).data[0].id,id)
  assert(db.list().some(x=>x.type==='manual'))
  assert(db.list().some(x=>x.type==='upgrade'))
  db.health()
 }finally{db.db.close()}
}
console.log('PASS Windows profile',stage)
