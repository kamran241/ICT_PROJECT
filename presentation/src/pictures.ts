/* Simple animated pictures (plain HTML + CSS) for the non-technical slides.
   Each one is shown on the right side of the slide instead of a 3D scene.
   Styles: the "Picture slides" section at the end of style.css. */

/** Before vs after: finding an answer by hand vs asking SmartBot. */
export const problemPicture = `
<div class="pic pic-compare">
  <div class="card bad pop" style="--d:0">
    <p class="card-title">Without SmartBot</p>
    <div class="paper-stack"><span></span><span></span><span></span><b>120 pages</b></div>
    <ol class="mini-steps">
      <li>Open the PDF</li>
      <li>Guess the right word to search</li>
      <li>Scroll, read, scroll again…</li>
    </ol>
    <p class="clock">about 20 minutes</p>
  </div>
  <div class="vs pop" style="--d:1">vs</div>
  <div class="card good pop" style="--d:2">
    <p class="card-title">With SmartBot</p>
    <div class="bubble q">What is business intelligence?</div>
    <div class="bubble a">Turning a company's data into insights for better decisions. <i>page 1</i></div>
    <p class="clock">about 5 seconds</p>
  </div>
</div>`;

/** The big problem today: lots of documents, little time, and AI that guesses. */
export const todayPicture = `
<div class="pic pic-team pic-team-2">
  <div class="role pop" style="--d:0"><b>Too much to read</b><small>Notes, reports, rules, research: almost everything is a long PDF</small></div>
  <div class="role pop" style="--d:1"><b>Too little time</b><small>Nobody can read 100 pages to find one answer</small></div>
  <div class="role pop" style="--d:2"><b>Search is too strict</b><small>Ctrl + F only finds the exact word you typed</small></div>
  <div class="role pop" style="--d:3"><b>AI can make things up</b><small>Chatbots answer from memory, not from YOUR document</small></div>
</div>`;

/** The whole system as a librarian who prepares, searches and explains. */
export const librarianPicture = `
<div class="pic pic-steps">
  <div class="step" style="--i:0"><b>Reads your book</b><small>You upload a PDF</small></div>
  <span class="arrow">→</span>
  <div class="step" style="--i:1"><b>Makes index cards</b><small>Text is cut into small pieces</small></div>
  <span class="arrow">→</span>
  <div class="step" style="--i:2"><b>Finds the right cards</b><small>Pieces closest to your question</small></div>
  <span class="arrow">→</span>
  <div class="step" style="--i:3"><b>Explains simply</b><small>AI answers from those cards only</small></div>
</div>`;

/** Each tool as a person with one job. */
export const toolsPicture = `
<div class="pic pic-team">
  <div class="role pop" style="--d:0"><b>Flask</b><small>The waiter: takes your question and brings back the answer</small></div>
  <div class="role pop" style="--d:1"><b>PyMuPDF</b><small>The reader: reads the text on every page</small></div>
  <div class="role pop" style="--d:2"><b>MiniLM</b><small>The translator: turns meaning into numbers</small></div>
  <div class="role pop" style="--d:3"><b>ChromaDB</b><small>The filing cabinet: stores every piece and finds the closest</small></div>
  <div class="role pop" style="--d:4"><b>Groq AI</b><small>The writer: writes the answer from the found pieces</small></div>
  <div class="role pop" style="--d:5"><b>SQLite</b><small>The notebook: remembers your chats</small></div>
</div>`;

