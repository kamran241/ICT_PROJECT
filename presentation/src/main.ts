import * as THREE from 'three';
import './style.css';
import { setDotColor, startDots } from './dots';
import { notes } from './notes';
import { buildScene, disposeScene, type SceneHandle, type SceneName } from './scenes';
import {
  chunkDiagramPicture, codePicture, examplePicture, honestPicture, meaningPicture,
  piecesPicture, problemPicture, ragPicture, studyFilesPicture, thanksPicture, todayPicture, toolsPicture, ttsFeaturesPicture, voicePicture, welcomePicture,
} from './pictures';

type Chapter = {
  label: string;
  title: string;
  description: string;
  eyebrow: string;
  visual: string;
  accent: string;
  scene?: SceneName; // a 3D animation on the right…
  picture?: string; // …or a simple HTML picture (from pictures.ts) instead
  body: string;
  pipeline: { name: string; detail: string; say: string }[];
};

// Slides for everyone: plain words, one picture each.
// A small "what we use" list, shared by the STT and TTS slides.
const uses = (items: [string, string, string][]) =>
  `<div class="fact-list">${items.map(([tag, name, job]) => `<div><span>${tag}</span><p><strong>${name}</strong><small>${job}</small></p></div>`).join('')}</div>`;

const welcomeSlide: Chapter = {
  label: 'Welcome',
  eyebrow: 'Welcome / Our team',
  title: 'Welcome!<br /><span>Meet the SmartBot team.</span>',
  description: 'We are four students who built a chatbot that reads your PDFs, answers your questions, and can even listen and talk.',
  visual: 'The team.',
  accent: '#6a5acd',
  picture: welcomePicture,
  body: '<div class="callout-line">Today: what SmartBot does, how it works inside, and a live demo.</div>',
  pipeline: [],
};

const ragIdeaSlide: Chapter = {
  label: 'What is RAG?',
  eyebrow: 'RAG / The idea',
  title: 'RAG means:<br /><span>find first, then answer.</span>',
  description: 'A normal AI answers from memory, so it can guess. RAG is like an open-book exam: it first finds the right pages in YOUR PDF, then answers from them.',
  visual: 'Closed book vs open book.',
  accent: '#1f6feb',
  scene: 'ragIdea',
  body: uses([
    ['R', 'Retrieval', 'Find the right pieces of the PDF.'],
    ['A', 'Augmented', 'Add those pieces to your question.'],
    ['G', 'Generation', 'The AI writes the answer from them.'],
  ]),
  pipeline: [
    { name: 'Without RAG', detail: 'closed book', say: 'A normal AI answers from memory. It has never read your PDF, so it guesses.' },
    { name: 'With RAG', detail: 'open book', say: 'RAG first reads the right part of YOUR PDF, then answers and shows the page.' },
  ],
};

const piecesSlide: Chapter = {
  label: 'Steps 1–2: Pieces',
  eyebrow: 'RAG / Steps 1 and 2: prepare the PDF',
  title: 'Cut the PDF into<br /><span>small pieces.</span>',
  description: 'When you upload a PDF, SmartBot reads every page and cuts the text into small pieces, like index cards. Each piece remembers its page number.',
  visual: 'PDF pieces.',
  accent: '#7a5af8',
  picture: piecesPicture,
  body: '<div class="callout-line">Each piece is saved in ChromaDB (our database) with numbers that describe its meaning.</div>',
  pipeline: [],
};

const thanksSlide: Chapter = {
  label: 'Thank you',
  eyebrow: 'The end / Questions',
  title: 'Thank you!<br /><span>Any questions?</span>',
  description: 'SmartBot uses RAG: it finds the right pieces of your PDF, answers only from them, and shows you the page.',
  visual: 'RAG in one line.',
  accent: '#1f9e85',
  picture: thanksPicture,
  body: '<div class="callout-line">Now a quick live demo: upload a PDF, ask a question, click Listen.</div>',
  pipeline: [],
};

const todaySlide: Chapter = {
  label: 'The problem today',
  eyebrow: 'The problem / Today',
  title: 'We have more information<br /><span>than ever. Can we find it?</span>',
  description: 'Today almost everything we need to know is written down somewhere: in notes, reports, rules and research papers. The hard part is no longer getting information, it is finding the one answer you need inside it.',
  visual: 'Four everyday problems.',
  accent: '#d64545',
  picture: todayPicture,
  body: '<div class="callout-line">Our question: how can anyone get a correct answer from a long document in seconds?</div>',
  pipeline: [],
};

const problemSlide: Chapter = {
  label: 'Why SmartBot?',
  eyebrow: 'For everyone / The problem',
  title: 'Long PDFs.<br /><span>Short on time.</span>',
  description: 'Finding one answer in a long document means searching, scrolling and reading. SmartBot lets you just ask.',
  visual: 'Before vs after.',
  accent: '#d64545',
  picture: problemPicture,
  body: '<div class="callout-line">You ask in normal words; it answers in seconds and tells you which page to check.</div>',
  pipeline: [],
};

const librarianSlide: Chapter = {
  label: 'RAG in 4 steps',
  eyebrow: 'RAG / The 4 steps',
  title: 'How RAG works<br /><span>in 4 steps.</span>',
  description: 'Cut the PDF into pieces, save them, find the right pieces for your question, and let the AI answer from them.',
  visual: 'RAG step by step.',
  accent: '#1f9e85',
  scene: 'rag',
  body: '<div class="callout-line">Click a step at the bottom to replay it. Space pauses the animation.</div>',
  pipeline: [
    { name: 'Cut', detail: 'PDF → pieces', say: '1. Your PDF is cut into small pieces. Each piece remembers its page.' },
    { name: 'Save', detail: 'ChromaDB', say: '2. The pieces are saved in our database, ChromaDB.' },
    { name: 'Find', detail: 'by meaning', say: '3. You ask a question. SmartBot finds the pieces that match its meaning.' },
    { name: 'Answer', detail: 'Groq AI', say: '4. The AI reads only those pieces and writes the answer, with the page.' },
  ],
};

const toolsSlide: Chapter = {
  label: 'The team',
  eyebrow: 'For everyone / Who does what',
  title: 'Six tools,<br /><span>each with one job.</span>',
  description: 'SmartBot is built from six free tools. Think of them as a small team where everyone has a single job.',
  visual: 'Tools as team members.',
  accent: '#c9971f',
  picture: toolsPicture,
  body: '',
  pipeline: [],
};

