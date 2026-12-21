import {FilesetResolver,FaceLandmarker,PoseLandmarker,HandLandmarker} from '@mediapipe/tasks-vision'
import {headAngles} from './motion'
// A cached ES module does not re-run, so hand MediaPipe the factory on every load.
Object.assign(self,{import:async(url:string)=>{Object.assign(self,{ModuleFactory:(await import(/* @vite-ignore */ url)).default})}})
const M='https://storage.googleapis.com/mediapipe-models/'
async function load(delegate:'GPU'|'CPU'){
 const fs=await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm',true)
 const o=(p:string)=>({baseOptions:{modelAssetPath:M+p,delegate},runningMode:'VIDEO' as const})
 const created:Array<{close:()=>void}>=[]
 try{
  const face=await FaceLandmarker.createFromOptions(fs,{...o('face_landmarker/face_landmarker/float16/1/face_landmarker.task'),outputFacialTransformationMatrixes:true})
  created.push(face)
  const pose=await PoseLandmarker.createFromOptions(fs,o('pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'))
  created.push(pose)
  const hands=await HandLandmarker.createFromOptions(fs,{...o('hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'),numHands:2})
  created.push(hands)
  return [face,pose,hands] as const
 }catch(error){
  created.forEach(task=>task.close())
  throw error
 }
}
const ready=load('GPU').catch(()=>load('CPU'))
ready.then(()=>postMessage({ready:true}),e=>postMessage({error:String(e)}))
onmessage=async({data:{bitmap,now,t}})=>{try{const [face,pose,hand]=await ready,f=face.detectForVideo(bitmap,now)
 postMessage({frame:{t,face:f.faceLandmarks,head:headAngles(f.facialTransformationMatrixes[0]?.data),pose:pose.detectForVideo(bitmap,now).landmarks,hands:hand.detectForVideo(bitmap,now).landmarks}})
}catch(e){postMessage({error:String(e)})}finally{bitmap.close()}}
