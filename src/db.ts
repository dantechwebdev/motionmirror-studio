import type {Recording} from './motion'

const open=()=>new Promise<IDBDatabase>((ok,no)=>{
 const request=indexedDB.open('motionmirror',1)
 request.onupgradeneeded=()=>{
  if(!request.result.objectStoreNames.contains('rec'))request.result.createObjectStore('rec',{keyPath:'id'})
 }
 request.onsuccess=()=>{
  request.result.onversionchange=()=>request.result.close()
  ok(request.result)
 }
 request.onerror=()=>no(request.error??new Error('Could not open local recording storage'))
 request.onblocked=()=>no(new Error('Recording storage is blocked by another open tab. Close other MotionMirror tabs and retry.'))
})

async function run<T>(mode:IDBTransactionMode,op:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
 const database=await open()
 return new Promise<T>((ok,no)=>{
  let request:IDBRequest<T>
  let settled=false
  const fail=(error:unknown)=>{if(!settled){settled=true;database.close();no(error)}}
  try{
   const transaction=database.transaction('rec',mode)
   request=op(transaction.objectStore('rec'))
   request.onerror=()=>fail(request.error??new Error('Recording storage request failed'))
   transaction.oncomplete=()=>{if(!settled){settled=true;database.close();ok(request.result)}}
   transaction.onabort=()=>fail(transaction.error??new Error('Recording storage transaction was aborted'))
   transaction.onerror=()=>fail(transaction.error??new Error('Recording storage transaction failed'))
  }catch(error){fail(error)}
 })
}

export const all=()=>run<Recording[]>('readonly',store=>store.getAll())
export const put=(recording:Recording)=>run<IDBValidKey>('readwrite',store=>store.put(recording))
export const remove=(id:string)=>run<undefined>('readwrite',store=>store.delete(id))
export const clear=()=>run<undefined>('readwrite',store=>store.clear())
