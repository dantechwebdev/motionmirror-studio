import type {Recording} from './motion'
const open=()=>new Promise<IDBDatabase>((ok,no)=>{const r=indexedDB.open('motionmirror',1);r.onupgradeneeded=()=>r.result.createObjectStore('rec',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
async function run<T>(mode:IDBTransactionMode,op:(s:IDBObjectStore)=>IDBRequest<T>){const db=await open();return new Promise<T>((ok,no)=>{const tx=db.transaction('rec',mode),r=op(tx.objectStore('rec'));tx.oncomplete=()=>{db.close();ok(r.result)};tx.onabort=()=>{db.close();no(tx.error)}})}
export const all=()=>run<Recording[]>('readonly',s=>s.getAll())
export const put=(r:Recording)=>run('readwrite',s=>s.put(r))
export const remove=(id:string)=>run('readwrite',s=>s.delete(id))
export const clear=()=>run('readwrite',s=>s.clear())
