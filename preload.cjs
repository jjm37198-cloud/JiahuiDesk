const {ipcRenderer,contextBridge}=require('electron')
contextBridge.exposeInMainWorld('desk',(...args)=>{
 const response=ipcRenderer.sendSync('desk',...args)
 if(response.error)throw Error(response.error)
 return response.value
})
contextBridge.exposeInMainWorld('deskAsync',(op,k,v)=>ipcRenderer.invoke('desk-maintain',op,k,v))