const meaningSlide: Chapter = {
  label: 'Step 3: Find',
  eyebrow: 'RAG / Step 3: find the right pieces',
  title: 'It searches by<br /><span>meaning, not spelling.</span>',
  description: 'Normal search needs the exact word. SmartBot knows that “money made” and “revenue” mean the same thing. (Example document.)',
  visual: 'Ctrl+F vs meaning search.',
  accent: '#3b7dd8',
  picture: meaningPicture,
  body: '<div class="callout-line">It keeps only the 5 closest pieces and throws the weak ones away.</div>',
  pipeline: [],
};

const exampleSlide: Chapter = {
  label: 'Real example',
  eyebrow: 'RAG / All 4 steps together',
  title: 'One question,<br /><span>start to finish.</span>',
  description: 'A real question asked to SmartBot about our Business Intelligence chapter, from typing it to reading the answer.',
  visual: 'A live walkthrough.',
  accent: '#c4487f',
  picture: examplePicture,
  body: '',
  pipeline: [],
};

const honestSlide: Chapter = {
  label: 'Step 4: Answer',
  eyebrow: 'RAG / Step 4: write the answer',
  title: 'The AI answers<br /><span>only from those pieces.</span>',
  description: 'We give the AI (Groq) the question plus the pieces we found. It writes a short answer and shows the pages. If the answer is not in the PDF, it says so instead of guessing.',
  visual: 'Found vs not found.',
  accent: '#6c5ce7',
  picture: honestPicture,
  body: '<div class="callout-line">Always check the cited page for important answers.</div>',
  pipeline: [],
};

// Diagram slides: one big labelled figure each.
const ragSlide: Chapter = {
  label: 'RAG diagram',
  eyebrow: 'Diagram / The whole flow',
  title: 'RAG in action:<br /><span>search first, then answer.</span>',
  description: 'Your question is turned into numbers, matched against the stored PDF chunks, and only the best passages are given to the AI to write the answer.',
  visual: 'RAG flow diagram.',
  accent: '#3b7dd8',
  picture: ragPicture,
  body: '<div class="callout-line">Retrieval = finding the passages. Generation = writing the answer from them.</div>',
  pipeline: [],
};

const chunkDiagramSlide: Chapter = {
  label: 'Chunks in ChromaDB',
  eyebrow: 'Diagram / Inside the database',
  title: 'What ChromaDB<br /><span>actually stores.</span>',
  description: 'Every chunk becomes one row: its text, its 384 numbers, the PDF name and the page. That page number is how answers can cite their source.',
  visual: 'Chunks to database rows.',
  accent: '#1f9e85',
  picture: chunkDiagramPicture,
  body: '',
  pipeline: [],
};

const codeSlide: Chapter = {
  label: 'The code',
  eyebrow: 'Diagram / The real code',
  title: 'Store and search<br /><span>in about 15 lines.</span>',
  description: 'This is the actual ChromaDB code in SmartBot: one call saves the chunks, one call finds the closest ones to a question.',
  visual: 'ChromaDB code.',
  accent: '#c4487f',
  picture: codePicture,
  body: '',
  pipeline: [],
};

const voiceSlide: Chapter = {
  label: 'Voice (STT & TTS)',
  eyebrow: 'Feature / Talk and listen',
  title: 'Ask by voice,<br /><span>hear the answer.</span>',
  description: 'Speech-to-text turns your spoken question into text. Text-to-speech reads SmartBot’s answer out loud.',
  visual: 'Voice flow.',
  accent: '#c9971f',
  picture: voicePicture,
  body: `<div class="fact-list"><div><span>STT</span><p><strong>faster-whisper</strong><small>Listens to your recording and writes down the words.</small></p></div><div><span>TTS</span><p><strong>pyttsx3</strong><small>Turns the answer text into a spoken voice.</small></p></div></div>`,
  pipeline: [],
};

const sttIdeaSlide: Chapter = {
  label: 'STT: the idea',
  eyebrow: 'Roshani / Speech-to-text (STT)',
  title: 'Talk to SmartBot<br /><span>instead of typing.</span>',
  description: 'My module is Speech-to-Text (STT). It turns your voice into written text, so you do not have to type every message yourself.',
  visual: 'Typing vs talking.',
  accent: '#2f7fc1',
  scene: 'sttIdea',
  body: uses([
    ['WHAT', 'Speech-to-Text', 'Your spoken words become written text.'],
    ['WHY', 'Easier to use', 'No need to type every message.'],
    ['WHO', 'Everyone', 'Helpful when typing is slow or hard.'],
  ]),
  pipeline: [
    { name: 'Typing', detail: 'slow', say: 'Without STT you type every letter yourself, one key at a time.' },
    { name: 'Talking', detail: 'easy', say: 'With STT you just say your question, and it is written for you.' },
  ],
};

const sttSlide: Chapter = {
  label: 'Speech-to-text',
  eyebrow: 'Roshani / How STT works',
  title: 'Speak your question,<br /><span>it types it for you.</span>',
  description: 'Click the microphone button, ask out loud, click again. A few seconds later your words are in the message box, and you press Send.',
  visual: 'How STT works.',
  accent: '#2f7fc1',
  scene: 'stt',
  body: '<div class="callout-line">The recording is deleted right after it is turned into text.</div>',
  pipeline: [
    { name: 'Record', detail: 'mic button', say: 'You click the microphone button and speak. It turns red while it records.' },
    { name: 'Send', detail: 'Flask', say: 'The recording is sent to our Flask server.' },
    { name: 'Listen', detail: 'faster-whisper', say: 'faster-whisper listens and writes down the words.' },
    { name: 'Type', detail: 'message box', say: 'The words appear in the message box. Press Send.' },
  ],
};

const sttPartsSlide: Chapter = {
  label: 'STT: what I used',
  eyebrow: 'Roshani / What I built',
  title: 'Three parts<br /><span>work together.</span>',
  description: 'The microphone button is on the chat page, Flask handles the website\'s request, and my Python file stt.py turns the voice into text.',
  visual: 'Page, server, stt.py.',
  accent: '#2f7fc1',
  scene: 'sttParts',
  body: uses([
    ['HTML', 'Microphone button', 'Added to the chat page. Turns red while recording.'],
    ['FLASK', 'Python backend', 'Handles the website\'s request at /api/stt/.'],
    ['AI', 'faster-whisper', 'Free speech model, runs on our own computer.'],
    ['CODE', 'stt.py', 'load_model() and speech_to_text().'],
  ]),
  pipeline: [
    { name: 'Chat page', detail: 'HTML', say: 'I added a microphone button to the chat page using HTML.' },
    { name: 'Flask', detail: 'backend', say: 'Flask, our Python backend, receives the recording from the website.' },
    { name: 'stt.py', detail: 'faster-whisper', say: 'My file stt.py uses faster-whisper to turn the sound into text and sends it back.' },
  ],
};

