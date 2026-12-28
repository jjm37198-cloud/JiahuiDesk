'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const F=require('./finance.js'),I=require('./input.js'),Store=require('./store.cjs'),gate=require('./gate.cjs'),Rules=require('./rules.cjs'),Baseline=require('./baseline.cjs')
const k='deskV1',pkg=require('./package.json'),html=fs.readFileSync('engineering.html','utf8')
// 同步与打包约束
assert.equal(pkg.version,require('./package-lock.json').version)
assert(pkg.scripts.test.includes('beta9-tests.cjs'))
for(const field of ['files','asarUnpack'])for(const file of ['rules.cjs','baseline.cjs'])assert(pkg.build[field].includes(file),field+' '+file)
assert(html.includes(fs.readFileSync('finance.js','utf8')),'finance.js 嵌入不一致')
assert(html.includes(fs.readFileSync('input.js','utf8')),'input.js 嵌入不一致')
for(const token of ['runReconcile','loadRecordHistory','restoreRecordVersion','recordHistoryResult','reconcileResult','restoreRecordResult'])assert(html.includes(token),token)
const fusion=fs.readFileSync('fusion.js','utf8'),app=fs.readFileSync('app.js','utf8'),main=fs.readFileSync('main.cjs','utf8')
for(const token of ['evidenceDialog','recordHistory','restoreRecord','reconcile'])assert(fusion.includes(token),'fusion '+token)
for(const token of ['periodPanel','reconcile16','baselineDiff','stateJSON'])assert(app.includes(token),'app '+token)
for(const token of ['periods','lockPeriod','unlockPeriod','reconcile','recordHistory','restoreRecord','checkReview'])assert(main.includes(token),'main '+token)

function baseEng(){
 return {
  projects:[{id:'p1',name:'项目一',status:'在建'}],
  suppliers:[{id:'s1',code:'S1',name:'供应商一'}],
  projectSuppliers:[],
  contracts:[{id:'c1',projectId:'p1',supplierId:'s1',contractNo:'HT-1',name:'合同一',currency:'AOA',amount:1000,amountAOA:1000,status:'履行中'}],
  documents:[],progress:[],
  payments:[{id:'pay1',projectId:'p1',supplierId:'s1',contractId:'c1',payee:'Vendor',amount:100,currency:'AOA',amountAOA:100,status:'已付清',payDate:'2026-11-05'}],
  payables:[{id:'b1',projectId:'p1',supplierId:'s1',contractId:'c1',amount:100,currency:'AOA',confirmDate:'2026-11-02',dueDate:'2026-11-20'}],
  cip:[],transfers:[],assets:[],assetChanges:[],allocations:[]
 }
}
const rec=eng=>({data:[],engineering:eng})
function progressRow(id,month,actual,task=id,plan=100){
 const r={id,projectId:'p1',stage:'主体',taskName:task,month,currency:'AOA',fxRate:1,bookCurrency:'AOA',bookFxRate:1,planAmount:plan,actualAmount:actual,bookAmount:actual,taxMode:'不含税',taxRate:0,amountMode:'截至本月累计'}
 return Object.assign(r,F.progressFields(r))
}
function cipRow(id,proj='p1'){
 const sums=F.amounts({amount:100,currency:'AOA',taxMode:'不含税'})
 return {id,projectId:proj,currency:'AOA',amount:100,taxMode:'不含税',occDate:'2026-11-01',amountAOA:Number(sums.amountAOA)/100,amountNet:Number(sums.amountNet)/100,amountNetAOA:Number(sums.amountNetAOA)/100}
}
const payRow=(id,date='2026-11-05',extra={})=>({id,projectId:'p1',supplierId:'s1',contractId:'',payee:'Vendor',amount:50,currency:'AOA',amountAOA:50,status:'未付款',payDate:date,...extra})
const billRow=(id,date='2026-11-20')=>({id,projectId:'p1',supplierId:'s1',contractId:'',amount:50,currency:'AOA',confirmDate:date,dueDate:date})
const allocRow=(id,paymentId,billId,cents,created='2026-11-10T00:00:00.000Z')=>({id,billId,paymentId,contractId:'c1',supplierId:'s1',projectId:'p1',cents,currency:'AOA',created})

