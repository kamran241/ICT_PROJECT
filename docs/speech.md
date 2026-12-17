# SmartBot: our presentation speech

This speech follows the 20 slides in SmartBot.pptx. Words in *italics* are things to do, not to say. Learn the idea of each slide, then say it in your own way.

| Speaker | Slides | Speaking time |
|---|---|---|
| Kamran | 1 to 9, and the last line of 20 | about 5.5 minutes |
| Roshni | 1, 10 to 12, and 20 | about 2.5 minutes |
| Emman | 1, and 13 to 16 | about 2 minutes |
| Waiz | 1, and 17 to 19 | about 2 minutes |
| Everyone | Live demo | about 2 minutes |
| **Total** | | **about 14 minutes, plus questions** |

The times are for a calm speed of about 125 words a minute. Time yourselves once to check.

## Opening

### Slide 1: SmartBot

*All four stand together. Kamran steps forward, looks at the class and waits three seconds.*

**Kamran:** One hundred pages. *Pause.* Twenty-four hours in a day. *Pause.* And you need just one answer.

Do you read all one hundred pages? Or do you ask an AI, and hope it is not guessing?

We chose a third way. *Pause.* We made the AI open the document first.

It searches your PDF. It picks out the pieces that matter. Only then does it answer, and it shows you the page.

This is called RAG: Retrieval Augmented Generation. Retrieval: find the right pieces. Augmented: give those pieces to the AI. Generation: the AI writes the answer. In four words: find first, then answer.

Good morning, respected teacher and dear friends. This is SmartBot, and RAG is its brain. I am Kamran, and I built that brain.

**Roshni:** I am Roshni. I gave it ears, so it can hear your question.

**Emman:** I am Emman. I gave it a voice, so it can speak the answer.

**Waiz:** And I am Waiz. I built Study Rescue, which turns your material into a study plan.

*Roshni, Emman and Waiz step back. Kamran stays in front.*

### Slide 2: More information than ever. Can we find it?

**Kamran:** We have more information today than ever before. But can we find what we need? We see four problems. First, there is too much to read. Second, there is too little time. Third, normal search is too strict, because Ctrl F only finds the exact word you type. And fourth, AI chatbots can make things up, because they answer from memory and not from your document. So we asked ourselves one question. *Pause.* How can anyone get a correct answer from a long document in seconds?

### Slide 3: Long PDFs, short on time

**Kamran:** Here is the difference. On the left, without SmartBot, you open the file, guess a word, search, scroll and read. That can easily take twenty minutes. On the right, with SmartBot, you just ask in normal words. The answer comes in a few seconds, and it also tells you the page, so you can check it yourself. So how does it do that?

## Kamran: how SmartBot finds the answer

### Slide 4: RAG means: find first, then answer

**Kamran:** It does it with RAG, the method I named at the start. Think of it like this. A normal AI takes a closed-book test. It answers from memory, and if it does not remember, it may guess. RAG takes an open-book test. It opens your PDF, finds the right part, and then answers. Find first, then answer.

### Slide 5: How RAG works in 4 steps

*Let the video play. Point to each step on the left as you say it.*

**Kamran:** RAG has four steps. One, cut: the PDF is cut into small pieces. Two, save: the pieces are saved in our database, which is called ChromaDB. Three, find: when you ask a question, SmartBot finds the pieces that match it. Four, answer: the AI reads those pieces and writes the answer. Now let me show you each step.

### Slide 6: Cut the PDF into small pieces

**Kamran:** First, we prepare the PDF. SmartBot reads every page and cuts the text into small pieces, like index cards. Every piece remembers its page number. Then each piece is turned into 384 numbers. These numbers describe the meaning of the text. We save the text, the numbers and the page together in ChromaDB. This happens once, when you upload the file.

### Slide 7: It searches by meaning, not spelling

**Kamran:** Now you ask a question, and this is my favourite part. Suppose you ask, "How much money did the company make?" Ctrl F finds zero results, because the PDF never uses the word "money". But SmartBot finds "revenue" and "profit", because the meaning is close. The long bars are the best matches. SmartBot keeps the five closest pieces and throws away the weak ones.

### Slide 8: The AI answers only from those pieces

**Kamran:** In the last step, we send your question and those pieces to the AI, using a service called Groq. We give the AI a clear rule: answer only from these pieces, and show the page. And if the answer is not there? Look at the right side. We asked, "Will it rain tomorrow?" and SmartBot said it could not find that in the PDF. For us, an honest "I don't know" is better than a confident wrong answer.

### Slide 9: One question, start to finish

**Kamran:** Here is everything together, with a real question. We uploaded a chapter about business intelligence and asked, "What is business intelligence?" SmartBot found pages 1, 3, 5 and 7, and wrote the answer from them. The page numbers are under the answer, so you never have to trust it blindly. So now SmartBot can think. But do we always have to type? Roshni will answer that.

*Kamran steps back. Roshni comes to the front.*

## Roshni: talking to SmartBot

### Slide 10: Talk to SmartBot instead of typing

**Roshni:** Thank you, Kamran. My part is Speech-to-Text, or STT. It turns your voice into written text. Look at the video. On the left, we type one key at a time, and it is slow. On the right, we simply say the question, and it is written for us. This helps when you are in a hurry, or when typing is difficult for you.

### Slide 11: Speak your question, it types it for you