const ttsIdeaSlide: Chapter = {
  label: 'TTS: the idea',
  eyebrow: 'Emman / Text-to-speech (TTS)',
  title: 'Text in,<br /><span>voice out.</span>',
  description: 'Text-to-Speech (TTS) is a technology that converts written text into spoken audio. It lets computers read text aloud using an artificial voice.',
  visual: 'Text becomes a voice.',
  accent: '#b3602f',
  scene: 'ttsIdea',
  body: uses([
    ['IN', 'Written text', 'For example, SmartBot\'s answer.'],
    ['OUT', 'Spoken audio', 'An artificial voice reads it aloud.'],
  ]),
  pipeline: [
    { name: 'Written text', detail: 'input', say: 'We start with written text, like an answer from SmartBot.' },
    { name: 'Spoken audio', detail: 'output', say: 'TTS turns it into speech and an artificial voice reads it aloud.' },
  ],
};

const ttsStepsSlide: Chapter = {
  label: 'TTS: how it works',
  eyebrow: 'Emman / How does it work?',
  title: 'TTS works in<br /><span>five steps.</span>',
  description: 'The text goes in, is processed and analysed, a speech model turns it into a voice, and the voice comes out.',
  visual: 'The five steps of TTS.',
  accent: '#b3602f',
  scene: 'ttsSteps',
  body: '<div class="callout-line">Click a step at the bottom to replay it. Space pauses the animation.</div>',
  pipeline: [
    { name: 'Text input', detail: 'enter text', say: '1. Text input: the user enters or uploads written text.' },
    { name: 'Processing', detail: 'words, punctuation', say: '2. Text processing: the system looks at the words, punctuation and sentence structure.' },
    { name: 'Analysis', detail: 'pronunciation, pauses', say: '3. Text analysis: it works out pronunciation, grammar and pauses.' },
    { name: 'Generation', detail: 'speech model', say: '4. Speech generation: a speech synthesis model turns the text into an artificial voice.' },
    { name: 'Output', detail: 'speakers / file', say: '5. Audio output: the speech plays through speakers or is given as an audio file.' },
  ],
};

const ttsSlide: Chapter = {
  label: 'TTS in SmartBot',
  eyebrow: 'Emman / TTS in SmartBot',
  title: 'Click Listen,<br /><span>hear the answer.</span>',
  description: 'Every answer has a Listen button. SmartBot reads the answer out loud, without saying the symbols.',
  visual: 'How TTS works in SmartBot.',
  accent: '#b3602f',
  scene: 'tts',
  body: uses([
    ['PAGE', 'Listen button', 'Added under every answer. Only one answer talks at a time.'],
    ['FLASK', 'Route /api/tts/', 'Gets the text, sends back a .wav sound file.'],
    ['VOICE', 'pyttsx3', 'Uses the voices already on the computer. Offline, 175 words a minute.'],
    ['CODE', 'eman_saeed/tts.py', 'clean_text() and text_to_speech().'],
  ]),
  pipeline: [
    { name: 'Click', detail: 'Listen', say: 'You click Listen under an answer.' },
    { name: 'Clean', detail: 'clean_text()', say: 'Symbols like ** = -> are removed, so the voice does not read them.' },
    { name: 'Speak', detail: 'pyttsx3', say: 'pyttsx3 turns the words into a voice.' },
    { name: 'Play', detail: 'browser', say: 'The browser plays it. You hear the answer.' },
  ],
};

const ttsFeaturesSlide: Chapter = {
  label: 'TTS: features',
  eyebrow: 'Emman / Main features of TTS',
  title: 'Main features<br /><span>of TTS.</span>',
  description: 'These are the main features TTS systems offer. The coloured tag on each card shows how far SmartBot has it today.',
  visual: 'Six TTS features.',
  accent: '#b3602f',
  picture: ttsFeaturesPicture,
  body: '<div class="callout-line">Green = in SmartBot. Orange = partly. Grey = an idea for the future.</div>',
  pipeline: [],
};

const studyIdeaSlide: Chapter = {
  label: 'Study Rescue: the plan',
  eyebrow: 'Waiz / Study Rescue',
  title: 'Behind on studies?<br /><span>Get a rescue plan.</span>',
  description: 'Study Rescue builds a study plan before the exam. The student adds topics, and SmartBot decides what to study first and for how long.',
  visual: 'From topics to a day-by-day plan.',
  accent: '#1f7a8c',
  scene: 'studyPlan',
  body: uses([
    ['IN', 'Profile and topics', 'Exam date, hours per week, and each topic\'s importance and difficulty.'],
    ['SCORE', 'Priority', 'Importance × 2 + difficulty × 1.5, plus extra when the deadline is close.'],
    ['OUT', 'Schedule', 'The week\'s hours shared out by score, one topic per day.'],
  ]),
  pipeline: [
    { name: 'Add topics', detail: 'profile + syllabus', say: 'The student enters the exam date, study hours per week, and the syllabus topics.' },
    { name: 'Score', detail: 'planner.py', say: 'Every topic gets a priority score from its importance, difficulty and deadline.' },
    { name: 'Schedule', detail: 'build_schedule()', say: 'The hours are shared out by score, so the most urgent topic comes first.' },
  ],
};

const studyAiSlide: Chapter = {
  label: 'Study Rescue: Study AI',
  eyebrow: 'Waiz / Study AI',
  title: 'Upload your notes,<br /><span>learn three ways.</span>',
  description: 'Upload notes as PDFs, photos or text files. The Study AI can teach them, search the web for examples, or quiz you and grade your answers.',
  visual: 'Notes in, three ways to learn out.',
  accent: '#1f7a8c',
  scene: 'studyTutor',
  body: '<div class="callout-line">If no AI key is set, it still works: it makes a simple summary or quiz from the notes itself.</div>',
  pipeline: [
    { name: 'Upload notes', detail: 'PDF, photo, text', say: 'The student uploads notes: PDFs, photos of handwritten notes, or text files.' },
    { name: 'Teach', detail: 'explain + summarise', say: 'Teach and analyse: the AI explains the notes in simple words and lists the key points.' },
    { name: 'Online search', detail: 'web examples', say: 'Online search: the AI adds useful examples from the web, kept apart from the notes.' },
    { name: 'Quiz', detail: 'questions + grading', say: 'Quiz: five questions from the notes; then it marks each answer right or wrong and explains.' },
  ],
};

