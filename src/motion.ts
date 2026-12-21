export type Point={x:number;y:number;z:number;visibility:number}
export type Frame={t:number;face:Point[][];pose:Point[][];hands:Point[][];head?:{yaw:number;pitch:number;roll:number}}
export type Recording={id:string;title:string;created:number;duration:number;width:number;height:number;video:Blob;frames:Frame[]}
const KINDS=['face','pose','hands'] as const
export const coverage=(f:Frame[])=>Object.fromEntries(KINDS.map(k=>[k,f.length?Math.round(100*f.filter(x=>x[k].length).length/f.length):0])) as Record<typeof KINDS[number],number>
export const toCsv=(f:Frame[])=>['t_ms,kind,subject,landmark,x,y,z,visibility',...f.flatMap(fr=>KINDS.flatMap(k=>fr[k].flatMap((s,i)=>s.map((p,j)=>[Math.round(fr.t),k,i,j,p.x,p.y,p.z,p.visibility??''].join(',')))))].join('\n')
export const extension=(mime:string)=>mime.startsWith('video/mp4')?'mp4':'webm'

export function headAngles(m?:ArrayLike<number>){if(!m)return;const d=180/Math.PI;return{yaw:Math.asin(Math.max(-1,Math.min(1,-m[2])))*d,pitch:Math.atan2(m[6],m[10])*d,roll:Math.atan2(m[1],m[0])*d}}
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)
const move=(a:Point[]|undefined,b:Point[]|undefined,ids:number[],ms:number)=>a&&b&&ms>0?ids.reduce((s,i)=>s+dist(a[i],b[i]),0)/ids.length/(ms/1000):null
export function tracks(f:Frame[],aspect=1){const v=(fn:(x:Frame,p?:Frame)=>number|null)=>f.map((x,i)=>fn(x,f[i-1]))
 return{
  'Head yaw (°)':v(x=>x.head?.yaw??null),'Head pitch (°)':v(x=>x.head?.pitch??null),'Head roll (°)':v(x=>x.head?.roll??null),
  'Arm movement':v((x,p)=>p?move(x.pose[0],p.pose[0],[13,14,15,16],x.t-p.t):null),
  'Hand gestures':v((x,p)=>{if(!p||!x.hands.length||!p.hands.length)return null;const used=new Set<number>(),speeds:number[]=[];for(const hand of x.hands){let best=-1,bestDistance=Infinity;p.hands.forEach((previous,j)=>{if(used.has(j))return;const d=dist(hand[0],previous[0]);if(d<bestDistance){bestDistance=d;best=j}});if(best>=0){used.add(best);const speed=move(hand,p.hands[best],[0,4,8,12,16,20],x.t-p.t);if(speed!==null)speeds.push(speed)}}return speeds.length?Math.max(...speeds):null}),
  'Shoulder tilt (°)':v(x=>{const p=x.pose[0];return p?.[12]?Math.atan2(p[11].y-p[12].y,(p[11].x-p[12].x)*aspect)*180/Math.PI:null}),
  'Mouth opening':v(x=>{const a=x.face[0];return a?dist(a[13],a[14])/(dist(a[10],a[152])||1):null})}}
export function keyframes(f:Frame[]){const t=tracks(f),out:number[]=[]
 for(const {at,s} of f.map((x,i)=>({at:x.t,s:(t['Arm movement'][i]??0)+(t['Hand gestures'][i]??0)})).sort((a,b)=>b.s-a.s))if(out.length<5&&s>0&&out.every(o=>Math.abs(o-at)>1000))out.push(at)
 return out.sort((a,b)=>a-b)}
export function gaps(f:Frame[]){const out:[number,number][]=[];let from:number|null=null
 f.forEach((x,i)=>{const lost=!x.face.length&&!x.pose.length;if(lost&&from===null)from=x.t;if(from!==null&&(!lost||i===f.length-1)){if(x.t-from>500)out.push([from,x.t]);from=null}});return out}
