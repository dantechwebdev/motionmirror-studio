import {readFileSync} from 'node:fs'
import tailwind from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import {defineConfig} from 'vite'
const headers:Record<string,string>=Object.fromEntries(JSON.parse(readFileSync('vercel.json','utf8')).headers[0].headers.map((h:{key:string;value:string})=>[h.key,h.value]))
export default defineConfig({worker:{format:'es'},preview:{headers},plugins:[react(),tailwind(),{name:'netlify-headers',generateBundle(){this.emitFile({type:'asset',fileName:'_headers',source:'/*\n'+Object.entries(headers).map(([k,v])=>`  ${k}: ${v}`).join('\n')})}}]})
