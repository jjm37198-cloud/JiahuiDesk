const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto')
const Store=require('./store.cjs'),trial=require('./trial.cjs'),{DatabaseSync}=require('node:sqlite')
const base=fs.mkdtempSync(path.join(os.tmpdir(),'jh16-')),old=path.join(base,'old'),dest=path.join(base,'trial'),key='deskV1'
const digest=b=>crypto.createHash('sha256').update(b).digest('hex')
const raw=crypto.randomBytes(1200000),hash=digest(raw)
const rows=Array.from({length:16843},(_,i)=>({period:'2026-11',company:'测试',currency:'AOA',code:'2202',line:String(i),voucher:'V'+Math.min(5613,Math.floor(i/3)),...(i===16842?{credit:'0.01'}:i%3===0?{debit:i===16839?'20.41':'20.40'}:{credit:'10.20'})}))
const v={data:[{id:'1',title:'检查',owner:'我',priority:'高',status:'进行中',module:'台账核对'}],batches:[{id:'b',kind:1,date:'2026-11-30',time:'09:00',sheet:'明细',name:'样本',count:rows.length,records:rows}],docs:[{id:'f',filename:'测试.pdf',title:'文档',hash,size:raw.length,updated:'2026-11-30',category:'合同',tags:'',note:'',link:'',star:true}]}
let store
try{
 fs.mkdirSync(old)
 const file=path.join(old,'accounting.sqlite')
 const legacy=new DatabaseSync(file)
 legacy.exec("PRAGMA user_version=1;CREATE TABLE desk(k TEXT PRIMARY KEY,v TEXT NOT NULL);CREATE TABLE vault(space TEXT,hash TEXT,content BLOB NOT NULL,PRIMARY KEY(space,hash));INSERT INTO desk VALUES('personal','1')")
 legacy.prepare('insert into desk values(?,?)').run(key,JSON.stringify(v))
 legacy.prepare('insert into vault values(?,?,?)').run(key,hash,raw)
 legacy.close()
 const before=digest(fs.readFileSync(file))
 store=trial(dest,old,()=>true)
 assert.equal(digest(fs.readFileSync(file)),before)
 assert.deepEqual(JSON.parse(store.get(key)).batches,v.batches)
 assert.deepEqual(store.file(key,'f').bytes,raw)
 const changes=()=>store.db.prepare('select total_changes() as n').get().n
 const first=changes()
 store.draftOnly(key,{...v.data[0],title:'草稿'})
 assert.equal(changes()-first,1)
 const updated=JSON.parse(store.get(key));updated.data[0].title='改后'
 const n=changes();store.set(key,JSON.stringify(updated));assert.equal(changes()-n,2);assert.equal(store.history(key)[0].kind,'工作事项')
 const now=Date.now();store.tick(now)
 const one=store.stats().auto
 const kept=store.snaps.list().find(a=>a.type==='hour').name
 store.snaps.pin(kept,true)
 store.tick(now+3600000)
 assert(store.stats().auto-one<4096)
 const two=store.stats().auto
 store.set(key,'{"data":[]}')
 store.tick(now+7200000)
 const cfg={hour:1,day:1,month:1,week:1,mb:1}
 const preview=store.retention(cfg)
 assert.throws(()=>store.retention(cfg,'bad',true))
 assert.throws(()=>store.retention(cfg,preview.token,true),/配额/)
 store.recover(kept)
 assert.deepEqual(JSON.parse(store.get(key)),updated)
 assert.deepEqual(store.file(key,'f').bytes,raw)
 assert(store.health()>=2)
 store.copy('manual')
 const manual=store.list().find(x=>x.type==='manual').name
 const testFile=path.join(store.dir,manual),bytes=fs.readFileSync(testFile)
 fs.writeFileSync(testFile,'broken')
 assert.throws(()=>store.health(),e=>e.message.includes(manual))
 fs.writeFileSync(testFile,bytes);assert(store.health()>=2)
 const id=store.snaps.manifest(kept)[0]
 fs.writeFileSync(store.snaps.object(id),'broken')
 assert.throws(()=>store.recover(kept))
 assert.deepEqual(JSON.parse(store.get(key)),updated)
 assert.equal(digest(fs.readFileSync(file)),before)
 console.log('PASS migration, draft and task single-row writes, pinned restore, corruption rollback, unchanged original. Snapshot bytes:',one,two)
}finally{store?.db.close();fs.rmSync(base,{recursive:true,force:true})}