function fresh(prefix,version){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),prefix))
 return {root,db:new Store(root,version)}
}
function cleanup(t){try{t.db.db.close()}catch{}try{fs.rmSync(t.root,{recursive:true,force:true})}catch{}}
function auditRows(db,sql,...args){return db.db.prepare(sql).all(...args)}

// ===== 模块 A：独立财务对账引擎（七项勾稽） =====
{
 const clean=F.reconcile(baseEng(),{data:[]})
 assert.equal(clean.ok,true)
 assert.equal(clean.summary.totalRules,7)
 assert.equal(clean.summary.passedRules,7)
 assert.equal(clean.summary.failedCount,0)
 assert.equal(clean.summary.warningCount,0)
 assert.deepEqual(clean.discrepancies,[])
 assert(Number.isFinite(Date.parse(clean.checkedAt)))
 const keys=['rule','severity','entity','recordId','field','expected','actual','diff','currency','message']
 const has=(r,rule,id)=>r.discrepancies.some(d=>d.rule===rule&&d.severity==='error'&&(!id||d.recordId===id))
 // 1 应付核销超额 / 应付未核销余额
 {const e=baseEng();e.payments.push(payRow('pay2',undefined,{amount:200,amountAOA:200,status:'已付清',contractId:'c1'}))
  e.allocations=[allocRow('a1','pay2','b1',15000)]
  const r=F.reconcile(e,{data:[]})
  assert.equal(r.ok,false);assert.equal(has(r,'payable_allocation_balance','b1'),true)
  const d=r.discrepancies.find(x=>x.rule==='payable_allocation_balance'&&x.recordId==='b1')
  assert.deepEqual(Object.keys(d),keys);assert.equal(d.field,'allocatedAmount');assert.equal(d.expected,'100.00');assert.equal(d.actual,'150.00')
  const e2=baseEng();e2.payables[0].outstandingAmount=1
  const r2=F.reconcile(e2,{data:[]});assert.equal(r2.ok,false);assert(has(r2,'payable_allocation_balance','b1'))
  const e3=baseEng();e3.allocations=[allocRow('a1','missing','b1',100)]
  assert(has(F.reconcile(e3,{data:[]}),'payment_allocation_balance','a1'))}
 // 2 付款核销超额 / 付款未分配余额
 {const e=baseEng();e.payables.push(billRow('b2'))
  e.allocations=[allocRow('a1','pay1','b2',15000)]
  const r=F.reconcile(e,{data:[]})
  assert.equal(r.ok,false);assert.equal(has(r,'payment_allocation_balance','pay1'),true)
  const e2=baseEng();e2.payments[0].unallocatedAmount=1
  assert(has(F.reconcile(e2,{data:[]}),'payment_allocation_balance','pay1'))
  const e3=baseEng();e3.allocations=[allocRow('a1','pay1','missing',100)]
  const r3=F.reconcile(e3,{data:[]});assert(has(r3,'payable_allocation_balance','a1'));assert(!has(r3,'payment_allocation_balance','a1'))}
 // 3 合同执行：超付提示，不阻断；剩余额度不符为错误
 {const e=baseEng();e.contracts[0].remainingAmount=950
  const r=F.reconcile(e,{data:[]});assert.equal(r.ok,false);assert(has(r,'contract_execution','c1'))
  const e2=baseEng();e2.payments.push({...payRow('pay2',undefined,{amount:1200,amountAOA:1200,status:'已付清',contractId:'c1',supplierId:'s1',projectId:'p1'})})
  const r2=F.reconcile(e2,{data:[]});assert.equal(r2.ok,true);assert.equal(r2.summary.warningCount,1)
  const w=r2.discrepancies[0];assert.equal(w.rule,'contract_execution');assert.equal(w.severity,'warning');assert.equal(w.recordId,'c1')
  const e3=baseEng();e3.contracts[0].remainingAmount=900
  assert.equal(F.reconcile(e3,{data:[]}).ok,true)}
 // 4 进度派生字段
 {const g=progressRow('g1','2026-11',50)
  const e=baseEng();e.progress=[g]
  assert.equal(F.reconcile(e,{data:[]}).ok,true)
  const e2=baseEng();e2.progress=[{...g,planAmountNet:g.planAmountNet+1}]
  const r=F.reconcile(e2,{data:[]});assert.equal(r.ok,false);assert(has(r,'progress_amount','g1'))
  const d=r.discrepancies.find(x=>x.rule==='progress_amount');assert.equal(d.field,'planAmountNet')}
 // 5 在建工程归集与转固
 {const c=cipRow('cip1'),a={id:'as1',cardNo:'CARD1',originalValue:100,accumulatedDepreciation:0,residualRate:0,transferDate:'2026-11-30',status:'在用',depreciationMonths:10}
  const e=baseEng();e.cip=[c];e.assets=[a];e.transfers=[{id:'t1',cardNo:'CARD1',amount:50,currency:'AOA',fromProjectIds:['p1'],transferDate:'2026-11-30'}]
  assert.equal(F.reconcile(e,{data:[]}).ok,true)
  const e2=baseEng();e2.cip=[{...c,closingBalance:90}]
  const r=F.reconcile(e2,{data:[]});assert.equal(r.ok,false);assert(has(r,'cip_capitalization','cip1'))
  const e3=baseEng();e3.cip=[c];e3.transfers=[{id:'t1',cardNo:'C1',amount:150,currency:'AOA',fromProjectIds:['p1'],transferDate:'2026-11-30'}]
  const r3=F.reconcile(e3,{data:[]});assert.equal(r3.ok,false);assert(r3.discrepancies.some(x=>x.rule==='cip_capitalization'&&x.recordId==='p1'))
  const e4=baseEng();e4.transfers=[{id:'t1',cardNo:'C1',amount:10,currency:'AOA',fromProjectIds:[],transferDate:'2026-11-30'}]
  assert(has(F.reconcile(e4,{data:[]}),'cip_capitalization','t1'))}
 // 6 固定资产净值与折旧
 {const e=baseEng();e.assets=[{id:'as1',cardNo:'A1',originalValue:100,accumulatedDepreciation:120}]
  assert.equal(F.reconcile(e,{data:[]}).ok,false);assert(has(F.reconcile(e,{data:[]}),'asset_net_value','as1'))
  const e2=baseEng();e2.assets=[{id:'as1',cardNo:'A1',originalValue:100,accumulatedDepreciation:20,netBookValue:90}]
  assert(has(F.reconcile(e2,{data:[]}),'asset_net_value','as1'))
  const e3=baseEng();e3.assets=[{id:'as1',cardNo:'A1',originalValue:100,accumulatedDepreciation:10,residualRate:0,depreciationMonths:10,transferDate:'2024-01-01',status:'在用'}]
  const r3=F.reconcile(e3,{data:[]});assert.equal(r3.ok,true);assert.equal(r3.summary.warningCount,1)
  assert.equal(r3.discrepancies[0].severity,'warning');assert.equal(r3.discrepancies[0].field,'accumulatedDepreciation')}
 // 7 台账、凭证与余额
 {const base={id:'d1',title:'凭证1',module:'账务审核',priority:'中',status:'进行中',company:'公司',period:'2026-11',code:'1001',voucher:'V1',line:'1',currency:'AOA',debit:'10',credit:''}
  const row2={...base,id:'d2',line:'2',debit:'',credit:'5'}
  const r=F.reconcile(baseEng(),{data:[base,row2]})
  assert.equal(r.ok,false);assert(has(r,'ledger_balance','d2'))
  const bad={...base,id:'d3',line:'1',voucher:'V2',opening:'100',debit:'10',credit:'',closing:'120'}
  assert(has(F.reconcile(baseEng(),{data:[bad]}),'ledger_balance','d3'))
  const batch={id:'bt1',kind:1,name:'凭证批次',records:[{company:'公司',period:'2026-11',voucher:'V9',line:'1',currency:'AOA',debit:'10',credit:''}]}
  const r3=F.reconcile(baseEng(),{data:[],batches:[batch]})
  assert.equal(r3.ok,false);assert(r3.discrepancies.some(x=>x.rule==='ledger_balance'&&x.entity==='batches'))
  const good1={...base,id:'d1',line:'1',debit:'10',credit:''},good2={...base,id:'d2',line:'2',debit:'',credit:'10'}
  assert.equal(F.reconcile(baseEng(),{data:[good1,good2]}).ok,true)}
 console.log('PASS Beta9 module A reconcile rules and discrepancy shape')
}

