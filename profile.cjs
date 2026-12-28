'use strict'
const fs=require('node:fs'),path=require('node:path')
const identity=Object.freeze({appId:'com.jm.accountingdesk.trial18',exe:'AccountingDesk',product:'佳慧个人工作台 融合试用版',suffix:'-Trial18'})
const legacy=['-Trial17','-Trial16','']
function profile(base){
 const root=base+identity.suffix
 const file=dir=>path.join(dir,'accounting.sqlite')
 if(fs.existsSync(file(root))){
  if(!fs.statSync(file(root)).size)throw Error('当前数据库是空文件，已停止启动，请检查备份。')
  return {root,sources:[]}
 }
 if(fs.existsSync(root)&&fs.readdirSync(root).length)throw Error('数据目录中存在文件但缺少 accounting.sqlite，已停止创建空库。请检查 '+root)
 const sources=legacy.map(s=>base+s).filter(d=>fs.existsSync(file(d)))
 return {root,sources}
}
function open(base,choose){
 const {root,sources}=profile(base)
 if(!sources.length)return new (require('./store.cjs'))(root)
 const selected=choose(sources)
 if(selected===null)return null
 if(selected===false)return new (require('./store.cjs'))(root)
 if(!sources.includes(selected))throw Error('旧库来源无效')
 const db=path.join(selected,'accounting.sqlite')
 if(!fs.statSync(db).size)throw Error('旧库为空文件，已取消迁移')
 return require('./trial.cjs')(root,selected,()=>true,true)
}
module.exports={identity,profile,open}