/** Ctrl+F needs the exact word; SmartBot understands the meaning. */
export const meaningPicture = `
<div class="pic pic-meaning">
  <div class="bubble q pop" style="--d:0">How much money did the company make?</div>
  <div class="two-cols">
    <div class="card bad pop" style="--d:1">
      <p class="card-title">Ctrl + F (exact words)</p>
      <p class="big-result">0 results</p>
      <small>The PDF never uses the word “money”.</small>
    </div>
    <div class="card good pop" style="--d:2">
      <p class="card-title">SmartBot (meaning)</p>
      <div class="match"><span>“<b>Revenue</b> rose to $2.4M…” · p. 14</span><i style="--w:92%"></i></div>
      <div class="match"><span>“<b>Profit</b> increased this year…” · p. 15</span><i style="--w:78%"></i></div>
      <div class="match weak"><span>“Our team grew to 40 people…” · p. 3</span><i style="--w:22%"></i></div>
      <small>Longer bar = closer meaning. Weak matches are thrown away.</small>
    </div>
  </div>
</div>`;

/** One real question, shown step by step. */
export const examplePicture = `
<div class="pic pic-example">
  <div class="bubble q pop" style="--d:0">What is business intelligence?</div>
  <p class="status-line pop" style="--d:1">Looking through your PDFs…</p>
  <div class="pages pop" style="--d:2">
    <span class="page hit">p. 1</span><span class="page">p. 2</span><span class="page hit">p. 3</span>
    <span class="page">p. 4</span><span class="page hit">p. 5</span><span class="page">p. 6</span><span class="page hit">p. 7</span>
  </div>
  <p class="status-line pop" style="--d:3">Writing the answer from pages 1, 3, 5 and 7…</p>
  <div class="bubble a pop" style="--d:4">
    Business intelligence is turning an organisation's data into useful insights for better decisions.
    <span class="chips"><span>Ch1_Intro_to_BI.pdf · p. 1</span><span>p. 3</span><span>p. 5</span><span>p. 7</span></span>
  </div>
</div>`;

/** Answers only from the PDF; says so when the answer is not there. */
export const honestPicture = `
<div class="pic pic-honest">
  <div class="convo pop" style="--d:0">
    <p class="card-title">The answer is in the PDF</p>
    <div class="bubble q">What is business intelligence?</div>
    <div class="bubble a">Turning data into insights for better decisions. <i>page 1</i></div>
  </div>
  <div class="convo pop" style="--d:1">
    <p class="card-title">The answer is not in the PDF</p>
    <div class="bubble q">Will it rain tomorrow?</div>
    <div class="bubble a muted">I couldn't find that in your uploaded PDFs.</div>
  </div>
</div>`;

/* ------------------------------------------------------------------
   Diagrams: white boards with blue arrows, drawn as SVG.
   box() draws a labelled box, arrow() a line with an arrow head.
   --d sets when each part fades in (0, 1, 2…).
   ------------------------------------------------------------------ */

function box(x: number, y: number, w: number, h: number, text: string, d: number, sub = '') {
  const textY = sub ? y + h / 2 - 4 : y + h / 2 + 5;
  return `<g class="svg-pop" style="--d:${d}">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" class="d-box" />
    <text x="${x + w / 2}" y="${textY}" class="d-label">${text}</text>
    ${sub ? `<text x="${x + w / 2}" y="${y + h / 2 + 14}" class="d-sub">${sub}</text>` : ''}
  </g>`;
}

function arrow(path: string, d: number) {
  return `<path d="${path}" class="d-arrow svg-draw" style="--d:${d}" marker-end="url(#head)" />`;
}

function note(x: number, y: number, text: string, d: number, cls = 'd-note') {
  return `<text x="${x}" y="${y}" class="${cls} svg-pop" style="--d:${d}">${text}</text>`;
}

const arrowHead = `<defs><marker id="head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
  <path d="M1 1 L9 5 L1 9" fill="none" stroke="#1f6feb" stroke-width="1.8" /></marker></defs>`;