*Point to each step on the left.*

**Roshni:** It works in four steps. First, you click the microphone and speak. The button turns red, so you know it is recording. Second, you click again, and the recording goes to our server. Third, a speech model called faster-whisper listens and writes down the words. It runs on our own computer. Fourth, your words appear in the message box. You can read them, correct them, and then press Send. After that, we do not keep the recording. It is deleted.

### Slide 12: Three parts work together

**Roshni:** Three parts work together here. The first is the microphone button on the chat page. The second is Flask, our Python server, which receives the recording. The third is my file, stt.py, which turns the sound into text and sends it back. And if you stay silent, it does not send an empty question. It shows you a clear message. So now you can speak to SmartBot. But can SmartBot speak to you? Over to Emman.

*Roshni steps back. Emman comes to the front.*

## Emman: SmartBot talks back

### Slide 13: Text in, voice out

**Emman:** Thank you, Roshni. Yes, it can. My part is Text-to-Speech, or TTS. It is the opposite of Roshni's part. Written text goes in, and a voice comes out. You have already heard this technology in maps, in phones, and in screen readers for people who cannot see well.

### Slide 14: TTS works in five steps

*Let the video play. Point to each step on the left.*

**Emman:** In general, TTS works in five steps. First, we give it some text. Second, the system looks at the words, the punctuation and the sentences. Third, it works out how to say them, and where to pause. Fourth, it creates the voice. And fifth, we hear it from the speakers, or save it as an audio file.

### Slide 15: Click Listen, hear the answer

**Emman:** In SmartBot, this is just one click. Under every answer there is a Listen button. When you click it, my code first cleans the text. It removes symbols like stars and arrows. Otherwise the voice would say "star star" in the middle of your answer! Then a library called pyttsx3 speaks the text. It uses the voices already on the computer, so this part works without the internet.

### Slide 16: Main features of TTS

**Emman:** Here are the main features of TTS, and we want to be honest about what we have today. Green means SmartBot has it. Orange means it has it partly. For example, it can speak another language only if that voice is installed on the computer. Grey means not yet. Choosing a voice, downloading the audio and more natural voices are our ideas for the future. Now SmartBot can answer, listen and speak. But can it help you prepare for an exam? Waiz will show you.

*Emman steps back. Waiz comes to the front.*

## Waiz: Study Rescue

### Slide 17: Behind on studies? Get a rescue plan

*Wait until the video shows the score bars, then talk about Databases.*

**Waiz:** Thank you, Emman. Let me ask you something. Who here has ever started studying too late? *Smile, and raise your own hand.* Study Rescue is for that moment. You enter your exam date, your free hours and your topics. Every topic gets a score from its importance and its difficulty, and a close deadline adds extra points. In this example, Databases is important and difficult, so it goes to the top. Then your hours are shared out, and the most urgent topic gets the most time. If you fall behind, you click Recalculate and get a new plan.

### Slide 18: Upload your notes, learn three ways

**Waiz:** A plan is good, but you also have to learn. So you can upload your notes, as a PDF, a photo or a text file, and the Study AI helps you in three ways. It can teach you, by explaining the notes in simple words. It can search online for more examples. Or it can give you a quiz of five questions, then mark your answers and explain your mistakes.

### Slide 19: One button, one folder

**Waiz:** Study Rescue opens from one button on the chat page. All my code is in its own folder. There is one file for the web addresses, one for the plan, one for the AI tutor and one for the database. The main app switches it on with a single line of code. We also wrote 21 automatic tests for it. Because it is separate, it can grow without breaking the rest of SmartBot. Roshni will now bring everything together.

*All four stand together again.*

## Closing

### Slide 20: Thank you! Any questions?

**Roshni:** So let us go back to those one hundred pages. You still need just one answer. But now you can ask a question, with your voice or your keyboard. You get an answer from your own document, with the page number. You can listen to it, and you can make a plan for the days you have left. Remember our one line: *pause* find first, then answer. Now let us show you SmartBot working.

*Do the live demo below. Then go back to slide 20.*

**Kamran:** Thank you for listening. We are happy to answer your questions.

## The live demo (about 2 minutes)

Kamran uses the laptop. Each person talks about their own part.

1. **Kamran** uploads a short PDF. "I am uploading our chapter. SmartBot is cutting it into pieces and saving them."
2. **Roshni** clicks the mic, asks "What is business intelligence?", clicks again and presses Send. "My voice is now text."
3. **Kamran** points to the answer. "Here is the answer, and here are the pages it came from."
4. **Emman** clicks Listen. "And now SmartBot reads it to us." Let it speak for about five seconds, then click Stop.
5. **Kamran** types "Will it rain tomorrow?" "It should tell us this is not in the PDF, instead of guessing."
6. **Waiz** opens Study Rescue and shows a plan that was prepared before class.

**If something goes wrong,** stay calm and say: "The live demo depends on the internet, so let me show you the same example on our slide." Then go to slide 9.

## Who answers which question

| Question about | Who answers |
|---|---|
| RAG, ChromaDB, the AI, saved chats | Kamran |
| The microphone and voice to text | Roshni |
| The Listen button and voices | Emman |
| The study plan, the quiz, notes | Waiz |

If nobody knows the answer, say this:

> That is a good question. We have not tested that yet, but we would like to look into it.