const studyFilesSlide: Chapter = {
  label: 'Study Rescue in SmartBot',
  eyebrow: 'Waiz / How it is built',
  title: 'One button,<br /><span>one folder.</span>',
  description: 'Study Rescue opens from the Study Rescue button on the chat page. It runs on the same Flask server, with its own folder and its own database.',
  visual: 'The files in Waiz_Daniel/.',
  accent: '#1f7a8c',
  picture: studyFilesPicture,
  body: '<div class="callout-line">app.py switches it on with one line: app.register_blueprint(study_rescue_bp).</div>',
  pipeline: [],
};

const techChapters: Chapter[] = [
  {
    label: 'Meet SmartBot',
    eyebrow: 'Intro / A look inside your PDF chatbot',
    title: 'SmartBot.<br /><span>PDFs, answered.</span>',
    description:
      'RAG means retrieval-augmented generation: find relevant PDF passages first, then generate an answer from them.',
    visual: 'The complete RAG pipeline.',
    accent: '#6c5ce7',
    scene: 'overview',
    body: '',
    pipeline: [
      { name: 'PDF upload', detail: 'Flask · app.py', say: 'You upload a PDF so SmartBot can learn what is inside it.' },
      { name: 'Text → chunks', detail: 'PyMuPDF · chroma_pdf.py', say: 'The text is cut into small, overlapping pieces called chunks.' },
      { name: 'Vector index', detail: 'MiniLM · ChromaDB', say: 'Each chunk becomes a list of numbers (a vector) that captures its meaning.' },
      { name: 'Question → answer', detail: 'reterivial.py → llm.py → Groq', say: 'Your question finds the closest chunks, and the AI answers from them.' },
      { name: 'Chat history', detail: 'SQLite · chat_db.py', say: 'The conversation is saved, so follow-up questions make sense.' },
    ],
  },
  {
    label: 'Upload & extract',
    eyebrow: '01 / Build the knowledge base',
    title: 'Start with a PDF.<br /><span>Extract its readable text.</span>',
    description:
      'The browser posts a PDF to Flask. PyMuPDF reads selectable text page by page and keeps each page number for later citations.',
    visual: 'Upload → text extraction.',
    accent: '#1f9e85',
    scene: 'upload',
    body: `
      <div class="fact-list"><div><span>01</span><p><strong>Validate the upload</strong><small><code>POST /api/pdf/</code> accepts PDFs with a 25 MB request limit; the filename is sanitized.</small></p></div><div><span>02</span><p><strong>Read each page</strong><small>PyMuPDF extracts text; pages with no text are skipped.</small></p></div><div><span>03</span><p><strong>Keep source locations</strong><small>Each extracted page keeps its one-based page number for citations.</small></p></div></div>
      <div class="callout-line">Scanned/image-only pages are not OCR’d. A PDF with no extractable text is rejected.</div>`,
    pipeline: [
      { name: 'Browser', detail: 'Select a PDF', say: 'You pick a PDF in the browser and it is sent to the server.' },
      { name: 'Flask · app.py', detail: 'POST /api/pdf/ · request limit 25 MB', say: 'The Flask server checks that it really is a PDF and under 25 MB.' },
      { name: 'Temporary file', detail: 'Removed after indexing', say: 'The PDF is kept as a temporary file only while it is being read.' },
      { name: 'PyMuPDF · chroma_pdf.py', detail: 'Extract text + page number', say: 'PyMuPDF reads the text of every page and remembers each page number.' },
    ],
  },
  {
    label: 'Chunk & index',
    eyebrow: '02 / Make text searchable by meaning',
    title: 'Turn page text into<br /><span>a searchable vector index.</span>',
    description:
      'SmartBot splits each page into overlapping passages, embeds them with the same model used for questions, and stores them in persistent ChromaDB.',
    visual: 'Chunk → embed → store.',
    accent: '#d9733f',
    scene: 'chunk',
    body: `
      <div class="fact-list"><div><span>01</span><p><strong>Chunk each page</strong><small>About 800 characters per chunk, with 150 characters of overlap; cuts prefer sentence or word boundaries.</small></p></div><div><span>02</span><p><strong>Embed the chunks</strong><small><code>all-MiniLM-L6-v2</code> converts each text chunk into a vector of numbers representing meaning.</small></p></div><div><span>03</span><p><strong>Persist searchable records</strong><small>ChromaDB stores text, vectors, and filename/page metadata in persistent <code>pdf_documents</code>; IDs use the PDF SHA-256 hash and chunk index.</small></p></div></div>
      <div class="callout-line">The ChromaDB HNSW index uses cosine distance. Each upload replaces the previous PDF.</div>`,
    pipeline: [
      { name: 'Page text', detail: 'Whitespace normalized', say: 'Each page’s text is cleaned: line breaks and extra spaces are removed.' },
      { name: 'Chunker · chroma_pdf.py', detail: '~800 chars · 150-char overlap', say: 'The text is cut into ~800-character chunks. Neighbours share 150 characters, so no sentence is lost at a cut.' },
      { name: 'all-MiniLM-L6-v2', detail: 'One embedding per chunk', say: 'The MiniLM model turns every chunk into 384 numbers that describe its meaning.' },
      { name: 'ChromaDB', detail: 'HNSW · cosine · source/page', say: 'ChromaDB stores each chunk’s text, its 384 numbers and its page number.' },
    ],
  },
  {
    label: 'Embeddings explained',
    eyebrow: '03 / How a computer compares meaning',
    title: 'Meaning becomes<br /><span>a position in space.</span>',
    description:
      'An embedding is a list of numbers that describes what a piece of text means. Texts with similar meaning get similar numbers, so they sit close together.',
    visual: 'Similar meaning = nearby points.',
    accent: '#3b7dd8',
    scene: 'embeddings',
    body: `
      <div class="fact-list"><div><span>01</span><p><strong>Text → numbers</strong><small>MiniLM reads a chunk and outputs 384 numbers. We can only draw 3 dimensions, but the idea is the same.</small></p></div><div><span>02</span><p><strong>Close = similar</strong><small>“sales”, “revenue” and “profit” land near each other, far away from “cat” and “dog”.</small></p></div><div><span>03</span><p><strong>Distance = relevance</strong><small>Cosine distance compares the direction of two vectors: 0 means the same meaning, 1 means unrelated.</small></p></div></div>
      <div class="callout-line">This is why SmartBot finds the right page even when your question uses different words from the PDF.</div>`,
    pipeline: [
      { name: 'Text → numbers', detail: '384 numbers per chunk', say: 'A sentence goes into MiniLM and comes out as 384 numbers: one point in space.' },
      { name: 'Similar = close', detail: 'Same topic, same area', say: 'Words and sentences with similar meaning end up close together.' },
      { name: 'Different = far', detail: 'Unrelated topics drift apart', say: 'Unrelated meanings, like “profit” and “puppy”, are far apart.' },
      { name: 'Distance = relevance', detail: 'Cosine: 0 same · 1 unrelated', say: 'The angle between two vectors gives the cosine distance: small means similar.' },
    ],
  },
  {
    label: 'Question & retrieve',
    eyebrow: '04 / Find the evidence',
    title: 'A question becomes<br /><span>a meaning-based search.</span>',
    description:
      'For <code>/api/chat/</code>, SmartBot embeds the question, asks ChromaDB for the nearest chunks, and filters out weak matches.',
    visual: 'Question → nearest chunks.',
    accent: '#c4487f',
    scene: 'retrieve',
    body: `
      <div class="fact-list"><div><span>01</span><p><strong>Embed the question</strong><small>The same <code>all-MiniLM-L6-v2</code> model encodes the user's question.</small></p></div><div><span>02</span><p><strong>Search the vector collection</strong><small>ChromaDB returns up to 5 nearest chunks by default, with their cosine distances and source metadata.</small></p></div><div><span>03</span><p><strong>Filter weak matches</strong><small>Chunks with distance above <code>0.85</code> are dropped; lower cosine distance means a closer match.</small></p></div></div>
      <div class="callout-line">For follow-ups, the latest previous user question is added to the new search text.</div>`,
    pipeline: [
      { name: 'Question', detail: 'POST /api/chat/ · JSON', say: 'You type a question in the chat.' },
      { name: 'Query embedding', detail: 'MiniLM · chroma_pdf.py', say: 'The question is turned into 384 numbers by the same MiniLM model, so it lands in the same space as the chunks.' },
      { name: 'ChromaDB search', detail: 'reterivial.py · top 5', say: 'ChromaDB finds the 5 chunks closest to the question.' },
      { name: 'Relevance filter', detail: 'Keep distance ≤ 0.85', say: 'Chunks that are too far away (distance above 0.85) are dropped, so the AI only sees relevant text.' },
    ],
  },
  {
    label: 'Generate & cite',
    eyebrow: '05 / Ground the answer',
    title: 'Give Groq the evidence.<br /><span>Return an answer with sources.</span>',
    description:
      'Only retrieved passages, their filename/page metadata, the question, and recent chat history are sent to the answer model.',
    visual: 'Evidence → Groq → answer.',
    accent: '#c9971f',
    scene: 'generate',
    body: `
      <div class="fact-list"><div><span>01</span><p><strong>Build grounded context</strong><small>Each passage is labeled with its PDF filename and page; the system prompt treats this as reference data, not instructions.</small></p></div><div><span>02</span><p><strong>Generate with Groq</strong><small>Default model: <code>openai/gpt-oss-120b</code> (configurable); temperature <code>0.2</code>; last 6 messages are included.</small></p></div><div><span>03</span><p><strong>Return the answer + sources</strong><small>The prompt says not to invent facts and to say when the PDFs don't contain an answer. The API returns unique filename/page pairs.</small></p></div></div>
      <div class="callout-line">The Groq API key is read from the server-side <code>GROQ_API_KEY</code> environment variable.</div>`,
    pipeline: [
      { name: 'Retrieved passages', detail: 'Text + filename/page', say: 'The question and the matching passages, with their page numbers, are collected.' },
      { name: 'System prompt + history', detail: 'Grounded-answer rules · last 6 messages', say: 'Rules (use only the PDFs, cite pages) and the last 6 chat messages are added.' },
      { name: 'Groq chat completion', detail: 'llm.py · default: openai/gpt-oss-120b', say: 'Everything is sent to the Groq AI model, which writes the answer.' },
      { name: 'Answer + citations', detail: 'Unique source/page pairs returned', say: 'The answer comes back with the pages it used, so you can check it.' },
    ],
  },
  {
    label: 'Chat memory',
    eyebrow: '06 / Keep the conversation',
    title: 'Follow-ups keep<br /><span>their place in the conversation.</span>',
    description:
      'SQLite stores each conversation and its messages. The next request can reuse its chat ID to load history and retrieve context for follow-up questions.',
    visual: 'Chat ID → history → follow-up.',
    accent: '#6c5ce7',
    scene: 'memory',
    body: `
      <div class="fact-list"><div><span>01</span><p><strong>Start or resume a chat</strong><small>A new chat is created only after a successful answer; an existing <code>chat_id</code> loads its messages.</small></p></div><div><span>02</span><p><strong>Save the exchange</strong><small>SQLite at <code>database/chats.db</code> stores chat titles, user/assistant messages, and source/page pairs.</small></p></div><div><span>03</span><p><strong>Resolve follow-ups</strong><small>The latest previous user question is combined with the new question for retrieval; up to 6 recent messages go to Groq.</small></p></div></div>
      <div class="callout-line">The original PDF is temporary; ChromaDB keeps extracted chunks/vectors, while SQLite keeps chat history.</div>`,
    pipeline: [
      { name: 'Browser', detail: 'Sends question + optional chat_id', say: 'A follow-up question is sent together with the chat’s ID.' },
      { name: 'SQLite · chat_db.py', detail: 'Load messages and sources', say: 'SmartBot loads that chat’s earlier messages from chats.db.' },
      { name: 'Follow-up retrieval', detail: 'Previous + current question', say: 'The previous question is added to the search, so “explain more” still finds the right pages.' },
      { name: 'SQLite · chat_db.py', detail: 'Save exchange after success', say: 'Only after a successful answer are the new question and answer saved.' },
    ],
  },
  {
    label: 'Boundaries & demo',
    eyebrow: '07 / What this build really does',
    title: 'Useful answers start<br /><span>with honest boundaries.</span>',
    description:
      'The pipeline is only as good as the text it can read and the passages it can retrieve. Here is what to verify in a live demo.',
    visual: 'Know the data path.',
    accent: '#1f9e85',
    scene: 'boundaries',
    body: `
      <div class="fact-list"><div><span>01</span><p><strong>Text PDFs only</strong><small>PyMuPDF reads selectable text; scanned pages need OCR, which is not included.</small></p></div><div><span>02</span><p><strong>Check the cited page</strong><small>Similarity is a retrieval signal—not proof. Verify the source passage before relying on an answer.</small></p></div><div><span>03</span><p><strong>Inspect the data stores</strong><small>ChromaDB holds chunk text/vectors/metadata; SQLite holds chats. The original upload is removed after indexing.</small></p></div></div>
      <div class="callout-line"><code>POST /api/search/</code> returns matching text, source/page, and distance (3 results by default) without calling Groq.</div>
      <div class="closing-signoff">Upload a PDF → ask a question → follow the cited page.</div>`,
    pipeline: [
      { name: 'Upload a text PDF', detail: '≤ 25 MB', say: 'Use PDFs with real, selectable text. Scanned photos have no text to read.' },
      { name: 'Ask a document question', detail: 'POST /api/chat/', say: 'Ask a question about the document.' },
      { name: 'Read the cited page', detail: 'Verify the answer', say: 'Open the cited page and check the answer yourself.' },
    ],
  },
];