// A 集成：store.reconcile / health / 锁定前对账
{
 const t=fresh('jh-beta9-a-')
 try{
  t.db.set(k,JSON.stringify(rec(baseEng())),'初始化')
  assert.equal(t.db.reconcile().ok,true)
  assert(Number.isInteger(t.db.health()))
  const bad=rec(baseEng());bad.engineering.payables[0].outstandingAmount=1
  t.db.db.prepare("UPDATE desk SET v=json_set(v,'$.engineering.payables',json(?)) WHERE k='deskV1'").run(JSON.stringify(bad.engineering.payables))
  assert.equal(t.db.reconcile().ok,false)
  assert.throws(()=>t.db.health(),/财务对账失败/)
  assert.throws(()=>t.db.lockPeriod('2026-11','结账'),/财务对账存在/)
  assert.equal(t.db.lockedPeriods().length,0)
  t.db.set(k,JSON.stringify(rec(baseEng())),'修复')
  assert.equal(t.db.health()>=0,true)
  console.log('PASS Beta9 module A store reconcile, health integration and lock prerequisite')
 }finally{cleanup(t)}
}

// ===== 模块 B：会计期间锁定 =====
{
 const t=fresh('jh-beta9-b-')
 try{
  const start=baseEng();start.progress=[progressRow('g1','2026-11',50)];start.cip=[cipRow('cip1')]
  start.payments.push(payRow('payDec','2026-12-05'))
  start.payables.push(billRow('bDec','2026-12-20'))
  t.db.set(k,JSON.stringify(rec(start)),'初始化')
  assert.throws(()=>t.db.lockPeriod('2026-13','x'),/YYYY-MM/)
  assert.throws(()=>t.db.lockPeriod('2026-11',' '),/锁定原因/)
  const list=t.db.lockPeriod('2026-11','2026-11 结账')
  assert.equal(list.length,1);assert.equal(list[0].reason,'2026-11 结账')
  assert.deepEqual(t.db.lockedPeriods(),['2026-11'])
  const locked=JSON.parse(t.db.get(k))
  const trySet=(mutate,re)=>{
   const next=structuredClone(locked);mutate(next.engineering)
   assert.throws(()=>t.db.set(k,JSON.stringify(next),'锁定测试'),re||/会计期间 2026-11 已锁定/)
  }
  trySet(e=>e.payments[0].amount=90)
  trySet(e=>e.payments.push(payRow('bad','2026-11-15')))
  trySet(e=>e.payments=e.payments.filter(p=>p.id!=='pay1'))
  trySet(e=>e.payables[0].amount=90)
  trySet(e=>e.payables.push({...billRow('bad2','2026-11-19')}))
  trySet(e=>e.progress[0].actualAmount=60)
  trySet(e=>e.progress.push(progressRow('g2','2026-11',20)))
  trySet(e=>e.cip.push(cipRow('cip2')))
  trySet(e=>e.allocations=[allocRow('a1','pay1','b1',10000)])
  // 解锁期间可正常写入
  const okNext=structuredClone(locked);okNext.engineering.payments.push(payRow('newDec','2026-12-10'))
  t.db.set(k,JSON.stringify(okNext),'正常保存')
  assert(JSON.parse(t.db.get(k)).engineering.payments.some(p=>p.id==='newDec'))
  // 其余实体的期间映射与批次
  const chk=(next,prev)=>assert.throws(()=>gate.checkLocked(next,prev,['2026-11']),/会计期间 2026-11 已锁定/)
  chk({engineering:{transfers:[{id:'t1',transferDate:'2026-11-30'}]},data:[]},{engineering:{transfers:[]},data:[]})
  chk({engineering:{assets:[{id:'as1',transferDate:'2026-11-30'}]},data:[]},{engineering:{assets:[]},data:[]})
  chk({engineering:{assetChanges:[{id:'ch1',changeDate:'2026-11-30'}]},data:[]},{engineering:{assetChanges:[]},data:[]})
  chk({engineering:{allocations:[{id:'a1',created:'2026-11-10T00:00:00.000Z'}]},data:[]},{engineering:{allocations:[]},data:[]})
  chk({engineering:{},data:[{id:'d1',period:'2026-11',voucher:'V1',line:'1',debit:'1'}]},{engineering:{},data:[]})
  const batch={id:'bt1',kind:1,records:[{period:'2026-11',code:'1001',company:'公司',currency:'AOA',voucher:'V1',line:'1',debit:'1',credit:''}]}
  chk({engineering:{},data:[],batches:[batch]},{engineering:{},data:[],batches:[]})
  assert.throws(()=>gate.checkLocked({engineering:{},data:[],batches:[]},{engineering:{},data:[],batches:[batch]},['2026-11']),/已锁定/)
  gate.checkLocked({engineering:{transfers:[{id:'t1',transferDate:'2026-12-30'}]},data:[]},{engineering:{transfers:[]},data:[]},['2026-11'])
  // 解锁需原因、自动备份并记录日志
  const before=auditRows(t.db,"SELECT COUNT(*) AS n FROM audit WHERE rid='解锁会计期间'")[0].n
  const backups=t.db.list().length
  assert.throws(()=>t.db.unlockPeriod('2026-11',''),/必须填写原因/)
  assert.throws(()=>t.db.unlockPeriod('2026-10','x'),/未锁定/)
  t.db.unlockPeriod('2026-11','月结差错更正')
  assert.deepEqual(t.db.lockedPeriods(),[])
  assert(t.db.list().length>backups&&t.db.list().some(x=>x.type==='before'))
  const logs=auditRows(t.db,"SELECT current FROM audit WHERE rid='解锁会计期间' ORDER BY seq DESC LIMIT 1")
  assert.equal(auditRows(t.db,"SELECT COUNT(*) AS n FROM audit WHERE rid='解锁会计期间'")[0].n,before+1)
  assert(logs[0].current.includes('月结差错更正'))
  const edit=JSON.parse(t.db.get(k));Object.assign(edit.engineering.payments.find(p=>p.id==='pay1'),{amount:90,amountAOA:90})
  t.db.set(k,JSON.stringify(edit),'解锁后修改')
  assert.equal(JSON.parse(t.db.get(k)).engineering.payments.find(p=>p.id==='pay1').amount,90)
  // 恢复操作同样受锁定约束
  const restoreValue=JSON.parse(t.db.get(k));Object.assign(restoreValue.engineering.payments.find(p=>p.id==='pay1'),{amount:70,amountAOA:70})
  t.db.lockPeriod('2026-11','二次结账')
  assert.throws(()=>t.db.replace(JSON.stringify(restoreValue),'备份恢复','test.json','跨期恢复'),/会计期间 2026-11 已锁定/)
  assert.equal(JSON.parse(t.db.get(k)).engineering.payments.find(p=>p.id==='pay1').amount,90)
  console.log('PASS Beta9 module B period locking, enforcement, prerequisite and unlock audit')
 }finally{cleanup(t)}
}

