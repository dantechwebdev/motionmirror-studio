import type {Recording} from './motion'
import {coverage,toCsv} from './motion'

type ZipEntry={name:string;data:Blob}
const encoder=new TextEncoder()
const u16=(n:number)=>{const b=new Uint8Array(2);new DataView(b.buffer).setUint16(0,n,true);return b}
const u32=(n:number)=>{const b=new Uint8Array(4);new DataView(b.buffer).setUint32(0,n>>>0,true);return b}
const crcTable=(()=>{const table=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;table[n]=c>>>0}return table})()
async function crc32(blob:Blob){let crc=0xffffffff;for(let offset=0;offset<blob.size;offset+=1024*1024){const bytes=new Uint8Array(await blob.slice(offset,offset+1024*1024).arrayBuffer());for(const byte of bytes)crc=crcTable[(crc^byte)&255]^(crc>>>8)}return(crc^0xffffffff)>>>0}
function dateParts(timestamp:number){const d=new Date(timestamp),time=(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1),date=((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate();return{time,date}}
function localHeader(name:Uint8Array,size:number,crc:number,time:number,date:number){return new Uint8Array([u32(0x04034b50),u16(20),u16(0x0800),u16(0),u16(time),u16(date),u32(crc),u32(size),u32(size),u16(name.length),u16(0),name].flatMap(x=>Array.from(x)))}
function centralHeader(name:Uint8Array,size:number,crc:number,time:number,date:number,offset:number){return new Uint8Array([u32(0x02014b50),u16(20),u16(20),u16(0x0800),u16(0),u16(time),u16(date),u32(crc),u32(size),u32(size),u16(name.length),u16(0),u16(0),u16(0),u16(0),u32(0),u32(offset),name].flatMap(x=>Array.from(x)))}
export async function performancePack(r:Recording){
 const ext=r.video.type.includes('mp4')?'mp4':'webm',c=coverage(r.frames),name=r.title.replace(/[^\w.-]+/g,'_')
 const manifest={format:'MotionMirror Human Performance Pack',formatVersion:1,createdAt:new Date().toISOString(),capture:{id:r.id,title:r.title,recordedAt:new Date(r.created).toISOString(),durationSeconds:r.duration,width:r.width,height:r.height,videoMimeType:r.video.type,videoFile:'source-video.'+ext,motionFile:'motion.json',motionCsvFile:'motion.csv'},audio:{included:true,source:'Original synchronized audio track inside source video',separateAudioFile:false,transcriptIncluded:false,transcriptFile:null},tracking:{frameCount:r.frames.length,faceCoveragePercent:c.face,bodyCoveragePercent:c.pose,handCoveragePercent:c.hands,coordinateSystem:'MediaPipe normalized landmarks; frame timestamps in milliseconds'},identity:{referenceImagesIncluded:false,appearanceDescriptionIncluded:false,note:'This pack preserves recorded performance data, not a trained voice clone or persistent visual identity model.'}}
 const entries:ZipEntry[]=[
  {name:'source-video.'+ext,data:r.video},
  {name:'motion.json',data:new Blob([JSON.stringify({width:r.width,height:r.height,duration:r.duration,frames:r.frames})],{type:'application/json'})},
  {name:'motion.csv',data:new Blob([toCsv(r.frames)],{type:'text/csv'})},
  {name:'manifest.json',data:new Blob([JSON.stringify(manifest,null,2)],{type:'application/json'})},
  {name:'README.txt',data:new Blob(['MotionMirror Human Performance Pack\n\nThe source video contains the original synchronized camera and microphone recording.\nMotion JSON and CSV contain timestamped face, pose, hand and head data.\nNo speech transcription, separate audio stem, voice-clone model or identity reference photos are generated.\nUse the manifest to understand files, timing and tracking coverage.\n'],{type:'text/plain'})}
 ]
 const chunks:BlobPart[]=[],central:Uint8Array[]=[];let offset=0
 const {time,date}=dateParts(r.created)
 for(const entry of entries){const n=encoder.encode(entry.name),crc=await crc32(entry.data),header=localHeader(n,entry.data.size,crc,time,date);chunks.push(header,entry.data);central.push(centralHeader(n,entry.data.size,crc,time,date,offset));offset+=header.length+entry.data.size}
 const centralSize=central.reduce((sum,h)=>sum+h.length,0),end=new Uint8Array([u32(0x06054b50),u16(0),u16(0),u16(entries.length),u16(entries.length),u32(centralSize),u32(offset),u16(0)].flatMap(x=>Array.from(x)))
 chunks.push(...central,end)
 return new Blob(chunks,{type:'application/zip'})
}
