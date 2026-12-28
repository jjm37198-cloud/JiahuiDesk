const vm=require('node:vm')
function mock(){
 const els={},get=k=>els[k]??={value:'',innerHTML:'',textContent:'',dataset:{},style:{},
  classList:{add(){},remove(){},toggle(){},contains(){return false}},appendChild(){},replaceChildren(f){this.child=f},setAttribute(){},getAttribute(){return ''},addEventListener(){},removeEventListener(){},querySelectorAll:()=>[],querySelector:get,showModal(){this.open=true},close(){this.open=false},remove(){},click(){},focus(){}}
 const msgListeners=[]
 const docListeners={}
 const ctx=vm.createContext({queueMicrotask,scrollTo(){},innerWidth:1280,crypto,console,alert:()=>{},confirm:()=>true,Blob,TextEncoder,TextDecoder,atob,btoa,
  URL:{createObjectURL:()=>'blob:test',revokeObjectURL(){}},
  document:{getElementById:get,createElement:get,querySelector:get,querySelectorAll:()=>[],body:get('body'),addEventListener(k,f){docListeners[k]=f}},
  setInterval(){},setTimeout(){},clearTimeout(){},
  addEventListener(k,f){if(k==='message')msgListeners.push(f)},FormData:class extends Map{constructor(){super()}}})
 ctx.window=ctx.self=ctx;ctx.run=s=>vm.runInContext(s,ctx);ctx.get=get
 return {ctx,get,msgListeners,docListeners,run:s=>vm.runInContext(s,ctx)}
}
function runHtml(ctx,s){for(const m of s.matchAll(/<script>([\s\S]*?)<\/script>/g))ctx.run(m[1])}
module.exports={mock,runHtml}
