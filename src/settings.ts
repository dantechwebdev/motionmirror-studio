const D={mic:'',fps:12,countdown:3}
export const loadSettings=():typeof D=>{try{return{...D,...JSON.parse(localStorage.getItem('mm-settings')??'{}')}}catch{return D}}
export const saveSettings=(s:typeof D)=>{try{localStorage.setItem('mm-settings',JSON.stringify(s))}catch{/* private mode */}}
