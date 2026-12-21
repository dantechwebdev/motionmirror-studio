import {FaceLandmarker,PoseLandmarker,HandLandmarker,DrawingUtils} from '@mediapipe/tasks-vision'
import type {Frame} from './motion'

export function drawFrame(x:CanvasRenderingContext2D,f:Frame){
 const d=new DrawingUtils(x)
 f.face.forEach(l=>d.drawConnectors(l,FaceLandmarker.FACE_LANDMARKS_CONTOURS,{color:'#8fd3ff',lineWidth:1}))
 f.pose.forEach(l=>d.drawConnectors(l,PoseLandmarker.POSE_CONNECTIONS,{color:'#ffc857',lineWidth:3}))
 f.hands.forEach(l=>d.drawConnectors(l,HandLandmarker.HAND_CONNECTIONS,{color:'#ff6b9d',lineWidth:3}))
}

export async function createTracker(){
 const w=new Worker(new URL('./worker.ts',import.meta.url),{type:'module'})
 let pending:((value:any)=>void)|undefined,rejectPending:((reason:Error)=>void)|undefined
 const cleanup=()=>{w.onmessage=null;w.onerror=null;w.onmessageerror=null}
 const next=<T>()=>new Promise<T>((resolve,reject)=>{
  pending=resolve;rejectPending=reject
  w.onmessage=e=>{
   if(e.data?.error){reject(new Error(e.data.error));return}
   resolve(e.data)
  }
  w.onerror=e=>reject(new Error(e.message||e.error?.message||'Motion worker crashed while loading MediaPipe.'))
  w.onmessageerror=()=>reject(new Error('Motion worker returned an unreadable message.'))
 })
 try{await next<{ready:true,delegate:'GPU'|'CPU'}>()}
 catch(error){w.terminate();throw error}
 return{
  async detect(v:HTMLVideoElement,now:number,t:number){
   const bitmap=await createImageBitmap(v)
   const result=next<{frame:Frame}>()
   w.postMessage({bitmap,now,t},[bitmap])
   try{return (await result).frame}
   catch(error){throw new Error(error instanceof Error?error.message:String(error))}
  },
  close(){cleanup();w.terminate()}
 }
}
