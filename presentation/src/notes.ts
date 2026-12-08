/* Speaker notes: what to say on each slide, in simple words.
   Press N (or the Notes button) during the talk to show or hide them.
   The key is the slide's label (the name in the top bar). Edit freely. */

export const notes: Record<string, string[]> = {
  'Welcome': [
    'Good morning everyone, and welcome! Thank you for being here.',
    'We are Kamran, Roshni and Emman, and our project is called SmartBot.',
    '(Kamran) I built the brain: reading the PDFs, searching them with ChromaDB, and getting the AI to answer.',
    '(Roshni) I built the ears: speech-to-text, so you can ask SmartBot a question by talking.',
    '(Emman) I built the voice: text-to-speech, so SmartBot can read its answers out loud.',
    'Today we will show what SmartBot does, how it works inside, and then a live demo. Let us start!',
  ],
  'Meet SmartBot': [
    'SmartBot is a chatbot for PDFs: you upload a document and ask it questions.',
    'It uses a method called RAG: first FIND the right pages, then let the AI ANSWER from them.',
    'On the right you can see the five steps we will explain today.',
  ],
  'Why SmartBot?': [
    'Problem: finding one answer in a 100-page PDF takes a long time.',
    'You have to guess the right word to search, then scroll and read.',
    'With SmartBot you just ask in normal words, and you get an answer with the page number in seconds.',
  ],
  'The big idea': [
    'The easiest way to understand SmartBot: think of a very fast librarian.',
    'It reads your book, makes index cards, finds the cards that match your question, and explains them.',
    'Every slide after this is just one of these four steps in more detail.',
  ],
  'RAG diagram': [
    'This is the full picture of RAG, from left to right.',
    'Your question is turned into numbers by an embedding model, so the computer can compare meaning.',
    'Those numbers are used to search ChromaDB, our database of PDF pieces. We take the 5 closest pieces.',
    'The pieces plus the question become the prompt. The Groq AI reads it and writes the answer with page numbers.',
    'Key point: the AI only sees the pieces we found, so it answers from YOUR document.',
  ],
  'The team': [
    'SmartBot is built from six free tools. Think of them as a team.',
    'Flask is the waiter, PyMuPDF the reader, MiniLM the translator into numbers.',
    'ChromaDB is the filing cabinet, Groq is the writer, SQLite is the notebook that remembers chats.',
  ],
  'Upload & extract': [
    'Step 1: you upload a PDF in the browser.',
    'The server checks it is really a PDF and smaller than 25 MB.',
    'PyMuPDF reads the text of every page and remembers the page number, so we can cite it later.',
    'Note: scanned photos have no real text, so they cannot be read.',
  ],
  'Chunk & index': [
    'Step 2: a whole page is too big, so we cut the text into small pieces called chunks, about 800 characters each.',
    'Neighbouring chunks share 150 characters, so no sentence is lost at a cut.',
    'Each chunk is turned into 384 numbers (an embedding) and saved in ChromaDB.',
  ],
  'Chunks in ChromaDB': [
    'This shows what is really saved in the database.',
    'The colours show the chunks; the pink parts are the overlap they share.',
    'Every chunk becomes one row: an id, the text, its 384 numbers, the PDF name and the page.',
    'The page column is how SmartBot can say "see page 1".',
  ],
  'Embeddings explained': [
    'An embedding is a list of numbers that describes the meaning of a text.',
    'Texts with similar meaning get similar numbers, so they sit close together, like on a map.',
    'Sales, revenue and profit are close; cat and dog are far away from them.',
    'Distance tells us how related two texts are: small distance means similar.',
  ],
  'Meaning, not words': [
    'This is why SmartBot is smarter than Ctrl+F.',
    'If you ask about "money", Ctrl+F finds nothing when the PDF says "revenue".',
    'SmartBot compares meaning, so it still finds the right page. Weak matches are thrown away.',
  ],
  'Question & retrieve': [
    'Step 3: your question is turned into numbers with the same model.',
    'ChromaDB finds the 5 chunks closest to the question.',
    'Chunks that are too far away (distance above 0.85) are dropped, so the AI only sees relevant text.',
  ],
  'The code': [
    'This is our real code. It is short.',
    'Part 1, upsert: saves every chunk with its numbers and page.',
    'Part 2, query: turns the question into numbers and asks for the 5 closest chunks.',
  ],
  'Generate & cite': [
    'Step 4: we send the question and the found pieces to the Groq AI.',
    'We also give it rules: use only the PDFs, cite pages, and say so if the answer is not there.',
    'Temperature 0.2 keeps the answer close to the facts.',
    'The answer comes back with the pages it used.',
  ],
  'Chat memory': [
    'Step 5: every chat is saved in a small SQLite database.',
    'So a follow-up like "explain more" still works: we add the previous question to the search.',
    'Chats are saved only after a successful answer.',
  ],
  'Voice (STT & TTS)': [
    'You can also talk to SmartBot.',
    'Speech-to-text: faster-whisper listens to your voice and writes the question as text.',
    'SmartBot answers in the normal way.',
    'Text-to-speech: pyttsx3 reads the answer out loud.',
  ],
  'Speech-to-text': [
    '(Roshani) This is my part: speech-to-text, so you can ask SmartBot by talking.',
    'Step 1: you click the microphone. It turns red, and the browser records your voice.',
    'Step 2: when you click again, the recording is sent to our Flask server.',
    'Step 3: faster-whisper listens to it, skips the silent parts, and writes down the words.',
    'Step 4: the words appear in the question box, and you press Send as normal.',
    'It is free and runs on our own computer, so no internet is needed for this step.',
  ],
  'Text-to-speech': [
    '(Eman) This is my part: text-to-speech, so SmartBot can read its answer to you.',
    'Step 1: under every answer there is a Listen button. You click it.',
    'Step 2: first we remove symbols like stars and hashtags, so the voice does not read them out.',
    'Step 3: pyttsx3 speaks the text with the computer\'s own voice and saves it as a sound file.',
    'Step 4: the browser plays it. You can click Stop at any time.',
    'Demo tip: ask a question, then click Listen under the answer.',
  ],
  'Real example': [
    'Here is a real question we asked about our Business Intelligence chapter.',
    'SmartBot searched the PDF, found pages 1, 3, 5 and 7, and wrote the answer from them.',
    'Notice the page numbers under the answer: you can check them yourself.',
  ],
  'Honest answers': [
    'Can we trust it? SmartBot answers only from the documents.',
    'If the answer is not in the PDF, for example the weather, it says it could not find it instead of guessing.',
    'Still, for important answers, check the cited page.',
  ],
  'Boundaries & demo': [
    'Limits: it needs PDFs with real text, not scanned photos.',
    'Always check the cited page.',
    'Now a live demo: upload a PDF, ask a question, and look at the page it cites.',
    'Thank you! Any questions?',
  ],
};
