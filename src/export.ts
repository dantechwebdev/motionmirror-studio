import {drawFrame} from './tracker'
import type {Recording} from './motion'
export const save=(b:Blob,name:string)=>{const url=URL.createObjectURL(b),a=document.createElement('a');a.href=url;a.download=name;a.hidden=true;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
export const mime=()=>typeof MediaRecorder==='undefined'?undefined:['video/mp4;codecs=avc1,mp4a.40.2','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
// Re-records the chosen segment in real time, optionally burning in the landmarks.
export async function render(r:Recording,start:number,end:number,overlay:boolean){
 if(typeof MediaRecorder==='undefined'||typeof AudioContext==='undefined')throw new Error('This browser does not support video export.')
 if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start||end>r.duration+0.25)throw new Error('Choose a valid clip range within the recording.')
 const ac=new AudioContext(),v=document.createElement('video'),url=URL.createObjectURL(r.video)
 const once=(e:string)=>new Promise((ok,no)=>{v.addEventListener(e,ok,{once:true});v.addEventListener('error',()=>no(new Error('video could not be read')),{once:true})})
 try{
  await ac.resume();v.src=url;v.playsInline=true;await once('loadeddata')
  if(start>0){const p=once('seeked');v.currentTime=start;await p}
  const c=document.createElement('canvas');c.width=r.width;c.height=r.height
  const x=c.getContext('2d')!,dest=ac.createMediaStreamDestination(),type=mime();ac.createMediaElementSource(v).connect(dest)
  const rec=new MediaRecorder(new MediaStream([...c.captureStream(30).getVideoTracks(),...dest.stream.getAudioTracks()]),type?{mimeType:type}:{}),chunks:Blob[]=[]
  rec.ondataavailable=e=>chunks.push(e.data)
  const done=new Promise(ok=>rec.onstop=ok)
  let i=0
  const paint=()=>{x.drawImage(v,0,0,c.width,c.height)
   if(overlay){while(r.frames[i+1]?.t<=v.currentTime*1000)i++;if(r.frames[i])drawFrame(x,r.frames[i])}
   if(v.currentTime>=end||v.ended){rec.stop();v.pause()}else requestAnimationFrame(paint)}
  await v.play();rec.start();paint();await done
  return new Blob(chunks,{type:rec.mimeType})
 }finally{URL.revokeObjectURL(url);ac.close()}
}
