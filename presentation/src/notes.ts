/* Speaker notes: what to say on each slide, in simple words.
   Press N to show them on the slide, or P to open them in a separate window
   (put that window on your laptop, and the slides on the projector).
   The key is the slide's label (the name in the top bar). Edit freely. */

export const notes: Record<string, string[]> = {
  'Welcome': [
    'Good morning everyone, and welcome!',
    'We are Kamran, Roshni and Emman. Our project is SmartBot: a chatbot that answers questions about your PDFs.',
    '(Kamran) I built the brain: how SmartBot finds the answer. This is called RAG, and I will explain it.',
    '(Roshni) I built speech-to-text: you can ask by talking.',
    '(Emman) I built text-to-speech: SmartBot can read the answer out loud.',
  ],
  'The problem today': [
    'Let us start with a big question: today we have more information than ever. But can we find what we need?',
    'Think about it: class notes, company reports, rules, research papers. Almost all of it is a long PDF.',
    'One: there is too much to read. Two: nobody has time to read 100 pages for one answer.',
    'Three: normal search is too strict. Ctrl + F only finds the exact word you type.',
    'Four: AI chatbots can make things up, because they answer from memory, not from your document.',
    'So our question was: how can anyone get a correct answer from a long document, in seconds?',
  ],
  'Why SmartBot?': [
    'Here is what that looks like in practice.',
    'Finding one answer in a long PDF is slow: you search, scroll and read for a long time.',
    'With SmartBot you just ask in normal words. You get the answer in seconds, with the page number.',
  ],
  'What is RAG?': [
    'SmartBot works with a method called RAG.',
    'Think of an exam. A normal AI is a closed-book exam: it answers from memory, so it can guess.',
    'RAG is an open-book exam: it first looks in YOUR PDF, then answers.',
    'R is Retrieval: find. A is Augmented: add what we found to the question. G is Generation: write the answer.',
    'Watch the animation: first the AI alone guesses, then with the PDF it answers correctly.',
    'So in short: find first, then answer.',
  ],
  'RAG in 4 steps': [
    'Now let us watch RAG work, step by step. The animation follows the steps at the bottom.',
    'One: the PDF is cut into small pieces. Each piece remembers its page.',
    'Two: the pieces are saved in our database, ChromaDB.',
    'Three: you ask a question. SmartBot finds the pieces that match it, here two pieces.',
    'Four: the question and those pieces go to the AI, and it writes the answer with the page number.',
  ],
  'Steps 1–2: Pieces': [
    'Steps one and two happen when you upload a PDF.',
    'SmartBot reads every page and cuts the text into small pieces, like index cards.',
    'Every piece remembers its page number. That is how SmartBot can later say "see page 1".',
    'All the pieces are saved in our database, called ChromaDB.',
  ],
  'Step 3: Find': [
    'Step three: you ask a question, and SmartBot finds the right pieces.',
    'It searches by meaning, not by the exact word.',
    'Example: you ask about "money". Ctrl+F finds nothing, because the PDF says "revenue". SmartBot still finds it.',
    'It keeps the 5 best pieces and throws away the weak ones.',
  ],
  'Step 4: Answer': [
    'Step four: we give the AI your question plus those 5 pieces.',
    'The AI writes a short answer using only those pieces, and shows the pages.',
    'If the answer is not in the PDF, like the weather, it says so. It does not guess.',
  ],
  'Real example': [
    'Here are all four steps together, with a real question.',
    'We asked: what is business intelligence?',
    'SmartBot found pages 1, 3, 5 and 7, and wrote the answer from them.',
    'The page numbers are under the answer, so you can check them yourself.',
  ],
  'STT: the idea': [
    '(Roshni) My module in the SmartBot project is Speech-to-Text, or STT.',
    'This feature converts a user\'s voice into written text, so they do not have to type every message themselves.',
    'Look at the animation: on the left, typing is slow, one key at a time.',
    'On the right, with STT, you just say your question and it is written for you.',
    'So the main purpose is to make SmartBot easier to use: you can talk instead of typing.',
  ],
  'Speech-to-text': [
    '(Roshni) Here is how it works, step by step.',
    'One: you click the microphone button and speak. The button turns red while it records.',
    'Two: when you click again, the recording is sent to our Flask server.',
    'Three: faster-whisper, a free speech model that runs on our own computer, listens and writes down the words.',
    'Four: the text appears in the message box. You can check it, then press Send to ask the chatbot.',
  ],
  'STT: what I used': [
    '(Roshni) My module has three parts that work together.',
    'First, I added a microphone button to the chat page using HTML.',
    'Second, Flask is used in the Python backend to handle the website\'s request. The recording arrives at the address /api/stt/.',
    'Third, I created a Python file called stt.py. It loads the faster-whisper model once, turns the recording into text, and sends the text back.',
    'If nothing was said, it gives a clear message instead of an empty answer.',
    'So with my module, users can communicate through their voice instead of typing every message.',
  ],
  'TTS: the idea': [
    '(Emman) My part is Text-to-Speech, or TTS.',
    'Text-to-Speech is a technology that converts written text into spoken audio.',
    'It allows computers to read text aloud using an artificial voice.',
    'In the animation: on the left is written text. Then the letters flow into the speaker, and it reads them aloud.',
  ],
  'TTS: how it works': [
    '(Emman) How does it work? TTS works through several steps.',
    'One, text input: the user enters or uploads written text.',
    'Two, text processing: the system analyses the text, including words, punctuation and sentence structure.',
    'Three, text analysis: the system identifies pronunciation, grammar and pauses.',
    'Four, speech generation: an AI or speech synthesis model converts the processed text into an artificial voice.',
    'Five, audio output: the generated speech is played through speakers, or provided as an audio file.',
  ],
  'TTS in SmartBot': [
    '(Emman) Now, how we use TTS in SmartBot.',
    'Under every answer there is a Listen button.',
    'When you click it, the answer goes to our Flask server, to my file tts.py.',
    'First, clean_text removes symbols like stars and hashtags, so the voice does not read them out.',
    'Then pyttsx3 speaks the text into a .wav sound file, using the voices already on the computer. It works offline.',
    'The browser plays the sound, and you hear the answer. You can click Stop at any time.',
  ],
  'TTS: features': [
    '(Emman) These are the main features of TTS.',
    'Text conversion: it converts written text into spoken words. SmartBot does this.',
    'Multiple languages: TTS can support English, Urdu and others, depending on the system. SmartBot can speak a language if that voice is installed on the computer.',
    'Voice selection lets users choose different voices. Audio download lets users save the speech as an audio file. We have not added these yet; they are ideas for the future.',
    'Natural speech: newer systems use AI to make voices sound more natural. SmartBot uses the computer\'s built-in voice.',
    'Speed control lets users adjust the speaking speed. In SmartBot the speed is set to 175 words a minute in the code.',
  ],
  'Thank you': [
    'To sum up: SmartBot uses RAG. It finds the right pieces of your PDF, answers only from them, and shows the page.',
    'And you can talk to it and listen to it.',
    'Now a quick live demo. Then we are happy to answer your questions. Thank you!',
  ],
};
