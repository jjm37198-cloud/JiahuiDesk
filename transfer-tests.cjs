'use strict'
const fs=require('fs'),os=require('os'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict'),Store=require('./store.cjs')
const key='deskV1',root=fs.mkdtempSync(path.join(os.tmpdir(),'jh-transfer-'))
const bytes=crypto.randomBytes(3*1024*1024),hash=crypto.createHash('sha256').update(bytes).digest('hex')
const doc={id:'1',filename:'sample.pdf',title:'test',hash,size:bytes.length,updated:'2026-11-30',category:'合同',tags:'',note:'',link:'',star:true,payload:bytes.toString('base64')}
let s=new Store(root)
try{
 s.set(key,JSON.stringify({data:[],docs:[doc]}))
 const raw=s.businessJSON()
 s.db.close()
 s=new Store(path.join(root,'other'))
 s.set(key,raw)
 s.db.close()
 s=new Store(path.join(root,'other'))
 assert(s.file(key,'1').bytes.equals(bytes))
 const altered=JSON.parse(raw)
 altered.docs[0].payload=Buffer.alloc(bytes.length).toString('base64')
 assert.throws(()=>s.set(key,JSON.stringify(altered)),/校验/)
 assert(s.businessJSON()===raw)
 console.log('PASS isolated restore, 3 MiB attachment, corrupt payload blocked')
}finally{s.db.close();fs.rmSync(root,{recursive:true,force:true})}
