import {createRoot} from 'react-dom/client'
import {useEffect,useRef,useState} from 'react'
import {createTracker,drawFrame} from './tracker'
import {Review,Settings} from './panels'
import {loadSettings} from './settings'
import {save,mime} from './export'
import {coverage,toCsv,extension,Frame,Recording} from './motion'
import * as db from './db'
import {performancePack} from './performance-pack'
import {buildIdentityAssets,createIdentityZip} from './identity-export'
import type {IdentitySelection} from './identity-export'
import './style.css'
function Studio({onSaved}:{onSaved:()=>void}){
 const video=useRef<HTMLVideoElement>(null),canvas=useRef<HTMLCanvasElement>(null),rec=useRef<MediaRecorder>()
 const clock=useRef({ms:0,since:0}),frames=useRef<Frame[]>([]),countdownTimer=useRef<ReturnType<typeof setInterval>|null>(null)
 const [facing,setFacing]=useState('user'),[mirror,setMirror]=useState(true),[overlay,setOverlay]=useState(true)
 const [state,setState]=useState<'idle'|'count'|'rec'|'paused'>('idle'),[msg,setMsg]=useState('Starting camera…'),[ready,setReady]=useState(false),[secs,setSecs]=useState(0)
 const show=useRef(overlay);show.current=overlay
 const [cfg]=useState(loadSettings),[count,setCount]=useState(0)
 const elapsed=()=>clock.current.ms+(rec.current?.state==='recording'?performance.now()-clock.current.since:0)
 useEffect(()=>{let dead=false,raf=0,last=0,stream:MediaStream|undefined,tr:Awaited<ReturnType<typeof createTracker>>|undefined
  setReady(false)
  ;(async()=>{try{
   stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:facing,width:{ideal:1280}},audio:cfg.mic?{deviceId:{ideal:cfg.mic}}:true})
   if(dead)return stream.getTracks().forEach(t=>t.stop())
   const v=video.current!;v.srcObject=stream;await v.play();setReady(true);setMsg('Loading motion models…')
   let busy=false
   const loop=(now:number)=>{raf=requestAnimationFrame(loop);const seconds=Math.floor(elapsed()/1000);setSecs(previous=>previous===seconds?previous:seconds)
    if(!tr||busy||now-last<1000/cfg.fps||!v.videoWidth)return;last=now;busy=true
    tr.detect(v,now,elapsed()).then(f=>{const c=canvas.current;if(dead||!c)return;if(c.width!==v.videoWidth)c.width=v.videoWidth
     if(c.height!==v.videoHeight)c.height=v.videoHeight
     const context=c.getContext('2d')
     if(!context)return
     context.clearRect(0,0,c.width,c.height)
     if(rec.current?.state==='recording')frames.current.push(f)
     if(show.current)drawFrame(context,f)
     setMsg(f.face.length||f.pose.length?`Tracking ${v.videoWidth}×${v.videoHeight}`:'Low confidence: face the camera in good light')
    }).catch(()=>{if(!dead)setMsg('Tracking stopped. Reload to try again.')}).finally(()=>{busy=false})}
   raf=requestAnimationFrame(loop)
   try{const t=await createTracker();if(dead)t.close();else{tr=t;setMsg('Tracking ready')}}catch(error){if(!dead){const detail=error instanceof Error?error.message:String(error);setMsg('Motion models failed to load: '+detail+'. Video recording still works, but motion data will be empty. Check network access and reload.')}}
  }catch(e){if(!dead)setMsg(`Could not start: ${(e as Error).message}. Allow camera and microphone, then reload.`)}})()
  return()=>{dead=true;cancelAnimationFrame(raf);if(countdownTimer.current){clearInterval(countdownTimer.current);countdownTimer.current=null}if(rec.current&&rec.current.state!=="inactive"){clock.current.ms=elapsed();rec.current.stop()}stream?.getTracks().forEach(t=>t.stop());tr?.close()}
 },[facing,cfg])
 const begin=()=>{
  const v=video.current,stream=v?.srcObject as MediaStream|null,type=mime()
  if(!v||!stream||!v.videoWidth){setState('idle');setMsg('Camera is not ready. Wait for the preview and try again.');return}
  if(typeof MediaRecorder==='undefined'){setState('idle');setMsg('This browser does not support video recording. Try a recent version of Chrome.');return}
  try{
   const r=new MediaRecorder(stream,type?{mimeType:type}:{}),chunks:Blob[]=[],width=v.videoWidth,height=v.videoHeight
   r.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
   r.onerror=()=>setMsg('Recording failed. Check available storage and browser permissions.')
   r.onstop=async()=>{
    const blob=new Blob(chunks,{type:r.mimeType||type||'video/webm'})
    const item:Recording={id:crypto.randomUUID(),title:'Take '+new Date().toLocaleString(),created:Date.now(),duration:clock.current.ms/1000,width,height,video:blob,frames:frames.current}
    setState('idle')
    if(!blob.size){setMsg('No video data was recorded. Check browser permissions and try again.');return}
    try{await db.put(item);onSaved()}
    catch{
     const name='take-'+item.id
     save(item.video,name+'.'+extension(item.video.type))
     save(new Blob([JSON.stringify({width,height,frames:item.frames})],{type:'application/json'}),name+'.json')
     save(new Blob([toCsv(item.frames)],{type:'text/csv'}),name+'.csv')
     setMsg('Browser storage is unavailable or full. Video and motion data were downloaded separately.')
    }
   }
   frames.current=[]
   clock.current={ms:0,since:performance.now()}
   rec.current=r
   r.start(1000)
   setState('rec')
   setMsg('Recording. Speak and move naturally.')
  }catch(error){setState('idle');setMsg('Could not start recording: '+(error as Error).message)}
 }
 const countdown=()=>{if(state!=='idle'||!ready)return;setState('count');let n=cfg.countdown;setCount(n);countdownTimer.current=setInterval(()=>{if(!video.current){if(countdownTimer.current)clearInterval(countdownTimer.current);countdownTimer.current=null;return}if(--n)setCount(n);else{if(countdownTimer.current)clearInterval(countdownTimer.current);countdownTimer.current=null;begin()}},1000)}
 const pause=()=>{const r=rec.current!;if(r.state==='recording'){clock.current.ms=elapsed();r.pause();setState('paused')}else{clock.current.since=performance.now();r.resume();setState('rec')}}
 const stop=()=>{clock.current.ms=elapsed();rec.current!.stop()}
 return <section>
  <div className={mirror?'stage mirror':'stage'}><video ref={video} muted playsInline/><canvas ref={canvas}/></div>
  <p role="status">{state==='count'?`Recording in ${count}`:msg}{state!=='idle'&&state!=='count'&&` · ${secs}s ${state==='paused'?'paused':'recording'}`}</p>
  <div className="row">
   {state==='idle'&&<button className="primary" disabled={!ready} onClick={countdown}>Record</button>}
   {state==='count'&&<button onClick={()=>{if(countdownTimer.current)clearInterval(countdownTimer.current);countdownTimer.current=null;setState('idle')}}>Cancel countdown</button>}
   {(state==='rec'||state==='paused')&&<><button onClick={pause}>{state==='rec'?'Pause':'Resume'}</button><button className="primary" onClick={stop}>Stop and save</button></>}
   <button disabled={state!=='idle'} onClick={()=>{setMirror(facing!=="user");setFacing(facing==="user"?"environment":"user")}}>Switch camera</button>
   <button onClick={()=>setMirror(!mirror)}>Mirror {mirror?'on':'off'}</button>
   <button onClick={()=>setOverlay(!overlay)}>Overlay {overlay?'on':'off'}</button>
  </div></section>
}

