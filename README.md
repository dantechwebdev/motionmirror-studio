# MotionMirror Studio
Run: `npm install && npm run dev` (localhost). Test: `npm test`. Build: `npm run build`.
Deploy (Vercel or Netlify): build command `npm run build`, output `dist`. HTTPS is required for camera access.
Privacy: video and landmarks are stored only in this browser (IndexedDB). The WASM runtime and models download from jsDelivr and Google; nothing is uploaded.
Limits: MP4 or WebM depends on the browser; landmarks do not guarantee motion transfer in other AI tools; tracking runs in a Web Worker.
Device test: allow camera and mic, record 10s with hand gestures, check playback audio, export all three files, delete the take. Repeat in portrait and on Android Chrome.
Also: `npm run lint`, `npm run e2e` (set CHROMIUM_PATH or run `npx playwright install chromium`). Trim and annotated exports render in real time with the tab visible. The CSP lives in vercel.json and is copied to Netlify `_headers` at build.