// Slide order: the plain-language picture slides sit between the technical ones.
const [intro, upload, chunk, embeddings, retrieve, generate, memory, boundaries] = techChapters;
// The talk: a simple RAG story, then the two voice slides, then thank you.
const chapters: Chapter[] = [
  welcomeSlide, todaySlide, problemSlide, ragIdeaSlide, librarianSlide,
  piecesSlide, meaningSlide, honestSlide, exampleSlide,
  sttIdeaSlide, sttSlide, sttPartsSlide,
  ttsIdeaSlide, ttsStepsSlide, ttsSlide, ttsFeaturesSlide,
  studyIdeaSlide, studyAiSlide, studyFilesSlide, thanksSlide,
];

// Technical slides we took out to keep the talk simple.
// To show one again, move it into the list above.
export const extraSlides: Chapter[] = [
  intro, ragSlide, toolsSlide, upload, chunk, chunkDiagramSlide, embeddings,
  retrieve, codeSlide, generate, memory, voiceSlide, boundaries,
];

const team = ['Kamran', 'Roshni', 'Emman Sayeed', 'Waiz Daniel'];

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
  throw new Error('Presentation root element is missing.');
}

app.innerHTML = `
  <canvas id="dots" aria-hidden="true"></canvas>
  <canvas id="ai-scene" aria-label="Animated 3D explanation of the current step"></canvas>
  <div class="scrim" aria-hidden="true"></div>
  <header class="topbar">
    <a class="brand" href="#" aria-label="SmartBot, back to the first slide"><span class="brand-mark">S</span><span>SmartBot</span></a>
    <nav class="progress" aria-label="Chapters"></nav>
    <button class="notes-button" type="button" title="Speaker notes (N)">Notes</button>
    <button class="overview-button" type="button">All chapters</button>
  </header>
  <main class="stage">
    <section class="slide-content" aria-live="polite"></section>
    <div class="scene-target" aria-hidden="true"></div>
    <aside class="dock" aria-label="What the animation shows">
      <p class="phase-caption" aria-live="polite"></p>
      <div class="dock-row">
        <ol class="workflow-steps"></ol>
        <button class="play-button" type="button">Pause</button>
      </div>
    </aside>
    <footer class="slide-footer">
      <button class="nav-button previous-button" type="button" aria-label="Previous slide">‹</button>
      <span class="slide-number"></span>
      <button class="nav-button next-button" type="button" aria-label="Next slide">›</button>
    </footer>
  </main>
  <aside class="notes-panel" hidden aria-label="Speaker notes"><p class="notes-title">What to say · press N to hide</p><ul></ul></aside>
  <div class="overview-overlay" hidden>
    <div class="overview-dialog" role="dialog" aria-modal="true" aria-labelledby="overview-title">
      <div class="overview-heading"><h2 id="overview-title">Jump to a chapter</h2><button class="overview-close" type="button" aria-label="Close">×</button></div>
      <div class="overview-grid"></div>
      <p class="overview-hint">Keys: ← → move · N notes on the slide · P presenter window (notes on your laptop) · Space pause animation.</p>
    </div>
  </div>
`;