/** How SmartBot answers a question (retrieval-augmented generation). */
export const ragPicture = `
<div class="diagram">
  <p class="diagram-title">Retrieval-augmented generation (RAG) in SmartBot</p>
  <svg viewBox="0 0 760 470" role="img" aria-label="RAG flow: question, embedding, similarity search in ChromaDB, similar passages, prompt, Groq LLM, answer">
    ${arrowHead}
    <g class="svg-pop" style="--d:0">
      <circle cx="60" cy="50" r="30" class="d-box" /><text x="60" y="59" class="d-emoji"></text>
      <text x="60" y="100" class="d-label">You</text>
    </g>
    ${arrow('M100 50 H160', 0.5)}
    ${box(168, 26, 170, 48, 'QUESTION?', 1)}

    <rect x="16" y="130" width="520" height="320" rx="12" class="d-group svg-pop" style="--d:1.5" />
    ${note(520, 156, 'Semantic search: find the right pages', 1.5, 'd-group-label')}
    ${arrow('M253 74 V100 H130 V178', 2)}
    ${box(40, 182, 180, 48, 'EMBEDDING MODEL', 2.5, 'MiniLM')}
    ${arrow('M130 230 V258', 3)}
    ${box(40, 262, 180, 48, 'VECTOR', 3.3, '[0.12, −0.40, … 384 numbers]')}
    ${arrow('M130 310 V338', 3.8)}
    ${box(40, 342, 180, 48, 'SIMILARITY SEARCH', 4.1, 'cosine distance')}
    ${arrow('M220 366 H250 V300 H280', 4.6)}

    <g class="svg-pop" style="--d:5">
      <ellipse cx="320" cy="266" rx="34" ry="10" class="d-icon" />
      <path d="M286 266 V320 A34 10 0 0 0 354 320 V266" class="d-icon" />
      <path d="M286 284 A34 10 0 0 0 354 284 M286 302 A34 10 0 0 0 354 302" class="d-icon" />
      <text x="320" y="352" class="d-label">CHROMADB</text>
      <text x="320" y="368" class="d-sub">your PDF chunks</text>
    </g>
    ${arrow('M362 295 H404', 5.5)}
    <g class="svg-pop" style="--d:6">
      <rect x="412" y="258" width="56" height="70" rx="6" class="d-icon" />
      <path d="M422 276 H458 M422 290 H458 M422 304 H446" class="d-icon" />
      <text x="440" y="352" class="d-label">TOP 5 PASSAGES</text>
      <text x="440" y="368" class="d-sub">+ page numbers</text>
    </g>
    ${arrow('M476 295 H588', 6.5)}

    ${box(592, 270, 150, 50, 'PROMPT', 7, 'question + passages')}
    ${arrow('M667 270 V232', 7.5)}
    ${box(592, 180, 150, 50, 'LLM', 8, 'Groq')}
    ${arrow('M667 180 V142', 8.5)}
    ${box(592, 90, 150, 50, 'ANSWER', 9, 'with page citations')}
  </svg>
</div>`;

/** A PDF page becomes overlapping chunks, then vectors, then rows in ChromaDB. */
export const chunkDiagramPicture = `
<div class="diagram">
  <p class="diagram-title">From a PDF page to ChromaDB</p>
  <div class="pipeline-strip">
    ${['PDF', 'Chunking', 'Embed', 'ChromaDB', 'Retrieve top 5', 'LLM answer']
      .map((s, i) => `<span class="svg-pop" style="--d:${i * 0.4}">${s}</span>`)
      .join('<b>→</b>')}
  </div>

  <p class="diagram-step svg-pop" style="--d:2.5">1 · Page 1 is cut into ~800-character chunks that share 150 characters</p>
  <div class="page-text svg-pop" style="--d:2.5">
    <span class="c1">Business intelligence turns an organisation's data into insights… </span><span class="overlap">…supports planning and daily operations. </span><span class="c2">It gives every level of the business tools to spot trends… </span><span class="overlap">…and react quickly. </span><span class="c3">BI focuses on internal data and processes…</span>
  </div>
  <div class="chunk-row">
    <span class="chunk c1 svg-pop" style="--d:3.2">Chunk 0</span>
    <span class="chunk c2 svg-pop" style="--d:3.6">Chunk 1</span>
    <span class="chunk c3 svg-pop" style="--d:4">Chunk 2</span>
  </div>

  <p class="diagram-step svg-pop" style="--d:4.8">2 · Each chunk is stored as one row (MiniLM gives 384 numbers per chunk)</p>
  <table class="db-table svg-pop" style="--d:5.2">
    <thead><tr><th>id</th><th>document (text)</th><th>embedding</th><th>source</th><th>page</th></tr></thead>
    <tbody>
      <tr><td>9f3a…_0</td><td>"Business intelligence turns…"</td><td>[0.12, −0.40, 0.07, …]</td><td>Ch1_Intro_to_BI.pdf</td><td>1</td></tr>
      <tr><td>9f3a…_1</td><td>"…supports planning and daily…"</td><td>[0.09, −0.31, 0.15, …]</td><td>Ch1_Intro_to_BI.pdf</td><td>1</td></tr>
      <tr><td>9f3a…_2</td><td>"…and react quickly. BI focuses…"</td><td>[−0.02, 0.22, 0.11, …]</td><td>Ch1_Intro_to_BI.pdf</td><td>1</td></tr>
    </tbody>
  </table>
  <p class="diagram-foot">id = fingerprint of the PDF + chunk number · overlap keeps sentences from being cut in half</p>
</div>`;

