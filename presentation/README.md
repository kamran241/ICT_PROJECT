# SmartBot RAG walkthrough

An interactive, Sway-inspired presentation of the PDF retrieval-augmented generation workflow in this repository. It uses Vite, TypeScript, and Three.js; the slide content follows the current Flask and `kamran` implementation.

## Run locally

```powershell
cd D:\uni_proj\SmartBot\presentation
npm install
npm run dev
```

Open the local URL printed by Vite, then press F11 for full screen.

## Presenting

- **Next / previous slide:** arrow keys, Page Up / Page Down (works with most clickers), or the round buttons.
- **Jump to a chapter:** click the progress bar at the top, or **All chapters**.
- **Each slide has a 3D animation** that explains its steps one by one, with a caption on top. Click a step to replay it and stay on it while you talk; press **Space** or the Pause button to stop or restart the animation.
- **Speaker notes:** press **N** (or the Notes button) to see what to say on the current slide. Edit them in `src/notes.ts`.
- Fonts load from Google Fonts, so connect to the internet before presenting.

## Where things live

- `src/main.ts`: slide text (the `chapters` list, including each step's caption in `say`), team names, layout and controls.
- `src/scenes.ts`: one 3D scene per technical slide.
- `src/pictures.ts`: the simple animated pictures ("For everyone" slides) and the white diagrams (RAG flow, chunks in ChromaDB, code card, voice STT/TTS). Styles are at the end of `style.css`.
- `src/style.css`: colours and fonts (cream theme variables at the top).
- `src/dots.ts`: the dot background that reacts to the mouse (size, spacing and colour at the top).
- `src/notes.ts`: speaker notes for every slide.