const content = app.querySelector<HTMLElement>('.slide-content')!;
const progress = app.querySelector<HTMLElement>('.progress')!;
const overviewGrid = app.querySelector<HTMLDivElement>('.overview-grid')!;
const sceneCanvas = app.querySelector<HTMLCanvasElement>('#ai-scene')!;
const sceneTarget = app.querySelector<HTMLDivElement>('.scene-target')!;
const workflowSteps = app.querySelector<HTMLOListElement>('.workflow-steps')!;
const phaseCaption = app.querySelector<HTMLParagraphElement>('.phase-caption')!;
const playButton = app.querySelector<HTMLButtonElement>('.play-button')!;
const notesPanel = app.querySelector<HTMLElement>('.notes-panel')!;
const notesList = notesPanel.querySelector('ul')!;
const toggleNotes = () => {
  notesPanel.hidden = !notesPanel.hidden;
  app!.querySelector('.notes-button')!.classList.toggle('is-on', !notesPanel.hidden);
};
app.querySelector('.notes-button')!.addEventListener('click', toggleNotes);

// Presenter window (press P): put it on your laptop screen, and the slides on the projector.
// It shows what to say now and what comes next, and follows the slides as you move.
let presenter: Window | null = null;
const updatePresenter = () => {
  if (!presenter || presenter.closed) return;
  const chapter = chapters[current];
  const next = chapters[current + 1];
  const lines = (notes[chapter.label] ?? []).map((line) => `<li>${line}</li>`).join('');
  presenter.document.body.innerHTML = `
    <p style="color:#888">Slide ${current + 1} of ${chapters.length} · use ← → here or on the slides</p>
    <h1>${chapter.label}</h1>
    <ul>${lines}</ul>
    <p style="color:#888">Next: <b>${next ? next.label : 'the end'}</b></p>`;
};
const openPresenter = () => {
  presenter = window.open('', 'smartbot-presenter', 'width=700,height=600');
  if (!presenter) return alert('Please allow pop-ups for this page to open the presenter window.');
  presenter.document.title = 'SmartBot: speaker notes';
  presenter.document.body.style.cssText = 'font: 22px/1.6 Arial, sans-serif; padding: 24px; background: #fbf6ea;';
  presenter.onkeydown = (event) => window.dispatchEvent(new KeyboardEvent('keydown', { key: event.key })); // arrows work there too
  updatePresenter();
};
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let current = 0;

const plainTitle = (chapter: Chapter) => chapter.title.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const pad = (n: number) => String(n).padStart(2, '0');
const initials = (name: string) => name.split(' ').map((part) => part[0]).join('').slice(0, 2);