// ===== 模块 C：升级与恢复基线对比 =====
{
 const t=fresh('jh-beta9-c-')
 try{
  t.db.set(k,JSON.stringify(rec(baseEng())),'初始化')
  const next=rec(baseEng());next.engineering.payments.push(payRow('pay2','2026-12-05',{contractId:'c1',status:'已付清'}))
  const plan=t.db.preview(JSON.stringify(next))
  assert.equal(typeof plan.hash,'string');assert.equal(plan.baselineDiff.hasChanges,true)
  const bd=plan.baselineDiff
  assert.equal(bd.countChanges>=1,true);assert.equal(bd.amountChanges>=1,true)
  const count=bd.changes.find(c=>c.metric==='count:payments')
  assert.deepEqual({before:count.before,after:count.after,delta:count.delta,kind:count.kind},{before:'1',after:'2',delta:'1',kind:'count'})
  const cur=bd.changes.find(c=>c.metric==='currency:AOA')
  assert.equal(cur.before,'100.00');assert.equal(cur.after,'150.00');assert.equal(cur.delta,'50.00')
  const total=bd.changes.find(c=>c.metric==='total:合同累计已付宽扎')
  assert.equal(total.before,'100.00');assert.equal(total.after,'150.00')
  const same=t.db.preview(t.db.get(k))
  assert.equal(same.baselineDiff.hasChanges,false);assert.equal(same.baselineDiff.countChanges,0);assert.equal(same.baselineDiff.amountChanges,0)
  const direct=Baseline.diff(Baseline.snapshot(rec(baseEng())),Baseline.snapshot(next))
  assert.equal(direct.hasChanges,true);assert.deepEqual(Object.keys(direct),['hasChanges','countChanges','amountChanges','changes'])
  console.log('PASS Beta9 module C preview baselineDiff')
 }finally{cleanup(t)}
}
{
 const t=fresh('jh-beta9-cup-','2.0.0-beta.8')
 try{t.db.set(k,JSON.stringify(rec(baseEng())),'初始化')}finally{t.db.db.close()}
 let db2
 try{
  db2=new Store(t.root,'2.0.0-beta.9')
  assert(db2.lastUpgrade,'版本升级应生成基线对比')
  assert.equal(db2.lastUpgrade.from,'2.0.0-beta.8');assert.equal(db2.lastUpgrade.to,'2.0.0-beta.9')
  assert.equal(db2.lastUpgrade.diff.hasChanges,false)
  assert(db2.list().some(x=>x.type==='upgrade'))
  assert.equal(db2.db.prepare('SELECT version FROM desk_release WHERE id=1').get().version,'2.0.0-beta.9')
  assert(Array.isArray(db2.periodLockInfo()))
  console.log('PASS Beta9 module C version upgrade baseline and backup')
 }finally{try{db2?.db.close()}catch{}fs.rmSync(t.root,{recursive:true,force:true})}
}

