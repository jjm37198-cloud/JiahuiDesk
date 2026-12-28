'use strict'
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),os=require('node:os'),assert=require('node:assert/strict'),Store=require('./store.cjs')
const root=fs.mkdtempSync(path.join(os.tmpdir(),'jm-deadline-')),key='deskV1'
let db=new Store(root,'1.5.0'),time=new Date(2026,11,23,0,29,55).getTime()
class Clock extends Date{
 constructor(...a){super(...(a.length?a:[time]))}
 static now(){return time}
}
const el={},notices=[],get=id=>el[id]??={open:false,showModal(){assert(!this.open);this.open=true},close(){this.open=false}}
const events={},c=vm.createContext({crypto,Date:Clock,document:{getElementById:get,addEventListener(event,fn){events[event]=fn}},
 setInterval(fn,ms){if(ms===5000)events.tick=fn},setTimeout(fn){events.trial=fn},alert:m=>{throw Error(m)},confirm:()=>true,FormData:class extends Map{constructor(form){super(form.values||[])}},
 desk:(op,k,v)=>{
 if(op==='info')return {items:db.list()}
 if(op==='read')return db.get(k)
 if(op==='write')return db.set(k,v)
 if(op==='attention')return notices.push(k)
 throw Error(op)
}})
const run=src=>vm.runInContext(src,c)
const on=()=>get('deadlineDialog').open
const sample={title:'核实 SAP 科目映射',id:'sap',owner:'陈明',module:'项目待办事项',project:'SAP项目',status:'进行中',priority:'高',created:'2026-12-10',due:'2026-12-23',clock:'00:30',done:''}
try{
 db.set(key,JSON.stringify({data:[sample,{...sample,id:'no-time',clock:''},{...sample,id:'done',status:'已完成',done:'2026-12-22'}]}))
 db.db.close();db=new Store(root)
 assert(db.list().some(x=>x.type==='upgrade'))
 run(fs.readFileSync(path.join(__dirname,'input.js'),'utf8'));run(fs.readFileSync('legacy-demo.fixture.js','utf8'));run(fs.readFileSync(path.join(__dirname,'app.js'),'utf8'))
 assert(!on());assert(!notices.length)
 time+=5000;events.tick()
 assert(on());assert.match(get('deadlineDialog').innerHTML,/陈明/);assert.match(get('deadlineDialog').innerHTML,/核实 SAP 科目映射/)
 assert.equal(get('deadlineDialog').batch.length,1);events.tick();assert.deepEqual(notices,['deadline'])
 run('resolveDeadline(true)')
 db.db.close();db=new Store(root);run('load();checkReminder()')
 time+=599000;events.tick();assert(!on())
 time+=1000;events.tick();assert(on())
 run('resolveDeadline(false);load();checkReminder()')
 assert(!on());assert.equal(run('data[0].status'),'进行中')
 run("data[0].clock='00:41';save();load();checkReminder()");assert(!on())
 time+=60000;events.visibilitychange();assert(on())
 run('resolveDeadline(false);go(9);startTrial()')
 time+=10000;events.trial();assert(on());assert.equal(notices.at(-1),'test')
 run("resolveDeadline(false);reminder.enabled=false;data[0].clock='00:50';save()")
 time+=900000;db.db.close();db=new Store(root);run('load();generateCycles(true);checkReminder()')
 assert(on());run("resolveDeadline(false);reminder.timed=false;data[0].clock='00:52';save();load();checkReminder()")
 assert(!on())
 run('configReminder()')
 get('remForm').values=[['date','25'],['at','09:00'],['timed','on']]
 get('remForm').onsubmit({preventDefault(){},currentTarget:get('remForm')})
 assert(on());assert.equal(run('reminder.enabled'),false)
 run("resolveDeadline(false);update(data[0],'已完成');save();update(data[0],'进行中');save();checkReminder()")
 assert(on())
 run("resolveDeadline(false);switchMode();data=[{id:'ex',title:'示例',due:day(-1),clock:'00:30',status:'进行中'}];checkReminder()")
 assert(!on())
 console.log('PASS 00:30 on-time, multi-owner, completion, untimed, snooze, duplicate prevention, restart, rescheduling, toggle, demo, 10-second test and v1.5.0 upgrade')
}finally{db.db.close();fs.rmSync(root,{recursive:true,force:true})}
