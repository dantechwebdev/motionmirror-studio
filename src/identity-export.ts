import type {Recording} from './motion'
import {coverage,toCsv} from './motion'

export type IdentityAssetKey='video'|'motion-json'|'motion-csv'|'reference-stills'|'manifest'|'readme'
export type IdentityAsset={key:IdentityAssetKey;name:string;description:string;blob:Blob}
export type IdentitySelection=Record<IdentityAssetKey,boolean>

const encoder=new TextEncoder()
const u16=(n:number)=>{const b=new Uint8Array(2);new DataView(b.buffer).setUint16(0,n,true);return b}
const u32=(n:number)=>{const b=new Uint8Array(4);new DataView(b.buffer).setUint32(0,n>>>0,true);return b}
const crcTable=(()=>{const table=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;table[n]=c>>>0}return table})()
async function crc32(blob:Blob){let crc=0xffffffff;for(let offset=0;offset<blob.size;offset+=1024*1024){const bytes=new Uint8Array(await blob.slice(offset,offset+1024*1024).arrayBuffer());for(const byte of bytes)crc=crcTable[(crc^byte)&255]^(crc>>>8)}return(crc^0xffffffff)>>>0}
function dateParts(timestamp:number){const d=new Date(timestamp),time=(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1),date=((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate();return{time,date}}
function localHeader(name:Uint8Array,size:number,crc:number,time:number,date:number){return new Uint8Array([u32(0x04034b50),u16(20),u16(0x0800),u16(0),u16(time),u16(date),u32(crc),u32(size),u32(size),u16(name.length),u16(0),name].flatMap(x=>Array.from(x)))}
function centralHeader(name:Uint8Array,size:number,crc:number,time:number,date:number,offset:number){return new Uint8Array([u32(0x02014b50),u16(20),u16(20),u16(0x0800),u16(0),u16(time),u16(date),u32(crc),u32(size),u32(size),u16(name.length),u16(0),u16(0),u16(0),u16(0),u32(0),u32(offset),name].flatMap(x=>Array.from(x)))}

export async function referenceStills(videoBlob:Blob,count=5):Promise<Blob[]>{
 const url=URL.createObjectURL(videoBlob),video=document.createElement('video')
 video.muted=true;video.preload='auto';video.src=url
 try{
  if(video.readyState<1)await new Promise<void>((resolve,reject)=>{video.onloadedmetadata=()=>resolve();video.onerror=()=>reject(new Error('Could not read the source video for reference stills.'))})
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  if(!ctx)throw new Error('Canvas is unavailable for reference stills.')
  canvas.width=video.videoWidth;canvas.height=video.videoHeight
  if(video.readyState<2)await new Promise<void>((resolve,reject)=>{video.onloadeddata=()=>resolve();video.onerror=()=>reject(new Error('Could not decode the source video.'))})
  const duration=Number.isFinite(video.duration)?video.duration:0
  const times=Array.from({length:count},(_,i)=>duration*(count===1?0:i/(count-1)))
  const stills:Blob[]=[]
  for(const time of times){
   if(Math.abs(video.currentTime-time)>0.01){
    await new Promise<void>((resolve,reject)=>{video.onseeked=()=>resolve();video.onerror=()=>reject(new Error('Could not seek the source video.'));video.currentTime=time})
   }
   ctx.drawImage(video,0,0,canvas.width,canvas.height)
   const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Could not encode a reference still.')),'image/jpeg',0.92))
   stills.push(blob)
  }
  return stills
 }finally{URL.revokeObjectURL(url);video.removeAttribute('src');video.load()}
}

export async function buildIdentityAssets(r:Recording,includeStills=true):Promise<IdentityAsset[]>{
 const ext=r.video.type.includes('mp4')?'mp4':'webm',c=coverage(r.frames)
 const assets:IdentityAsset[]=[
  {key:'video',name:'source-video.'+ext,description:'Original camera recording with synchronized microphone audio.',blob:r.video},
  {key:'motion-json',name:'motion.json',description:'Timestamped facial, pose, hand and head landmark data.',blob:new Blob([JSON.stringify({schema:'motionmirror.motion.v1',width:r.width,height:r.height,durationSeconds:r.duration,frames:r.frames},null,2)],{type:'application/json'})},
  {key:'motion-csv',name:'motion.csv',description:'Tabular landmark data for analysis and conversion.',blob:new Blob([toCsv(r.frames)],{type:'text/csv'})}
 ]
 if(includeStills){
  const stills=await referenceStills(r.video)
  stills.forEach((blob,i)=>assets.push({key:'reference-stills',name:`visual/reference-${String(i+1).padStart(2,'0')}.jpg`,description:'Sampled visual reference frame. Not a 3D scan or trained identity model.',blob}))
 }
 const manifest={format:'MotionMirror Portable Human Identity Package',formatVersion:1,createdAt:new Date().toISOString(),identity:{id:r.id,displayName:r.title,profileVersion:1},capture:{recordedAt:new Date(r.created).toISOString(),durationSeconds:r.duration,width:r.width,height:r.height,videoMimeType:r.video.type,frameCount:r.frames.length},coverage:{facePercent:c.face,bodyPercent:c.pose,handsPercent:c.hands},assets:assets.map(a=>({path:a.name,mediaType:a.blob.type,bytes:a.blob.size,description:a.description})),capabilities:{originalAudioEmbeddedInVideo:true,separateAudioStem:false,transcript:false,voiceModel:false,'3dAvatar':false,facialExpressionRig:false},motion:{schema:'motionmirror.motion.v1',coordinates:'MediaPipe normalized landmarks',timestamps:'milliseconds'},portability:{note:'This package contains source media and captured landmark data. AI providers may require their own reference formats, consent checks, model training or conversion steps.'}}
 assets.push({key:'manifest',name:'manifest.json',description:'Machine-readable package manifest and capture coverage.',blob:new Blob([JSON.stringify(manifest,null,2)],{type:'application/json'})})
 assets.push({key:'readme',name:'README.txt',description:'Package guide, limitations and interoperability notes.',blob:new Blob([`MotionMirror Portable Human Identity Package

This package contains source footage, synchronized original microphone audio,
sampled visual reference stills, and timestamped MediaPipe landmark data.

IMPORTANT LIMITATIONS
- The video contains the original microphone audio. No separate WAV stem is extracted.
- No transcript, trained voice model, 3D avatar, or facial animation rig is included.
- Reference stills are sampled from the recording; they are not a multi-angle 3D scan.
- Motion landmarks are normalized tracking coordinates, not a guaranteed motion-transfer format.
- AI providers have different input requirements. Use the manifest and convert assets
  to the target provider's accepted format. Do not assume every provider accepts this ZIP.

The person represented by this package must authorize its creation and use.
Respect their consent and any usage restrictions agreed with them.
`],{type:'text/plain'})})
 return assets
}

export async function createIdentityZip(assets:IdentityAsset[],timestamp=Date.now()):Promise<Blob>{
 if(assets.length>65535)throw new Error('Too many files for this ZIP export.')
 const chunks:BlobPart[]=[],central:Uint8Array[]=[];let offset=0
 const {time,date}=dateParts(timestamp)
 for(const asset of assets){
  if(asset.blob.size>0xffffffff||offset>0xffffffff)throw new Error('This ZIP format supports files and archives up to 4 GB. Export large source files individually.')
  const name=encoder.encode(asset.name),crc=await crc32(asset.blob),header=localHeader(name,asset.blob.size,crc,time,date)
  chunks.push(header,asset.blob);central.push(centralHeader(name,asset.blob.size,crc,time,date,offset));offset+=header.length+asset.blob.size
 }
 const centralSize=central.reduce((sum,h)=>sum+h.length,0)
 if(centralSize>0xffffffff||offset>0xffffffff)throw new Error('This ZIP format supports archives up to 4 GB. Export large source files individually.')
 const end=new Uint8Array([u32(0x06054b50),u16(0),u16(0),u16(assets.length),u16(assets.length),u32(centralSize),u32(offset),u16(0)].flatMap(x=>Array.from(x)))
 chunks.push(...central,end)
 return new Blob(chunks,{type:'application/zip'})
}
