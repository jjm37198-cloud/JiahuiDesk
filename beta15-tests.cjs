'use strict'
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict')
const Store=require('./store.cjs'),Safety=require('./safety.cjs'),worker=require('./maintenance.cjs'),Rules=require('./rules.cjs')
const root=fs.mkdtempSync(path.join(os.tmpdir(),'jh15-')),s=new Store(root),k='deskV1'
async function run(){
 const groups=Rules.reviewGroups([...Array.from({length:9},(_,i)=>'复核预警 · 累计超付 · 付款 · '+i),'复核预警 · 汇率异常 · 另查 · 01','疑似重复 · 发票'])
 assert.deepEqual(groups.map(g=>g.lines.length),[8,1,1,1])
 const records=Array.from({length:1000},(_,i)=>({company:'测试',period:'2026-11',currency:'AOA',voucher:'V'+(i>>1),line:String(i%2+1),code:'2202',[i%2?'credit':'debit']:'10.55'}))
 const batch={id:'id1',kind:1,date:'2026-11-01',time:'09:00',sheet:'工作表1',name:'账册',count:records.length,records}
 s.set(k,JSON.stringify({data:[],batches:[batch]}),'表格导入')
 const original=s.get(k),v=JSON.parse(original)
 v.batches[0].records=null
 const packet={body:JSON.stringify(v),stamp:s.batchStamp(k)}
 assert.equal(s.expand(k,packet,JSON.parse(original)),original)
 assert.equal(s.set(k,packet),packet.stamp)
 assert.equal(s.get(k),original)
 assert.throws(()=>s.set(k,{...packet,stamp:'old'}),/批次已变化/)
 const result=await worker(s,'scheduled',Date.now(),{})
 assert.equal(result.problem,'')
 const ids=new Set(s.snaps.list().flatMap(x=>s.snaps.manifest(x.name)))
 const read=s.snaps.chunk.bind(s.snaps)
 let checked=0
 s.snaps.chunk=id=>{checked++;return read(id)}
 s.health();assert.equal(checked,ids.size)
 const safety=new Safety(s)
 safety.configure(root)
 const folder=safety.state.folder
 const mirror=path.join(folder,fs.readdirSync(folder)[0])
 assert.equal(fs.readFileSync(mirror,'utf8'),s.exportJSON())
 const archive=path.join(root,'annual.json'),year=new Date().getFullYear()
 const receipt=await worker(s,'auditYear',archive,year)
 assert.equal(receipt.count,JSON.parse(fs.readFileSync(archive)).logs.length)
 s.event(k,'年度日志归档',receipt)
 assert.deepEqual(await worker(s,'verifyYear',archive),receipt)
 fs.appendFileSync(archive,' ')
 await assert.rejects(worker(s,'verifyYear',archive),/不一致/)
 s.set(k,JSON.stringify({data:[],batches:[]}))
 const file=path.join(root,'full.json')
 await worker(s,'exportLocal',file)
 assert.equal(fs.readFileSync(file,'utf8'),s.exportJSON())
 assert(s.preview(fs.readFileSync(file,'utf8')).logs)
 assert(s.db.prepare("EXPLAIN QUERY PLAN SELECT seq FROM audit WHERE space=? AND rid=? AND kind=? ORDER BY seq").all(k,'x','y').some(r=>r.detail.includes('audit_record')))
 console.log('PASS Beta15 review groups, IPC stale guard, scheduled backup, single check per chunk, annual archive, tampering, streamed proof and indexed history',Buffer.byteLength(JSON.stringify(packet)),Buffer.byteLength(original))
}
run().finally(()=>{s.db.close();fs.rmSync(root,{recursive:true,force:true})})
