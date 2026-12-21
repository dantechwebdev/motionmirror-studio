import {drawFrame} from './tracker'
import type {Recording} from './motion'
export const save=(b:Blob,name:string)=>{const url=URL.createObjectURL(b),a=document.createElement('a');a.href=url;a.download=name;a.hidden=true;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
export const mime=()=>typeof MediaRecorder==='undefined'?undefined:['video/mp4;codecs=avc1,mp4a.40.2','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
// Re-records the chosen segment in real time, optionally burning in the landmarks.
export async function render(r:Recording,start:number,end:number,overlay:boolean){
 if(typeof MediaRecorder==='undefined'||typeof AudioContext==='undefined')throw new Error('This browser does not support video export.')
 if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start||end>r.duration+0.25)throw new Error('Choose a valid clip range within the recording.')
 const ac=new AudioContext(),v=document.createElement('video'),url=URL.createObjectURL(r.video)
 let animation=0,recorder:MediaRecorder|undefined
 const once=(event:string)=>new Promise<void>((resolve,reject)=>{
  v.addEventListener(event,()=>resolve(),{once:true})
  v.addEventListener('error',()=>reject(new Error('Video could not be read.')),{once:true})
 })
 try{
  await ac.resume()
  v.src=url;v.playsInline=true
  await once('loadeddata')
  if(start>0){const seeking=once('seeked');v.currentTime=start;await seeking}
  const canvas=document.createElement('canvas')
  canvas.width=r.width;canvas.height=r.height
  const context=canvas.getContext('2d')
  if(!context)throw new Error('Could not create the export canvas.')
  const destination=ac.createMediaStreamDestination(),type=mime()
  ac.createMediaElementSource(v).connect(destination)
  const stream=new MediaStream([...canvas.captureStream(30).getVideoTracks(),...destination.stream.getAudioTracks()])
  recorder=new MediaRecorder(stream,type?{mimeType:type}:{})
  const chunks:Blob[]=[]
  recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data)}
  let rejectExport:(reason:Error)=>void=()=>{}
  const done=new Promise<void>((resolve,reject)=>{
   recorder!.onstop=()=>resolve()
   recorder!.onerror=()=>reject(new Error('The browser stopped the export because of a recording error.'))
   rejectExport=reject
  })
  let frameIndex=0
  const stop=()=>{
   if(recorder&&recorder.state!=='inactive')recorder.stop()
   v.pause()
  }
  const paint=()=>{
   try{
    context.drawImage(v,0,0,canvas.width,canvas.height)
    if(overlay){
     while(r.frames[frameIndex+1]?.t<=v.currentTime*1000)frameIndex++
     if(r.frames[frameIndex])drawFrame(context,r.frames[frameIndex])
    }
    if(v.currentTime>=end||v.ended)stop()
    else animation=requestAnimationFrame(paint)
   }catch(error){
    try{stop()}catch{/* recorder may already be stopped */}
    rejectExport(error instanceof Error?error:new Error('Video rendering failed.'))
   }
  }
  await v.play()
  recorder.start()
  paint()
  await done
  return new Blob(chunks,{type:recorder.mimeType||type||'video/webm'})
 }finally{
  cancelAnimationFrame(animation)
  if(recorder&&recorder.state!=='inactive'){try{recorder.stop()}catch{/* already stopped */}}
  v.pause()
  URL.revokeObjectURL(url)
  await ac.close().catch(()=>undefined)
 }
}
