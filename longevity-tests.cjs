const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict')
const Store=require('./store.cjs'),key='deskV1',root=fs.mkdtempSync(path.join(os.tmpdir(),'jh-soak-'))
let s=new Store(root)
try{
 const task={id:'1',title:'0',module:'核对',priority:'高',status:'进行中'}
 const start=Date.UTC(2026,0,1)
 for(let n=0;n<24*40;n++){
  task.title=String(n)
  s.set(key,JSON.stringify({data:[task]}))
  for(let j=0;j<10;j++)s.draftOnly(key,{...task,title:n+'-'+j})
  s.tick(start+n*3600000)
  if(n%24===23){s.db.close();s=new Store(root);const v=JSON.parse(s.get(key));assert.equal(v.draft.title,n+'-9');assert.equal(v.data[0].title,String(n))}
 }
 const list=s.list(),counts={}
 for(const x of list)counts[x.type]=(counts[x.type]||0)+1
 console.log(counts,s.stats().auto)
 assert.equal(counts.hour,24);assert.equal(counts.day,7);assert.equal(counts.week,4)
 assert.equal(s.health(),list.length)
 for(const x of list){
  s.recover(x.name)
  const n=(x.time-start)/3600000,v=JSON.parse(s.get(key))
  assert.equal(v.data[0].title,String(n));assert.equal(v.draft.title,n+'-9')
 }
 console.log('PASS 40 simulated days, 960 hourly writes, 9600 drafts, 40 reopens, restores',list.length)
}finally{s.db.close();fs.rmSync(root,{recursive:true,force:true})}