function Take({r,reload}:{r:Recording;reload:()=>void}){
 const [url,setUrl]=useState(''),player=useRef<HTMLVideoElement>(null)
 const [selected,setSelected]=useState<IdentitySelection>({'video':true,'motion-json':true,'motion-csv':true,'reference-stills':true,'manifest':true,'readme':true})
 const [exporting,setExporting]=useState(false),[exportError,setExportError]=useState('')
 const [baseAssets,setBaseAssets]=useState<Awaited<ReturnType<typeof buildIdentityAssets>>|null>(null),[preparingEstimate,setPreparingEstimate]=useState(false),[actualZipSize,setActualZipSize]=useState<number|null>(null)
 useEffect(()=>{const u=URL.createObjectURL(r.video);setUrl(u);return()=>URL.revokeObjectURL(u)},[r.video])
 const c=coverage(r.frames),name=r.title.replace(/[^\w-]+/g,'_'),ext=extension(r.video.type)
 const options:[keyof IdentitySelection,string,string][]=[
  ['video','Original video + microphone audio','MP4 / WebM'],
  ['motion-json','Motion landmarks','JSON'],
  ['motion-csv','Motion data table','CSV'],
  ['reference-stills','Sampled visual reference images','JPG'],
  ['manifest','Identity manifest','JSON'],
  ['readme','Package guide','TXT']
 ]
 const selectedCount=options.filter(([key])=>selected[key]).length
 const prepareAssets=async()=>{
  if(baseAssets||preparingEstimate)return
  setPreparingEstimate(true);setExportError('')
  try{setBaseAssets(await buildIdentityAssets(r,true))}
  catch(error){setExportError(error instanceof Error?error.message:String(error))}
  finally{setPreparingEstimate(false)}
 }
 const exportAssets=async()=>{
  setExporting(true);setExportError('')
  try{
   const all=baseAssets??await buildIdentityAssets(r,true)
   const chosen=all.filter(asset=>selected[asset.key])
   const manifest=chosen.find(asset=>asset.key==='manifest')
   if(manifest){
    const data=JSON.parse(await manifest.blob.text()) as {assets:Array<{path:string}>}
    data.assets=chosen.filter(asset=>asset.key!=='manifest'&&asset.key!=='readme').map(asset=>({path:asset.name,mediaType:asset.blob.type,bytes:asset.blob.size,description:asset.description}))
    const index=chosen.indexOf(manifest)
    chosen[index]={...manifest,blob:new Blob([JSON.stringify(data,null,2)],{type:'application/json'})}
   }
   return chosen
  }catch(error){throw error}finally{setExporting(false)}
 }
 const sizeLabel=(bytes:number)=>bytes<1024?`${bytes} B`:bytes<1024*1024?`${(bytes/1024).toFixed(1)} KB`:`${(bytes/1e6).toFixed(2)} MB`
 const selectedAssetSizes=baseAssets?options.map(([key])=>({key,size:baseAssets.filter(asset=>asset.key===key).reduce((sum,asset)=>sum+asset.blob.size,0)})):[]
 const selectedBytes=selectedAssetSizes.filter(item=>selected[item.key]).reduce((sum,item)=>sum+item.size,0)
 const zipOverhead=baseAssets?baseAssets.filter(asset=>selected[asset.key]).reduce((sum,asset)=>sum+76+new TextEncoder().encode(asset.name).length,22):0
 const estimatedZipSize=selectedBytes+zipOverhead
 const downloadSelected=async()=>{
  try{const assets=await exportAssets();assets.forEach(asset=>save(asset.blob,asset.name.split('/').pop()||asset.name))}
  catch(error){setExportError(error instanceof Error?error.message:String(error))}
 }
 const downloadBundle=async()=>{
  try{const assets=await exportAssets();const zip=await createIdentityZip(assets,r.created);setActualZipSize(zip.size);save(zip, name+'-identity-package.zip')}
  catch(error){setExportError(error instanceof Error?error.message:String(error))}
 }
 return <article><h2>{r.title}</h2><video ref={player} src={url} controls playsInline/>
  <p>{r.duration.toFixed(1)}s, {r.width}×{r.height} {r.height>r.width?'portrait':'landscape'}, {(r.video.size/1e6).toFixed(1)} MB. Frames with detection: face {c.face}%, body {c.pose}%, hands {c.hands}%.</p>
  <div className="row">
   <button onClick={()=>save(r.video,`${name}.${ext}`)}>Download {ext.toUpperCase()}</button>
   <button onClick={()=>save(new Blob([JSON.stringify({width:r.width,height:r.height,frames:r.frames})],{type:'application/json'}),`${name}.json`)}>Motion JSON</button>
   <button onClick={()=>save(new Blob([toCsv(r.frames)],{type:'text/csv'}),`${name}.csv`)}>Motion CSV</button>
   <button className="primary" onClick={async()=>{try{const pack=await performancePack(r);save(pack,`${name}-performance-pack.zip`)}catch(error){alert('Could not create performance pack: '+(error instanceof Error?error.message:String(error)))}}}>AI Performance Pack (.zip)</button>
   <button onClick={async()=>{const title=prompt('New title',r.title)?.trim();if(title){await db.put({...r,title});reload()}}}>Rename</button>
   <button onClick={async()=>{if(confirm(`Delete "${r.title}" and its motion data?`)){await db.remove(r.id);reload()}}}>Delete</button>
  </div>
  <details className="identity-export" onToggle={e=>{if(e.currentTarget.open){setActualZipSize(null);void prepareAssets()}}}><summary>Build portable identity package</summary>
   <p>Choose individual assets to download separately, or bundle the selected assets into one ZIP. The source video retains its synchronized microphone audio.</p>
   <div className="identity-options">{options.map(([key,title,format])=><label key={key}><input type="checkbox" checked={selected[key]} onChange={e=>{setActualZipSize(null);setSelected(old=>({...old,[key]:e.target.checked}))}}/><span><strong>{title}</strong><small>{format} · {baseAssets?sizeLabel(selectedAssetSizes.find(item=>item.key===key)?.size??0):preparingEstimate?"Calculating…":"Size unavailable until prepared"}</small></span></label>)}</div>
   <p>{selectedCount} of {options.length} asset groups selected.</p>
   {preparingEstimate&&<p className="hint">Preparing assets and calculating their sizes…</p>}
   {baseAssets&&<p><strong>Estimated selected files:</strong> {sizeLabel(selectedBytes)}<br/><strong>Estimated ZIP size:</strong> {sizeLabel(estimatedZipSize)} <span className="hint">(stored ZIP, including file headers)</span>{actualZipSize!==null&&<><br/><strong>Actual ZIP size:</strong> {sizeLabel(actualZipSize)}</>}</p>}
   <div className="row">
    <button disabled={!selectedCount||exporting||preparingEstimate} onClick={downloadSelected}>{exporting?'Preparing…':'Download selected files individually'}</button>
    <button className="primary" disabled={!selectedCount||exporting||preparingEstimate} onClick={downloadBundle}>{exporting?'Preparing…':'Download selected as ZIP'}</button>
    <button disabled={exporting||preparingEstimate} onClick={()=>{setActualZipSize(null);setSelected({'video':true,'motion-json':true,'motion-csv':true,'reference-stills':true,'manifest':true,'readme':true})}}>Select all</button>
   </div>
   {exportError&&<p role="alert" className="error">{exportError}</p>}
   <p className="hint">Reference images are five stills sampled from this recording, not a 3D scan. Audio remains embedded in the original video; separate WAV extraction, transcription, voice models and 3D avatars are not generated yet. ZIP exports are limited to 4 GB.</p>
  </details>
  <Review r={r} seek={t=>{if(player.current)player.current.currentTime=t}}/></article>
}
function App(){
 const [tab,setTab]=useState<'studio'|'library'|'settings'>('studio'),[list,setList]=useState<Recording[]>([]),[info,setInfo]=useState('')
 const reload=async()=>{try{setList((await db.all()).sort((a,b)=>b.created-a.created));const e=await navigator.storage?.estimate();if(e?.quota)setInfo(`${((e.usage??0)/1e6).toFixed(0)} MB used of about ${(e.quota/1e9).toFixed(1)} GB${(e.usage??0)/e.quota>.8?'. Storage is nearly full.':''}`)}catch{setInfo('Local storage is unavailable in this browser mode.')}}
 useEffect(()=>{reload()},[])
 return <main><header><h1>MotionMirror Studio</h1><nav>{(['studio','library','settings'] as const).map(t=><button key={t} aria-current={tab===t} onClick={()=>setTab(t)}>{t==='studio'?'Studio':t==='settings'?'Settings':`Recordings (${list.length})`}</button>)}</nav></header>
  {tab==='settings'?<Settings onCleared={reload}/>:tab==='studio'?<Studio onSaved={async()=>{await reload();setTab('library')}}/>:<section><p>{info} Videos and landmarks stay in this browser.</p>{list.length?list.map(r=><Take key={r.id} r={r} reload={reload}/>):<p>No recordings yet. Open Studio to record your first take.</p>}</section>}
 </main>
}
createRoot(document.getElementById('root')!).render(<App/>)
