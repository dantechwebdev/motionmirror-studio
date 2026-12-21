import {defineConfig} from '@playwright/test'
export default defineConfig({testDir:'e2e',timeout:60000,webServer:{command:'npm run build && npm run preview -- --port 4173',url:'http://localhost:4173'},
 use:{baseURL:'http://localhost:4173',permissions:['camera','microphone'],launchOptions:{executablePath:process.env.CHROMIUM_PATH,args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']}}})