// ===== 模块 D：累计异常预警与复核证据 =====
{
 const eng=baseEng()
 // 合同累计超付（及重复提示抑制）
 const paid=baseEng();paid.payments.push({...payRow('pay2',undefined,{amount:1200,amountAOA:1200,status:'已付清',contractId:'c1'})})
 const w1=Rules.warnings(paid,eng)
 assert(w1.some(x=>x.startsWith('复核预警 · 累计超付')))
 const paid2=structuredClone(paid);paid2.payments.push(payRow('payDec','2026-12-05'))
 assert(!Rules.warnings(paid2,paid).some(x=>x.startsWith('复核预警 · 累计超付')))
 assert.equal(Rules.evidenceRequired(w1),true);assert.equal(Rules.evidenceRequired(['修改 付款 x']),false)
 // 进度超限与回退
 const g1=progressRow('q1','2026-01',100,'tasks'),g2=progressRow('q2','2026-01',120,'over')
 const r1=progressRow('r1','2026-01',100,'roll'),r2=progressRow('r2','2026-02',80,'roll')
 const w2=Rules.warnings({...baseEng(),progress:[g1,g2,r1,r2]},{...baseEng(),progress:[]})
 assert(w2.some(x=>x.includes('进度超限')&&x.includes('q2')))
 assert(w2.some(x=>x.includes('进度回退')&&x.includes('r2')))
 // 同供应商重复发票
 const dup1={...payRow('d1','2026-11-01'),supplierId:'s1',invoiceNo:'INV-1'},dup2={...payRow('d2','2026-11-02'),supplierId:'s1',invoiceNo:'ＩＮＶ-１'}
 const w3=Rules.warnings({...baseEng(),payments:[dup1,dup2]},{...baseEng(),payments:[]})
 assert(w3.some(x=>x.startsWith('复核预警 · 发票重复')&&x.includes('d1')&&x.includes('d2')))
 // 汇率偏离超过 20%
 const oldUsd={...payRow('u1','2026-10-01'),currency:'USD',fxRate:900,amount:1,amountAOA:900,contractId:'',supplierId:'s1'}
 const newUsd={...payRow('u2','2026-11-01'),currency:'USD',fxRate:1200,amount:1,amountAOA:1200,contractId:'',supplierId:'s1'}
 const w4=Rules.warnings({...baseEng(),payments:[oldUsd,newUsd]},{...baseEng(),payments:[oldUsd]})
 assert(w4.some(x=>x.startsWith('复核预警 · 汇率偏离')&&x.includes('u2')))
 console.log('PASS Beta9 module D cumulative warnings')
}
{
 const t=fresh('jh-beta9-d-')
 try{
  t.db.set(k,JSON.stringify(rec(baseEng())),'初始化')
  // 硬拦截：超核销、超资本化、折旧超原值减残值
  const overAlloc=rec(baseEng());overAlloc.engineering.payments.push(payRow('pay2',undefined,{amount:200,amountAOA:200,status:'已付清',contractId:'c1'}))
  overAlloc.engineering.allocations=[allocRow('a1','pay2','b1',15000)]
  assert.throws(()=>t.db.set(k,JSON.stringify(overAlloc),'核销测试'),/累计核销超过/)
  const overDep=rec(baseEng());overDep.engineering.assets=[{id:'as1',cardNo:'A1',originalValue:100,accumulatedDepreciation:120}]
  assert.throws(()=>t.db.set(k,JSON.stringify(overDep),'资产测试'),/累计折旧超过原值减残值/)
  const overCap=rec(baseEng());overCap.engineering.cip=[cipRow('cip1')];overCap.engineering.assets=[{id:'as1',cardNo:'CARD1',originalValue:100,accumulatedDepreciation:0,residualRate:0,transferDate:'2026-11-30',status:'在用',depreciationMonths:10}]
  overCap.engineering.transfers=[{id:'tr1',cardNo:'CARD1',amount:150,currency:'AOA',fromProjectIds:['p1'],transferDate:'2026-11-30'}]
  assert.throws(()=>t.db.set(k,JSON.stringify(overCap),'转固测试'),/累计转固超过/)
  assert.equal(JSON.parse(t.db.get(k)).engineering.allocations.length,0)
  // 预警需填写复核原因/证据
  const warn=rec(baseEng());warn.engineering.payments.push({...payRow('over','2026-11-06',{amount:1200,amountAOA:1200,status:'已付清',contractId:'c1'})})
  let decision=true
  t.db.review=()=>decision
  assert.throws(()=>t.db.set(k,JSON.stringify(warn),'工程保存'),/复核依据/)
  assert.equal(JSON.parse(t.db.get(k)).engineering.payments.length,1)
  t.db.set(k,JSON.stringify(warn),'工程保存',undefined,{reason:'核对合同补充协议',voucherRef:'VCH-001'})
  const saved=JSON.parse(t.db.get(k));assert.equal(saved.engineering.payments.length,2)
  const evRow=auditRows(t.db,"SELECT current FROM audit WHERE kind='人工复核' ORDER BY seq DESC LIMIT 1")[0]
  const ev=JSON.parse(evRow.current).evidence
  assert.equal(ev.reason,'核对合同补充协议');assert.equal(ev.voucherRef,'VCH-001')
  assert(Array.isArray(ev.warningType)&&ev.warningType.includes('累计超付'));assert(ev.recordIds.includes('c1'))
  assert(Number.isFinite(Date.parse(ev.reviewedAt)))
  // 弹窗回调对象提供的依据同样可记录
  const warn2=structuredClone(saved);warn2.engineering.payments.find(p=>p.id==='over').amount=1300;warn2.engineering.payments.find(p=>p.id==='over').amountAOA=1300
  decision={ok:true,reason:'弹窗复核确认',voucherRef:'VCH-002'}
  t.db.set(k,JSON.stringify(warn2),'工程保存')
  const ev2=JSON.parse(auditRows(t.db,"SELECT current FROM audit WHERE kind='人工复核' ORDER BY seq DESC LIMIT 1")[0].current).evidence
  assert.equal(ev2.reason,'弹窗复核确认');assert.equal(ev2.voucherRef,'VCH-002')
  decision=false
  const warn3=structuredClone(warn2);const over3=warn3.engineering.payments.find(p=>p.id==='over');over3.amount=1400;over3.amountAOA=1400
  assert.throws(()=>t.db.set(k,JSON.stringify(warn3),'取消测试'),/取消人工复核/)
  assert.equal(JSON.parse(t.db.get(k)).engineering.payments.find(p=>p.id==='over').amount,1300)
  console.log('PASS Beta9 module D hard blocks and review evidence recording')
 }finally{cleanup(t)}
}

