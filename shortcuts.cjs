'use strict'
const fs=require('node:fs'),path=require('node:path')
const {identity}=require('./profile.cjs')
const oldIds=['com.jm.accountingdesk.trial16','com.jm.accountingdesk.trial17']
const same=(a,b)=>path.resolve(a).toLowerCase()===path.resolve(b).toLowerCase()
function scan(desktop,exe,read){
 const files=fs.readdirSync(desktop,{withFileTypes:true})
 const current=[],older=[]
 for(const item of files){
  if(!item.isFile()||! /^(佳慧个人工作台|会计个人工作台|AccountingDesk).*\.lnk$/i.test(item.name))continue
  const link=path.join(desktop,item.name)
  let meta
  try{meta=read(link)}catch{continue}
  if(!meta?.target||meta.args||path.basename(meta.target).toLowerCase()!==identity.exe.toLowerCase()+'.exe')continue
  if(same(meta.target,exe))current.push(link)
  else if(oldIds.includes(meta.appUserModelId))older.push(link)
 }
 const keep=current.find(x=>path.basename(x)===identity.product+'.lnk')||current[0]
 return {keep,links:keep?[...current.filter(x=>x!==keep),...older]:[]}
}
function organize(desktop,exe,shell,confirm){
 const scanNow=()=>scan(desktop,exe,p=>shell.readShortcutLink(p))
 const {keep,links}=scanNow()
 if(!keep)return '未找到指向当前程序的桌面快捷方式，已保留全部入口。'
 if(!links.length)return '没有可确认的旧入口，未移动文件。'
 if(!confirm(keep,links))return '已取消，未移动文件。'
 const now=scanNow()
 if(now.keep!==keep||links.some(p=>!now.links.includes(p)))throw Error('快捷方式已变化，请重新检查')
 const dest=fs.mkdtempSync(path.join(desktop,'佳慧旧快捷方式-'))
 for(const link of links){
  try{fs.renameSync(link,path.join(dest,path.basename(link)))}
  catch{throw Error('部分入口未能移动。已整理的快捷方式保存在 '+dest)}
 }
 return '已移动 '+links.length+' 个旧入口。可从此处移回桌面：'+dest
}
module.exports={scan,organize}
