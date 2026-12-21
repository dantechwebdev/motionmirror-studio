# MotionMirror Studio
Run: `npm install && npm run dev` (localhost). Test: `npm test`. Build: `npm run build`.
Deploy (Vercel or Netlify): build command `npm run build`, output `dist`. HTTPS is required for camera access.
Privacy: video and landmarks are stored only in this browser (IndexedDB). The WASM runtime and models download from jsDelivr and Google; nothing is uploaded.
Limits: MP4 or WebM depends on the browser; landmarks do not guarantee motion transfer in other AI tools; tracking runs in a Web Worker.
Device test: allow camera and mic, record 10s with hand gestures, check playback audio, export all three files, delete the take. Repeat in portrait and on Android Chrome.
Also: `npm run lint`, `npm run e2e` (set CHROMIUM_PATH or run `npx playwright install chromium`). Trim and annotated exports render in real time with the tab visible. The CSP lives in vercel.json and is copied to Netlify `_headers` at build.

## AI Performance Pack
From a saved take, choose **AI Performance Pack (.zip)** to export one portable ZIP containing the original synchronized video/audio, timestamped motion landmarks as JSON and CSV, a manifest with tracking coverage and capture metadata, and a usage README. The source video retains the original microphone audio; the app does not currently extract a separate audio stem or generate a transcript, voice clone, or identity reference images. The ZIP is stored without recompressing the video to avoid extra processing and quality loss.


## Portable Human Identity Export
From any saved recording, expand **Build portable identity package** to choose asset groups for separate downloads or a custom ZIP bundle. Available groups include the original video with synchronized microphone audio, motion JSON, motion CSV, five sampled JPG reference stills, a versioned identity manifest, and a README. The manifest records capture dimensions, duration, tracking coverage, asset paths and current capability limits. ZIP export rejects archives larger than 4 GB; large source media can be downloaded individually.

This is an initial portable capture package, not a universal AI identity model. Reference stills are sampled from one recording; no multi-angle 3D scan, separate WAV audio stem, transcript, trained voice model, 3D avatar or facial animation rig is generated. Provider adapters will be needed because AI systems accept different reference inputs and formats. All recording data remains in the user's browser unless the user exports it.