// ===== 模块 E：单条记录历史版本与恢复 =====
{
 const t=fresh('jh-beta9-e-')
 try{
  t.db.set(k,JSON.stringify(rec(baseEng())),'初始化')
  const edited=JSON.parse(t.db.get(k));edited.engineering.payments[0].amount=80;edited.engineering.payments[0].amountAOA=80
  t.db.set(k,JSON.stringify(edited),'修改付款')
  let hist=t.db.recordHistory('payments','pay1')
  assert.equal(hist.length>=2,true)
  const mod=hist.find(h=>h.action==='修改')
  assert(mod);assert.equal(mod.source,'修改付款')
  assert(mod.diff.some(d=>d.field==='amount'&&d.before===100&&d.after===80))
  assert.throws(()=>t.db.recordHistory('data','x'),/不支持/)
  assert.throws(()=>t.db.recordHistory('payments',' '),/记录编号/)
  assert.throws(()=>t.db.restoreRecord('allocations','a1',1,'before','x'),/不允许单条恢复/)
  assert.throws(()=>t.db.restoreRecord('payments','pay1',mod.seq,'before',' '),/必须填写原因/)
  assert.throws(()=>t.db.restoreRecord('payments','pay1',mod.seq,'middle','x'),/方向无效/)
  assert.throws(()=>t.db.restoreRecord('payments','pay1',999999,'before','x'),/找不到/)
  const backups=t.db.list().length
  const target=t.db.restoreRecord('payments','pay1',mod.seq,'before','误改恢复')
  assert.equal(target.amount,100)
  assert.equal(JSON.parse(t.db.get(k)).engineering.payments[0].amount,100)
  assert(t.db.list().length>backups&&t.db.list().some(x=>x.type==='before'))
  assert.equal(auditRows(t.db,"SELECT COUNT(*) AS n FROM audit WHERE rid='单条记录恢复'")[0].n,1)
  assert.equal(t.db.reconcile().ok,true)
  // 已锁定期间禁止恢复到该期间历史版本
  hist=t.db.recordHistory('payments','pay1')
  const older=hist.find(h=>h.action==='修改'&&h.after&&h.after.amount===80)
  assert(older)
  t.db.lockPeriod('2026-11','结账')
  assert.throws(()=>t.db.restoreRecord('payments','pay1',older.seq,'after','锁定恢复'),/会计期间 2026-11 已锁定/)
  assert.equal(JSON.parse(t.db.get(k)).engineering.payments[0].amount,100)
  t.db.unlockPeriod('2026-11','更正')
  // 删除后恢复
  const withP2=JSON.parse(t.db.get(k));withP2.engineering.payments.push(payRow('pay2','2026-12-05'))
  t.db.set(k,JSON.stringify(withP2),'新增付款2')
  const withoutP2=JSON.parse(t.db.get(k));withoutP2.engineering.payments=withoutP2.engineering.payments.filter(p=>p.id!=='pay2')
  t.db.set(k,JSON.stringify(withoutP2),'删除付款2')
  const del=t.db.recordHistory('payments','pay2').find(h=>h.action==='删除')
  assert(del&&del.before&&del.before.id==='pay2')
  t.db.restoreRecord('payments','pay2',del.seq,'before','恢复误删')
  assert(JSON.parse(t.db.get(k)).engineering.payments.some(p=>p.id==='pay2'))
  assert.throws(()=>t.db.restoreRecord('payments','pay2',del.seq,'before','重复恢复'),/一致|不存在/)
  // 下游引用完整性：关联合同已删除时，单条恢复必须被完整校验拦截
  const addBase=JSON.parse(t.db.get(k))
  addBase.engineering.projects.push({id:'p2',name:'项目二',status:'在建'})
  addBase.engineering.suppliers.push({id:'s2',code:'S2',name:'供应商二'})
  addBase.engineering.contracts.push({id:'c2',projectId:'p2',supplierId:'s2',contractNo:'HT-2',name:'合同二',currency:'AOA',amount:100,amountAOA:100,status:'履行中'})
  addBase.engineering.payments.push({id:'payX',projectId:'p2',supplierId:'s2',contractId:'c2',payee:'V2',amount:10,currency:'AOA',amountAOA:10,status:'已付清',payDate:'2026-12-08'})
  t.db.set(k,JSON.stringify(addBase),'新增关联记录')
  const delPay=JSON.parse(t.db.get(k));delPay.engineering.payments=delPay.engineering.payments.filter(p=>p.id!=='payX')
  t.db.set(k,JSON.stringify(delPay),'删除付款X')
  const delCon=JSON.parse(t.db.get(k));delCon.engineering.contracts=delCon.engineering.contracts.filter(c=>c.id!=='c2')
  t.db.set(k,JSON.stringify(delCon),'删除合同2')
  const delRow=t.db.recordHistory('payments','payX').find(h=>h.action==='删除')
  assert.throws(()=>t.db.restoreRecord('payments','payX',delRow.seq,'before','恢复关联记录'),/引用不存在的合同/)
  assert(!JSON.parse(t.db.get(k)).engineering.payments.some(p=>p.id==='payX'))
  console.log('PASS Beta9 module E record history, restore, locks and reference integrity')
 }finally{cleanup(t)}
}
console.log('PASS Beta9 baseline, period locks, reconciliation, warnings, evidence and record history')