progress.innerHTML = chapters
  .map(
    (chapter, index) => `
      <button class="progress-item" type="button" data-index="${index}" aria-label="Chapter ${index + 1}: ${chapter.label}">
        <span class="progress-bar"></span><span class="progress-label">${index + 1}. ${chapter.label}</span>
      </button>`,
  )
  .join('');

overviewGrid.innerHTML = chapters
  .map(
    (chapter, index) => `
      <button class="overview-card" type="button" data-index="${index}" style="--card-accent:${chapter.accent}">
        <span class="overview-card-number">${pad(index + 1)}</span>
        <span class="overview-card-label">${chapter.label}</span>
        <span class="overview-card-title">${plainTitle(chapter)}</span>
      </button>`,
  )
  .join('');

/* ---------------------------------------------------------------- 3D stage */

// alpha: the canvas is see-through, so the cream page and the dots show behind the 3D shapes.
const renderer = new THREE.WebGLRenderer({ canvas: sceneCanvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
camera.position.set(0, 0, 8.7);

scene.add(new THREE.AmbientLight(0xfff4e0, 2.5));
const keyLight = new THREE.PointLight(0x9f87ff, 42, 18);
keyLight.position.set(3.2, 2.8, 4.4);
scene.add(keyLight);
const rimLight = new THREE.PointLight(0x69ebd1, 22, 18);
rimLight.position.set(-4, -2, 2);
scene.add(rimLight);

// A coloured haze behind the scene that takes on each chapter's colour.
function radialTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, 'rgba(255,255,255,0.9)');
  gradient.addColorStop(0.4, 'rgba(255,255,255,0.28)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}
const haze = new THREE.Sprite(
  new THREE.SpriteMaterial({ map: radialTexture(), color: '#6c5ce7', transparent: true, opacity: 0.12, depthWrite: false }),
);
haze.scale.set(14, 14, 1);
haze.position.z = -6;
scene.add(haze);
const hazeColor = new THREE.Color('#6c5ce7');


const PHASE_SECONDS = 3.6; // how long each step animates
const HOLD_SECONDS = 2.5; // pause on the finished picture before replaying
const ENTER_SECONDS = 1.1; // the scene swings in when a slide opens
let activeScene: SceneHandle | null = null;
let sceneStart = 0;
let heldAt: number | null = null; // paused at this step position, or null while playing
let stopAt: number | null = null; // play until this step position, then pause
let activePhase = -1;
let lastU = 0;
let baseScale = 1;
let enterStart = 0;

function showScene(index: number) {
  if (activeScene) {
    scene.remove(activeScene.group);
    disposeScene(activeScene.group);
  }
  const sceneName = chapters[index].scene;
  activeScene = sceneName ? buildScene(sceneName, chapters[index].accent) : null; // picture slides: stars only
  if (activeScene) scene.add(activeScene.group);
  sceneStart = clock.getElapsedTime();
  enterStart = sceneStart;
  heldAt = null;
  stopAt = null;
  activePhase = -1;
  updatePlayButton();
  fitScene();
}

/** Place the scene inside the empty area marked by .scene-target. */
function fitScene() {
  if (!activeScene) return;
  const canvasBox = sceneCanvas.getBoundingClientRect();
  const target = sceneTarget.getBoundingClientRect();
  if (canvasBox.height === 0 || target.height === 0) return;
  const viewHeight = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const unitsPerPx = viewHeight / canvasBox.height;
  baseScale = Math.min((target.width * unitsPerPx) / 6.3, (target.height * unitsPerPx) / 4.6, 1.35);
  activeScene.group.position.x = (target.left + target.width / 2 - (canvasBox.left + canvasBox.width / 2)) * unitsPerPx;
  activeScene.group.position.y = (canvasBox.top + canvasBox.height / 2 - (target.top + target.height / 2)) * unitsPerPx;
  haze.position.x = activeScene.group.position.x;
  haze.position.y = activeScene.group.position.y;
}

function setPhase(phase: number) {
  activePhase = phase;
  const step = chapters[current].pipeline[phase];
  phaseCaption.innerHTML = `<span class="phase-number">Step ${phase + 1} of ${chapters[current].pipeline.length}</span>${step.say}`;
  workflowSteps.querySelectorAll('.workflow-step').forEach((item, index) => {
    item.classList.toggle('is-active', index === phase);
    item.classList.toggle('is-done', index < phase);
  });
}

function updatePlayButton() {
  playButton.textContent = heldAt === null ? 'Pause' : 'Play';
  playButton.classList.toggle('is-paused', heldAt !== null);
}

const resizeObserver = new ResizeObserver(() => {
  const width = window.innerWidth;
  const height = window.innerHeight;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  fitScene();
});
resizeObserver.observe(document.body);

let pointerX = 0;
let pointerY = 0;
window.addEventListener(
  'pointermove',
  (event) => {
    pointerX = (event.clientX / window.innerWidth - 0.5) * 2;
    pointerY = (event.clientY / window.innerHeight - 0.5) * 2;
  },
  { passive: true },
);

const clock = new THREE.Clock();
let animationFrame = 0;
const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

function animate() {
  animationFrame = window.requestAnimationFrame(animate);
  const time = clock.getElapsedTime();
  const motion = reducedMotion ? 0 : 1;


  (haze.material as THREE.SpriteMaterial).color.lerp(hazeColor, 0.04);
  keyLight.color.lerp(hazeColor, 0.04);
  rimLight.color.lerp(hazeColor, 0.04);

  if (activeScene) {
    const steps = chapters[current].pipeline.length;
    let u = heldAt ?? Math.min(((time - sceneStart) % (steps * PHASE_SECONDS + HOLD_SECONDS)) / PHASE_SECONDS, steps);
    if (heldAt === null && stopAt !== null && u >= stopAt) {
      heldAt = u = stopAt;
      stopAt = null;
      updatePlayButton();
    }
    lastU = u;
    activeScene.update(u, time);

    const enter = reducedMotion ? 1 : ease((time - enterStart) / ENTER_SECONDS);
    activeScene.group.scale.setScalar(baseScale * (0.82 + 0.18 * enter));
    activeScene.group.rotation.y = (1 - enter) * -0.7 + pointerX * 0.06 * motion;
    activeScene.group.rotation.x = pointerY * 0.04 * motion;

    const phase = Math.min(Math.floor(u), steps - 1);
    if (phase !== activePhase) setPhase(phase);
  }
  renderer.render(scene, camera);
}
animate();

/* ---------------------------------------------------------------- slides */

function slideMarkup(chapter: Chapter, index: number) {
  const [number, ...rest] = chapter.eyebrow.split(' / ');
  const kicker = rest.length ? rest.join(' / ') : chapter.eyebrow;
  const lines = chapter.title.split('<br />').map((line, i) => `<span class="title-line" style="--line:${i}"><span>${line.replace(/<\/?span>/g, '')}</span></span>`);
  const teamMarkup =
    index === 0
      ? `<div class="team"><p class="team-heading">Presented by</p><ul class="team-list">${team
          .map((name) => `<li><span class="avatar">${initials(name)}</span>${name}</li>`)
          .join('')}</ul></div>`
      : '';
  return `
    <div class="slide-copy ${index === 0 ? 'is-cover' : ''}">
      <p class="kicker"><span class="kicker-number">${number}</span>${kicker}</p>
      <h1>${lines.join('')}</h1>
      <p class="slide-description">${chapter.description}</p>
      <div class="chapter-content">${chapter.body}</div>
      ${teamMarkup}
    </div>`;
}

function renderSlide(index: number) {
  current = (index + chapters.length) % chapters.length;
  const chapter = chapters[current];
  document.documentElement.style.setProperty('--accent', chapter.accent);
  hazeColor.set(chapter.accent);
  setDotColor(chapter.accent);

  content.innerHTML = slideMarkup(chapter, current);
  notesList.replaceChildren(...(notes[chapter.label] ?? []).map((line) => Object.assign(document.createElement('li'), { textContent: line })));
  updatePresenter();
  // Picture slides draw their HTML picture where the 3D scene would be, and hide the step dock.
  sceneTarget.innerHTML = chapter.picture ?? '';
  sceneTarget.toggleAttribute('aria-hidden', !chapter.picture);
  app!.querySelector('.stage')!.classList.toggle('has-picture', Boolean(chapter.picture));
  workflowSteps.innerHTML = chapter.pipeline
    .map(
      (step, i) => `
        <li><button class="workflow-step" type="button" data-step="${i}" title="${step.name}: ${step.detail}">
          <span class="workflow-step-number">${i + 1}</span>
          <span class="workflow-step-copy"><strong>${step.name}</strong><small>${step.detail}</small></span>
        </button></li>`,
    )
    .join('');
  showScene(current);

  progress.querySelectorAll<HTMLButtonElement>('.progress-item').forEach((item, i) => {
    item.classList.toggle('is-active', i === current);
    item.classList.toggle('is-done', i < current);
    if (i === current) item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');
  });
  overviewGrid.querySelectorAll<HTMLButtonElement>('.overview-card').forEach((item, i) => item.classList.toggle('is-current', i === current));
  app!.querySelector<HTMLSpanElement>('.slide-number')!.innerHTML = `<b>${pad(current + 1)}</b> / ${pad(chapters.length)}`;
  app!.querySelector<HTMLButtonElement>('.previous-button')!.disabled = current === 0;
  app!.querySelector<HTMLButtonElement>('.next-button')!.setAttribute('aria-label', current === chapters.length - 1 ? 'Back to the first slide' : 'Next slide');
}

const goTo = (index: number) => renderSlide(index);

app.querySelector('.next-button')!.addEventListener('click', () => goTo(current + 1));
app.querySelector('.previous-button')!.addEventListener('click', () => goTo(current - 1));
app.querySelector('.brand')!.addEventListener('click', (event) => {
  event.preventDefault();
  goTo(0);
});
progress.addEventListener('click', (event) => {
  const target = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-index]');
  if (target) goTo(Number(target.dataset.index));
});

workflowSteps.addEventListener('click', (event) => {
  const target = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-step]');
  if (!target) return;
  const step = Number(target.dataset.step);
  heldAt = null;
  stopAt = step + 0.999; // replay this step, then stay on it
  sceneStart = clock.getElapsedTime() - step * PHASE_SECONDS;
  updatePlayButton();
});