/** Tiny Python colouring for the code card: comments, strings, keywords, numbers. */
function python(code: string) {
  const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return code
    .split('\n')
    .map((line) => {
      const hash = line.indexOf('#');
      const [codePart, comment] = hash >= 0 ? [line.slice(0, hash), line.slice(hash)] : [line, ''];
      const coloured = escape(codePart)
        .replace(/(f?"[^"]*")/g, '<i class="s">$1</i>')
        .replace(/\b(import|from|def|return|for|in|if)\b/g, '<i class="k">$1</i>')
        .replace(/\b(\d+(\.\d+)?)\b/g, '<i class="n">$1</i>');
      return coloured + (comment ? `<i class="c">${escape(comment)}</i>` : '');
    })
    .join('\n');
}

const searchCode = `# 1. Store: every chunk with its vector and page (chroma_pdf.py)
collection.upsert(
    ids=[f"{file_hash}_{i}" for i in range(len(chunks))],
    documents=chunks,
    embeddings=generate_embeddings(chunks),
    metadatas=[{"source": file_name, "page": page} for page in pages],
)

# 2. Search: question -> vector -> closest chunks (reterivial.py)
query_embedding = generate_embeddings([question])[0]
results = collection.query(
    query_embeddings=[query_embedding],
    n_results=5,
    include=["documents", "metadatas", "distances"],
)
# keep only close matches: distance <= 0.85`;

/** The real ChromaDB code, in a code-editor window. */
export const codePicture = `
<div class="code-window svg-pop" style="--d:0">
  <div class="code-bar"><span></span><span></span><span></span><b>SmartBot · ChromaDB in 15 lines</b></div>
  <pre>${python(searchCode)}</pre>
  <pre class="code-out svg-pop" style="--d:1.5">"""  example output
Top chunk: "Business intelligence turns an organisation's data…"
Source: Ch1_Intro_to_BI.pdf, page 1   (lower distance = closer match)
"""</pre>
</div>`;

/** Speech-to-text in, text-to-speech out, around the normal RAG answer. */
export const voicePicture = `
<div class="diagram">
  <p class="diagram-title">Talk to SmartBot: speech-to-text and text-to-speech</p>
  <svg viewBox="0 0 760 330" role="img" aria-label="Voice flow: you speak, faster-whisper turns speech into text, SmartBot answers, pyttsx3 reads the answer aloud">
    ${arrowHead}
    ${note(20, 30, 'SPEECH-TO-TEXT (STT)', 0, 'd-group-label left')}
    <g class="svg-pop" style="--d:0">
      <circle cx="70" cy="95" r="34" class="d-box" /><text x="70" y="105" class="d-emoji"></text>
      <text x="70" y="150" class="d-label">YOU SPEAK</text>
    </g>
    ${arrow('M110 95 H170', 0.5)}
    ${box(174, 66, 170, 58, 'FASTER-WHISPER', 1, 'voice → text')}
    ${arrow('M344 95 H404', 1.5)}
    ${box(408, 66, 140, 58, '“What is BI?”', 2, 'typed text')}
    ${arrow('M548 95 H596', 2.5)}
    ${box(600, 60, 150, 70, 'SMARTBOT', 3, 'RAG: search + Groq')}
    ${arrow('M675 130 V200', 3.5)}

    ${note(20, 196, 'TEXT-TO-SPEECH (TTS)', 3.5, 'd-group-label left')}
    ${box(600, 204, 150, 58, 'ANSWER TEXT', 4, 'with page numbers')}
    ${arrow('M600 233 H530', 4.5)}
    ${box(356, 204, 170, 58, 'PYTTSX3', 5, 'text → voice')}
    ${arrow('M356 233 H112', 5.5)}
    <g class="svg-pop" style="--d:6">
      <circle cx="70" cy="233" r="34" class="d-box" /><text x="70" y="243" class="d-emoji"></text>
      <text x="70" y="288" class="d-label">YOU HEAR IT</text>
    </g>
    ${note(380, 318, 'Both run on the server, so no extra app is needed: just a microphone and speakers.', 6.5)}
  </svg>
</div>`;

/** Speech-to-text, step by step (roshani_saeed/stt.py). Same style as the librarian picture. */
export const sttPicture = `
<div class="pic pic-steps">
  <div class="step" style="--i:0"><b>You click the mic</b><small>The browser records your voice (button turns red)</small></div>
  <span class="arrow">→</span>
  <div class="step" style="--i:1"><b>Sent to the server</b><small>The recording goes to Flask at /api/stt/</small></div>
  <span class="arrow">→</span>
  <div class="step" style="--i:2"><b>faster-whisper listens</b><small>Skips the silence, writes down the words</small></div>
  <span class="arrow">→</span>
  <div class="step" style="--i:3"><b>Text in the box</b><small>Your question is typed for you. Press Send.</small></div>
</div>`;

/** Text-to-speech, step by step (eman_saeed/tts.py). */
export const ttsPicture = `
<div class="pic pic-steps">
  <div class="step" style="--i:0"><b>You click Listen</b><small>Under any answer. It shows Loading…</small></div>
  <span class="arrow">→</span>
  <div class="step" style="--i:1"><b>Symbols removed</b><small>** # _ = -&gt; are taken out so they are not read aloud</small></div>
  <span class="arrow">→</span>
  <div class="step" style="--i:2"><b>pyttsx3 speaks</b><small>The computer's own voice, saved as a .wav file</small></div>
  <span class="arrow">→</span>
  <div class="step" style="--i:3"><b>You hear it</b><small>The browser plays it. Stop to stop.</small></div>
</div>`;

/** Welcome slide: who we are and which part each of us built. */
export const welcomePicture = `
<div class="pic pic-team pic-team-2">
  <div class="role pop" style="--d:0"><b>Kamran</b><small>The brain: reading PDFs, ChromaDB search and the AI answers (RAG)</small></div>
  <div class="role pop" style="--d:1"><b>Roshni</b><small>The ears: speech-to-text, so you can ask by talking</small></div>
  <div class="role pop" style="--d:2"><b>Emman Sayeed</b><small>The voice: text-to-speech, so SmartBot reads answers aloud</small></div>
  <div class="role pop" style="--d:3"><b>Waiz Daniel</b><small>The planner: Study Rescue, a study plan and an AI tutor for your notes</small></div>
</div>`;

/* ------------------------------------------------------------------
   The simple RAG story (what is RAG, cutting into pieces, thank you).
   ------------------------------------------------------------------ */

/** Normal AI answers from memory; RAG looks in your PDF first, like an open-book exam. */
export const ragIdeaPicture = `
<div class="pic pic-compare">
  <div class="card bad pop" style="--d:0">
    <p class="card-title">A normal AI chatbot</p>
    <p class="clock">Closed-book exam: answers from memory</p>
    <div class="bubble q">What does our BI chapter say?</div>
    <div class="bubble a">It has never seen your PDF… so it guesses.</div>
    <p class="clock">might make things up</p>
  </div>
  <div class="vs pop" style="--d:1">vs</div>
  <div class="card good pop" style="--d:2">
    <p class="card-title">RAG (SmartBot)</p>
    <p class="clock">Open-book exam: looks in YOUR PDF first</p>
    <div class="bubble q">What does our BI chapter say?</div>
    <div class="bubble a">BI turns data into insights for better decisions. <i>page 1</i></div>
    <p class="clock">answers from your PDF, shows the page</p>
  </div>
</div>`;

/** Steps 1 and 2: the PDF is cut into small pieces, each one remembers its page. */
export const piecesPicture = `
<div class="pic pic-team">
  <div class="role pop" style="--d:0"><b>Piece 1 · page 1</b><small>“Business intelligence turns a company's data into insights…”</small></div>
  <div class="role pop" style="--d:1"><b>Piece 2 · page 1</b><small>“…so managers can make better decisions.”</small></div>
  <div class="role pop" style="--d:2"><b>Piece 3 · page 2</b><small>“Dashboards show the most important numbers…”</small></div>
</div>`;

/** Last slide: RAG in one line. */
export const thanksPicture = `
<div class="pic pic-steps">
  <div class="step" style="--i:0"><b>Find</b><small>the right pieces of your PDF</small></div>
  <span class="arrow">→</span>
  <div class="step" style="--i:1"><b>Answer</b><small>only from those pieces</small></div>
  <span class="arrow">→</span>
  <div class="step" style="--i:2"><b>Show the page</b><small>so you can check it</small></div>
</div>`;

/** Emman's six TTS features, each marked with how far SmartBot has it. */
export const ttsFeaturesPicture = `
<div class="pic pic-team">
  <div class="role pop" style="--d:0"><b>Text conversion</b><small>Turns written text into spoken words</small><span class="tag yes">In SmartBot</span></div>
  <div class="role pop" style="--d:1"><b>Multiple languages</b><small>English, Urdu and others, depending on the system</small><span class="tag part">Partly: needs that voice installed</span></div>
  <div class="role pop" style="--d:2"><b>Voice selection</b><small>Lets users pick a different voice</small><span class="tag no">Not yet: default voice</span></div>
  <div class="role pop" style="--d:3"><b>Audio download</b><small>Save the speech as an audio file</small><span class="tag no">Not yet: we only play it</span></div>
  <div class="role pop" style="--d:4"><b>Natural speech</b><small>AI voices that sound more natural</small><span class="tag no">Not yet: built-in voice</span></div>
  <div class="role pop" style="--d:5"><b>Speed control</b><small>Adjust how fast it speaks</small><span class="tag part">Partly: fixed at 175 in code</span></div>
</div>`;

/** Waiz's Study Rescue: the files in the Waiz_Daniel folder and what each one does. */
export const studyFilesPicture = `
<div class="pic pic-team">
  <div class="role pop" style="--d:0"><b>Web routes</b><small>routes.py: the addresses under /study-rescue/ for the page, files, topics and AI</small></div>
  <div class="role pop" style="--d:1"><b>Planner</b><small>planner.py: scores every topic and builds the day-by-day plan</small></div>
  <div class="role pop" style="--d:2"><b>AI tutor</b><small>ai_tutor.py: teach, online search and quiz, using Groq or OpenAI</small></div>
  <div class="role pop" style="--d:3"><b>Database</b><small>database.py: its own SQLite file, study_rescue.db</small></div>
  <div class="role pop" style="--d:4"><b>The page</b><small>study_rescue.html, .js and .css: what the student sees and clicks</small></div>
  <div class="role pop" style="--d:5"><b>Tests</b><small>test_study_rescue.py: 21 automatic checks</small></div>
</div>`;
