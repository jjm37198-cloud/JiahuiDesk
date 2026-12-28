'use strict'
const path=require('node:path'),fs=require('node:fs')
const {identity}=require('./profile.cjs')
function verify(pkg){
 const b=pkg.build
 if(b?.nsis?.deleteAppDataOnUninstall!==false||b.nsis.perMachine!==false||b.nsis.oneClick!==true||
    b.appId!==identity.appId||b.win?.executableName!==identity.exe||b.nsis.createDesktopShortcut!=="always"||pkg.name!=='jm-accounting-desk'||b.productName!==identity.product||b.nsis.script||b.nsis.include!=='preserve.nsh')
  throw Error('安装身份或卸载保留策略发生变化，停止构建，请复核升级路径')
}
function physical(file){
 let dir=path.resolve(file),tail=[]
 for(;;){
  try{fs.lstatSync(dir);break}catch(e){
   if(e.code!=='ENOENT'||path.dirname(dir)===dir)throw e
   tail.unshift(path.basename(dir));dir=path.dirname(dir)
  }
 }
 return path.join(fs.realpathSync.native(dir),...tail)
}
function separate(install,profile){
 for(const rel of [path.relative(path.resolve(install),path.resolve(profile)),path.relative(physical(install),physical(profile))])
 if(!path.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep))throw Error('数据目录位于安装目录中，无法保障卸载安全')
}
function protect(install,root,cache){
 for(const entry of [root,path.join(root,'accounting.sqlite'),path.join(root,'backups'),path.join(root,'local-safety.json'),cache])separate(install,entry)
 const settings=path.join(root,'local-safety.json')
 if(fs.existsSync(settings)){
  const folder=JSON.parse(fs.readFileSync(settings,'utf8')).folder
  if(folder)separate(install,folder)
 }
}
module.exports={verify,separate,protect}
if(require.main===module)verify(require('./package.json'))
