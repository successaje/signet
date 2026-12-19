# Signet demo video

An 84-second launch video made with [Remotion](https://www.remotion.dev). It uses real recordings of the app, a stats hook, and on-screen sources.

```bash
npm install
npm run record   # records the app at http://localhost:3217 into public/clips (run the app first)
npm run studio   # preview and scrub
npm run render   # out/signet.mp4
```

- `src/Video.tsx`: scenes, clip cuts and camera moves
- `src/ui.tsx`: backgrounds, counters, laptop and browser frames, camera
- `scripts/record.mjs`: drives the app with Playwright and records it with Chrome's screencast
- `VOICEOVER.md`: the timed voiceover script

Logos belong to their owners and are used to credit the tools Signet is built with.