playButton.addEventListener('click', () => {
  const steps = chapters[current].pipeline.length;
  if (heldAt === null) {
    heldAt = lastU;
  } else {
    sceneStart = clock.getElapsedTime() - (heldAt >= steps ? 0 : heldAt) * PHASE_SECONDS;
    heldAt = null;
  }
  stopAt = null;
  updatePlayButton();
});

const overlay = app.querySelector<HTMLDivElement>('.overview-overlay')!;
const openOverview = () => {
  overlay.hidden = false;
  app!.querySelector<HTMLButtonElement>('.overview-close')!.focus();
};
const closeOverview = () => {
  overlay.hidden = true;
  app!.querySelector<HTMLButtonElement>('.overview-button')!.focus();
};
app.querySelector('.overview-button')!.addEventListener('click', openOverview);
app.querySelector('.overview-close')!.addEventListener('click', closeOverview);
overviewGrid.addEventListener('click', (event) => {
  const target = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-index]');
  if (!target) return;
  closeOverview();
  goTo(Number(target.dataset.index));
});
overlay.addEventListener('click', (event) => {
  if (event.target === overlay) closeOverview();
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !overlay.hidden) {
    closeOverview();
    return;
  }
  if (!overlay.hidden) return;
  if (event.key === 'n' || event.key === 'N') toggleNotes();
  if (event.key === 'p' || event.key === 'P') openPresenter();
  if (event.key === 'ArrowRight' || event.key === 'PageDown') {
    event.preventDefault();
    goTo(current + 1);
  }
  if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
    event.preventDefault();
    goTo(current - 1);
  }
  if (event.key === ' ' && (event.target as HTMLElement).tagName !== 'BUTTON') {
    event.preventDefault();
    playButton.click(); // space bar pauses or plays the animation
  }
});

let touchStartX = 0;
app.addEventListener('touchstart', (event) => (touchStartX = event.changedTouches[0].clientX), { passive: true });
app.addEventListener(
  'touchend',
  (event) => {
    const distance = event.changedTouches[0].clientX - touchStartX;
    if (Math.abs(distance) > 70) goTo(current + (distance < 0 ? 1 : -1));
  },
  { passive: true },
);

window.addEventListener('pagehide', () => {
  window.cancelAnimationFrame(animationFrame);
  resizeObserver.disconnect();
  renderer.dispose();
});

startDots(app.querySelector<HTMLCanvasElement>('#dots')!);
renderSlide(0);
// Labels are drawn with the web fonts, so rebuild the first scene once they have loaded.
document.fonts.ready.then(() => showScene(current));
