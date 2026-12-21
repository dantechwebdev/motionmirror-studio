type Settings={mic:string;fps:6|12|24;countdown:3|5|10}
const DEFAULTS:Settings={mic:'',fps:12,countdown:3}
export const loadSettings=():Settings=>{
 try{
  const value=JSON.parse(localStorage.getItem('mm-settings')??'{}') as Partial<Settings>
  const fps=[6,12,24].includes(value.fps as number)?value.fps as Settings['fps']:DEFAULTS.fps
  const countdown=[3,5,10].includes(value.countdown as number)?value.countdown as Settings['countdown']:DEFAULTS.countdown
  return{mic:typeof value.mic==='string'?value.mic:'',fps,countdown}
 }catch{return DEFAULTS}
}
export const saveSettings=(settings:Settings)=>{try{localStorage.setItem('mm-settings',JSON.stringify(settings))}catch{/* storage may be disabled */}}
