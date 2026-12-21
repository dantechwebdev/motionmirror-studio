import {FaceLandmarker,PoseLandmarker,HandLandmarker,DrawingUtils} from '@mediapipe/tasks-vision'
import type {Frame} from './motion'
export function drawFrame(x:CanvasRenderingContext2D,f:Frame){const d=new DrawingUtils(x)
 f.face.forEach(l=>d.drawConnectors(l,FaceLandmarker.FACE_LANDMARKS_CONTOURS,{color:'#8fd3ff',lineWidth:1}))
 f.pose.forEach(l=>d.drawConnectors(l,PoseLandmarker.POSE_CONNECTIONS,{color:'#ffc857',lineWidth:3}))
 f.hands.forEach(l=>d.drawConnectors(l,HandLandmarker.HAND_CONNECTIONS,{color:'#ff6b9d',lineWidth:3}))}
export async function createTracker(){
 const w=new Worker(new URL('./worker.ts',import.meta.url),{type:'module'})
 const next=<T>()=>new Promise<T>((ok,no)=>{w.onmessage=e=>e.data.error?no(new Error(e.data.error)):ok(e.data);w.onerror=()=>no(new Error('worker failed'))})
 await next().catch(e=>{w.terminate();throw e})
 return{
  async detect(v:HTMLVideoElement,now:number,t:number){const bitmap=await createImageBitmap(v),r=next<{frame:Frame}>();w.postMessage({bitmap,now,t},[bitmap]);return(await r).frame},
  close(){w.terminate()}
 }
}
