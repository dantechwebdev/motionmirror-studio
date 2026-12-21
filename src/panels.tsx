import {useEffect,useState} from 'react'
import {tracks,keyframes,gaps,extension,Recording} from './motion'
import {render,save} from './export'
import {loadSettings,saveSettings} from './settings'
import * as db from './db'
const s1=(ms:number)=>(ms/1000).toFixed(1)
export function Review({r,seek}:{r:Recording;seek:(s:number)=>void}){
 const [start,setStart]=useState(0),[end,setEnd]=useState(r.duration),[busy,setBusy]=useState(false),[err,setErr]=useState('')
 const run=async(overlay:boolean)=>{setBusy(true);setErr('');try{const b=await render(r,start,end,overlay);save(b,`${overlay?'annotated':'trimmed'}.${extension(b.type)}`)}catch(e){setErr(`Export failed: ${(e as Error).message}`)}setBusy(false)}
 const range=(label:string,value:number,set:(n:number)=>void)=><label>{label} {value.toFixed(1)}s<input type="range" min={0} max={r.duration} step={0.1} value={value} onChange={e=>{set(+e.target.value);seek(+e.target.value)}}/></label>
 return <>
  {range('Start',start,n=>setStart(Math.min(n,end)))}{range('End',end,n=>setEnd(Math.max(n,start)))}
  <div className="row"><button disabled={busy||end-start<.5} onClick={()=>run(false)}>Export trimmed</button><button disabled={busy||end-start<.5} onClick={()=>run(true)}>Export annotated</button></div>
  <p role="status">{busy?'Exporting in real time. Keep this tab visible.':err}</p>
  <details><summary>Motion analysis</summary>
   {Object.entries(tracks(r.frames,r.width/r.height)).map(([name,vals])=>{const n=vals.filter((x):x is number=>x!==null);if(!n.length)return <p key={name}>{name}: not detected</p>
    const lo=Math.min(...n),hi=Math.max(...n)
    return <figure key={name}><figcaption>{name}: {lo.toFixed(2)} to {hi.toFixed(2)}</figcaption>
     <svg viewBox="0 0 100 20" preserveAspectRatio="none" onClick={e=>{const b=e.currentTarget.getBoundingClientRect();seek((e.clientX-b.left)/b.width*r.duration)}}>
      <path d={vals.map((x,i)=>x===null?'':`${i&&vals[i-1]!==null?'L':'M'}${r.frames[i].t/(r.duration*10)} ${19-18*(x-lo)/(hi-lo||1)}`).join('')}/></svg></figure>})}
   <div className="row">Keyframes {keyframes(r.frames).map(t=><button key={t} onClick={()=>seek(t/1000)}>{s1(t)}s</button>)}</div>
   <p>Low-confidence intervals: {gaps(r.frames).map(([a,b])=>`${s1(a)}–${s1(b)}s`).join(', ')||'none'}</p>
  </details></>
}
export function Settings({onCleared}:{onCleared:()=>void}){
 const [s,setS]=useState(loadSettings),[mics,setMics]=useState<MediaDeviceInfo[]>([])
 useEffect(()=>{navigator.mediaDevices?.enumerateDevices().then(d=>setMics(d.filter(x=>x.kind==='audioinput'&&x.deviceId)))},[])
 const set=(p:Partial<typeof s>)=>{const n={...s,...p};setS(n);saveSettings(n)}
 return <section>
  <p><label>Microphone <select value={s.mic} onChange={e=>set({mic:e.target.value})}><option value="">System default</option>{mics.map((m,i)=><option key={m.deviceId} value={m.deviceId}>{m.label||`Microphone ${i+1}`}</option>)}</select></label></p>
  {([['fps','Tracking rate (fps)',[6,12,24]],['countdown','Countdown (seconds)',[3,5,10]]] as const).map(([k,label,opts])=><p key={k}><label>{label} <select value={s[k]} onChange={e=>set({[k]:+e.target.value})}>{opts.map(o=><option key={o}>{o}</option>)}</select></label></p>)}
  <button onClick={async()=>{if(confirm('Delete every recording and its motion data?')){await db.clear();onCleared()}}}>Delete all recordings</button>
 </section>
}
