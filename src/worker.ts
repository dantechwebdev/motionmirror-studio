import {FilesetResolver,FaceLandmarker,PoseLandmarker,HandLandmarker} from '@mediapipe/tasks-vision'
import {headAngles} from './motion'

// MediaPipe may dynamically import its WASM factory from inside the worker.
Object.assign(self,{import:async(url:string)=>{Object.assign(self,{ModuleFactory:(await import(/* @vite-ignore */ url)).default})}})
const MODEL_BASE='https://storage.googleapis.com/mediapipe-models/'
const WASM_BASE='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm'

async function load(delegate:'GPU'|'CPU'){
 const fs=await FilesetResolver.forVisionTasks(WASM_BASE)
 const options=(path:string)=>({baseOptions:{modelAssetPath:MODEL_BASE+path,delegate},runningMode:'VIDEO' as const})
 const created:Array<{close:()=>void}>=[]
 try{
  const face=await FaceLandmarker.createFromOptions(fs,{...options('face_landmarker/face_landmarker/float16/1/face_landmarker.task'),outputFacialTransformationMatrixes:true})
  created.push(face)
  const pose=await PoseLandmarker.createFromOptions(fs,options('pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'))
  created.push(pose)
  const hands=await HandLandmarker.createFromOptions(fs,{...options('hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'),numHands:2})
  created.push(hands)
  return {face,pose,hands}
 }catch(error){
  created.forEach(task=>task.close())
  throw error
 }
}

const ready=load('GPU').then(models=>({models,delegate:'GPU' as const})).catch(async gpuError=>{
 try{return {models:await load('CPU'),delegate:'CPU' as const}}
 catch(cpuError){throw new Error(`GPU initialization failed: ${errorText(gpuError)} | CPU fallback failed: ${errorText(cpuError)}`)}
})
function errorText(error:unknown){return error instanceof Error?error.message:String(error)}
ready.then(({delegate})=>postMessage({ready:true,delegate}),error=>postMessage({error:errorText(error)}))

onmessage=async({data:{bitmap,now,t}})=>{
 try{
  const {models:{face,pose,hands}}=await ready
  const result=face.detectForVideo(bitmap,now)
  postMessage({frame:{t,face:result.faceLandmarks,head:headAngles(result.facialTransformationMatrixes[0]?.data),pose:pose.detectForVideo(bitmap,now).landmarks,hands:hands.detectForVideo(bitmap,now).landmarks}})
 }catch(error){postMessage({error:errorText(error)})}
 finally{bitmap?.close()}
}
