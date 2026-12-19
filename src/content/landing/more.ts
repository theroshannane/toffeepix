import type { LandingPage } from "@/lib/landing";

/** Search pages for sound, 3D, named models and pricing guides. Every claim here is something the app really does. */
export const MORE_PAGES: LandingPage[] = [
  {
    slug: "ai-voice-generator",
    category: "audio",
    title: "AI Voice Generator: Text to Speech Online",
    description: "Turn any script into a voice-over online with ToffeePix: 30 stock voices, two-person dialogue and the price shown before you start. Free credits to try it.",
    h1: "AI voice generator: text to speech in a voice you choose",
    answer: "An AI voice generator turns written text into spoken audio. On ToffeePix you paste a script of up to 3,000 letters, pick one of 30 stock voices, or two for a conversation, add a note on tone, and get an MP3 you can also download as WAV. A 1,000-letter read costs {credits:voice-lite:1000} credits on Standard, and new accounts start with {free} free credits.",
    cta: { href: "/sound", label: "Open the voice studio" },
    models: ["voice-lite", "voice-best"],
    steps: [
      { title: "Write or paste the script", text: "Open Sound, choose Voice and type what should be said. One piece takes up to 3,000 letters, and a counter shows how many you have used." },
      { title: "Pick a voice", text: "Choose from 30 stock voices, each with a short description such as warm, firm or gravelly. For a conversation, choose Two people talking and pick a second voice." },
      { title: "Say how it should sound", text: "Add an optional direction, like slow and reassuring. It is sent to the model separately, so it guides the delivery without being read aloud." },
      { title: "Check the price and make it", text: "Choose Standard or Best. The credits show before you press Make the voice, and if the job fails every credit comes back." },
    ],
    sections: [
      {
        heading: "How this AI voice generator works",
        paragraphs: [
          "ToffeePix runs two Google text to speech models: Gemini 3.8 Flash Lite voice and Gemini 3.8 Flash voice. Standard uses the first, which is clear and natural. Best uses the second, which takes direction on tone and pace best. Both offer the same 30 voices, so you can draft on Standard and switch to Best for the final take without changing who speaks.",
          "You do not pick the model by name here. You choose the quality, ToffeePix sends the job to the matching model, and each finished sound records which model made it and what it cost.",
        ],
      },
      {
        heading: "Text to speech AI for two speakers",
        paragraphs: [
          "Choose Two people talking and start each line with a name, like Asha: Hello. Use exactly two names. ToffeePix reads the script, gives each name its own voice and sends the turns to the model as one conversation, so the replies sound like they belong together.",
          "This suits explainers in the style of a podcast, short dialogue for adverts, or a question and answer clip. If a line is missing a name, the studio tells you before anything is made, and fixing it costs nothing.",
        ],
      },
      {
        heading: "What a voice-over costs",
        paragraphs: [
          "Voices are priced by length, counted in letters. On Standard, 1,000 letters cost {credits:voice-lite:1000} credits and a full 3,000-letter script costs {credits:voice-lite:3000}. On Best, the same 1,000 letters cost {credits:voice-best:1000} credits. The studio works out the exact figure as you type and shows it above the button.",
          "Every new account gets {free} free credits once, with no card, which is enough for several short reads. After that, plans start at ₹{plan:creator:inr} (${plan:creator:usd}) for {plan:creator:credits} credits over 30 days, and they do not renew by themselves.",
        ],
      },
      {
        heading: "Using the voice once it is made",
        paragraphs: [
          "Each voice is saved to your library as an MP3, and you can download it as a WAV for editing programs. From any video you have made, choose Add sound to lay the voice over it. Joining a sound to a video costs no credits, and the original video stays as it was.",
          "The rights note on each voice says it is a stock AI voice, not a copy of a real person, and fine for adverts and paid work. Our terms say what you make is yours as far as the law allows. Do not use ToffeePix to imitate a real person's voice without their clear permission.",
        ],
      },
    ],
    faqs: [
      { q: "Is this AI voice generator free?", a: "Every new account gets {free} free credits once, with no card needed, and a 1,000-letter read on Standard costs {credits:voice-lite:1000} credits. That covers a few short voice-overs. For more, you buy a plan or a credit pack." },
      { q: "Can I use text to speech AI online without installing anything?", a: "Yes. ToffeePix runs in the browser. You can open the Sound studio and see prices without an account, and you are asked to sign up only when you press make." },
      { q: "Are there Indian voices or Hindi text to speech?", a: "ToffeePix does not label its voices by accent, country or language, so we cannot promise how a given language will sound. Before a long Hindi or regional script, make a short test line and listen to it. A short line uses few letters, so it costs little, and a failed job costs nothing." },
      { q: "What is the difference between Standard and Best?", a: "Standard uses Gemini 3.8 Flash Lite voice, which is clear and natural. Best uses Gemini 3.8 Flash voice, which takes direction on tone and pace best. Best costs {credits:voice-best:1000} credits per 1,000 letters, against {credits:voice-lite:1000} on Standard." },
      { q: "How long can one voice-over be?", a: "One piece takes up to 3,000 letters, and that full length costs {credits:voice-lite:3000} credits on Standard. For a longer script, split it into parts and make each one separately." },
      { q: "Can I use the voice in adverts and paid work?", a: "Yes. Each voice is a stock AI voice rather than a copy of a real person, and the rights note on every file says it is fine for adverts and paid work. You are still responsible for checking what the script says before you publish it." },
    ],
    related: ["ai-music-generator", "ai-sound-effect-generator", "ai-lip-sync", "ai-video-generator", "ai-models"],
  },
  {
    slug: "ai-music-generator",
    category: "audio",
    title: "AI Music Generator: Make Music From Text",
    description: "Describe a mood and get an instrumental track or a full song with vocals. ToffeePix shows the price before you start, and new accounts get free credits.",
    h1: "AI music generator: music from a few words",
    answer: "An AI music generator writes new music from a text description. On ToffeePix you describe the mood, tap a few style and instrument tags, and choose Standard for an instrumental of 15 seconds to 2 minutes, or Best for a full song that can include singing. A 2-minute instrumental costs {credits:music-ace:120} credits, and new accounts start with {free} free credits.",
    cta: { href: "/sound", label: "Open the music studio" },
    models: ["music-ace", "music-stable", "music-lyria"],
    steps: [
      { title: "Describe the music", text: "Open Sound and choose Music. Write a line about the feel you want, like a slow piano tune that builds into something hopeful. You have up to 1,500 letters." },
      { title: "Tap style, mood and instruments", text: "Add tags such as Lo-fi, Cinematic or Indian classical, a mood like Calm or Dramatic, and instruments from piano to tabla. They are added to your description." },
      { title: "Choose instrumental or song", text: "Standard makes an instrumental and lets you pick 15 seconds, 30 seconds, 1 minute or 2 minutes. Best makes a full song that can have singing, and the model picks the length." },
      { title: "Check the price and make it", text: "The credits show before you press Make the music. If the job fails, every credit comes back." },
    ],
    sections: [
      {
        heading: "How the AI music generator picks a model",
        paragraphs: [
          "Standard music comes from instrumental models. ToffeePix prefers ACE-Step, an open source model, and turns to Stable Audio 3 from Stability AI if ACE-Step has been failing often. Both make music without vocals, at the length you choose.",
          "Best uses Lyria 3.5 from Google. It writes a full song and can sing, which makes it the one to choose for music with vocals. It decides the length itself, so you cannot set it in advance.",
          "Every finished track shows which model made it and what it cost, so you always know what you paid for.",
        ],
      },
      {
        heading: "AI music with vocals",
        paragraphs: [
          "If you want music with vocals, Lyria 3.5 is the model on ToffeePix that sings. Describe the song in plain words: the genre, the mood and what the song is about.",
          "Instrumental tracks on Standard have no singing, which makes them a safe bed under a voice-over or a product video. When you need spoken words over the top, make the voice separately in the same studio.",
        ],
      },
      {
        heading: "What AI music costs",
        paragraphs: [
          "With ACE-Step, a 2-minute instrumental costs {credits:music-ace:120} credits. If Stable Audio 3 steps in, the price is {credits:music-stable:30} credits whatever length you pick. A full song on Best costs {credits:music-lyria:0} credits.",
          "The {free} free credits every new account gets once, with no card, cover several instrumentals, or a full song with some left over. After that, a {pack:pack-200:credits}-credit pack costs ₹{pack:pack-200:inr} (${pack:pack-200:usd}) and lasts a year.",
        ],
      },
      {
        heading: "Music you can use in your work",
        paragraphs: [
          "The rights note on each track says it was made by a model cleared for commercial use and is fine for adverts and paid work. Our terms add that what you make is yours as far as the law allows. In some countries AI work has little or no copyright, so someone else may get a similar result.",
          "Tracks are saved as MP3 and can be downloaded as WAV. To put music under a clip, open the video and choose Add sound. Music goes in as a bed under the picture, and joining it costs no credits.",
        ],
      },
    ],
    faqs: [
      { q: "Is there a free AI music generator?", a: "ToffeePix gives every new account {free} free credits once, with no card. A 2-minute instrumental on Standard costs {credits:music-ace:120} credits and a full song on Best costs {credits:music-lyria:0}, so you can try both before paying." },
      { q: "Can the AI music generator make songs with vocals?", a: "Yes, on Best. Lyria 3.5 from Google writes full songs and can sing. The Standard models make instrumentals only." },
      { q: "How long can an AI music track be?", a: "On Standard you pick 15 seconds, 30 seconds, 1 minute or 2 minutes. On Best, Lyria 3.5 chooses the length of the song itself." },
      { q: "Can I make Indian music with it?", a: "The style tags include Indian classical, and the instrument tags include tabla and flute. Tap them and they are added to the words sent to the model. Results vary, so make a short track first." },
      { q: "Can I use AI music in YouTube videos and adverts?", a: "The rights note on every track says it was made by a model cleared for commercial use and is fine for adverts and paid work. Our terms say what you make is yours as far as the law allows. Check the rules of the platform you publish on as well." },
      { q: "What happens if a track fails?", a: "Credits are set aside when the job starts and charged only when the track arrives. If the model fails, every credit comes back by itself." },
    ],
    related: ["ai-voice-generator", "ai-sound-effect-generator", "ai-video-editor", "ai-short-film-generator", "ai-models"],
  },
  {
    slug: "ai-sound-effect-generator",
    category: "audio",
    title: "AI Sound Effect Generator From Text",
    description: "Describe any sound in words and get an effect or a loop from 3 to 30 seconds. ToffeePix shows the price before you start, with free credits to try it.",
    h1: "AI sound effect generator: sounds from a sentence",
    answer: "An AI sound effect generator makes a sound from a written description. On ToffeePix you describe it, like small waves on a pebble beach, pick a length of 3, 5, 10, 20 or 30 seconds, and tick Make it loop if it should repeat. The model is ElevenLabs Sound Effects, a 5-second effect costs {credits:sound-eleven:5} credits, and new accounts get {free} free credits.",
    cta: { href: "/sound", label: "Open the sound studio" },
    models: ["sound-eleven"],
    steps: [
      { title: "Describe the sound", text: "Open Sound and choose Effect. Write what you want to hear in up to 450 letters: the source, the place and anything in the background." },
      { title: "Pick a length", text: "Choose 3, 5, 10, 20 or 30 seconds. The price moves with the length and shows before you start." },
      { title: "Loop it if you need to", text: "Tick Make it loop for rain, traffic, room tone or anything that should run under a scene without a jump." },
      { title: "Make it and use it", text: "Press Make the sound. It lands in your sound library as an MP3, ready to play, download or add to a video." },
    ],
    sections: [
      {
        heading: "How the AI sound effect generator works",
        paragraphs: [
          "ToffeePix sends your description to ElevenLabs Sound Effects, the effects model on the platform. It makes a single sound or, with the loop box ticked, a sound meant to repeat. The length you choose is passed to the model, so a 20-second ambience is made as one piece rather than stitched together.",
          "Good descriptions name the thing, the action and the space. A heavy wooden door closing in a stone hall tells the model more than the words door sound.",
        ],
      },
      {
        heading: "Sound effects from text for video and games",
        paragraphs: [
          "Effects are handy for short videos, adverts, podcasts, presentations and early versions of games or apps. Each one is saved as an MP3 and can be downloaded as a WAV for an editing program.",
          "To put an effect under a clip you made on ToffeePix, open the video and choose Add sound. Joining a sound to a video costs no credits, and the original video stays as it was.",
        ],
      },
      {
        heading: "What a sound effect costs",
        paragraphs: [
          "Effects are priced by the second. A 5-second effect costs {credits:sound-eleven:5} credits, a 10-second one {credits:sound-eleven:10} and a 20-second one {credits:sound-eleven:20}. The exact figure is on screen before you press make.",
          "The {free} free credits every new account gets once are enough for a good handful of effects, with no card needed. If a job fails, every credit comes back.",
        ],
      },
      {
        heading: "Sound effects you can use commercially",
        paragraphs: [
          "The rights note on each effect says it was made by a model cleared for commercial use and is fine for adverts and paid work. Our terms say what you make is yours as far as the law allows.",
          "The same care applies to what you upload: only upload sounds you have the right to use, and do not try to copy a recognisable sound from someone else's film, game or brand.",
        ],
      },
      {
        heading: "Tips for better sound effects",
        paragraphs: [
          "Start short. A 3-second test of a door, a click or a footstep costs {credits:sound-eleven:3} credits, so you can try a few wordings before you make a longer version.",
          "Change one thing at a time between tries, such as the material, the distance or the room. Describe the space as well as the source: a footstep in an empty car park sounds different from one on a thick carpet. An effect that worked still uses its credits even if you make another, which is why short tests keep the cost down.",
        ],
      },
    ],
    faqs: [
      { q: "Is the AI sound effect generator free?", a: "New accounts get {free} free credits once, with no card, and a 5-second effect costs {credits:sound-eleven:5} credits. That is enough to try several sounds before you decide on a plan or a credit pack." },
      { q: "How long can a sound effect be?", a: "In the studio you choose 3, 5, 10, 20 or 30 seconds. For a longer ambience, tick Make it loop and repeat it in your editing program." },
      { q: "Can it make a sound that loops?", a: "Yes. Tick Make it loop and the model is asked for a sound that repeats without a jump at the join. It is meant for rain, wind, crowds and room tone." },
      { q: "What file format do I get?", a: "Each effect is saved as an MP3. From the sound's details you can also download it as a WAV file." },
      { q: "Which model makes the sound effects?", a: "ElevenLabs Sound Effects. ToffeePix runs it through a provider, shows its price before you start, and returns every credit if the job fails." },
      { q: "Can I use the sounds in a YouTube video or an advert?", a: "The rights note says each effect was made by a model cleared for commercial use and is fine for adverts and paid work. Check the rules of the platform you publish on too." },
      { q: "Can I add a sound effect to a video I made?", a: "Yes. Open the video in your library, choose Add sound and pick the effect from your sounds, or upload an MP3 or WAV you have the right to use. Joining them costs no credits, and the first video stays as it was." },
    ],
    related: ["ai-voice-generator", "ai-music-generator", "ai-video-editor", "ai-video-generator"],
  },
  {
    slug: "image-to-3d",
    category: "3d",
    title: "Image to 3D: AI 3D Model Generator, GLB Export",
    description: "Turn one photo into a 3D model you can turn around, download as a GLB file and place in a scene. ToffeePix shows the price first and returns failed credits.",
    h1: "Image to 3D: turn a picture into a 3D model",
    answer: "Image to 3D AI takes a picture and builds a 3D model from it. On ToffeePix you upload a photo of one object on a plain background, or up to 4 photos of it from different sides on Draft, or describe it in words, choose Draft, Standard or Best, and get a GLB file you can turn around and download. A Draft object costs {credits:object-fast:0} credits, and new accounts start with {free} free credits.",
    cta: { href: "/objects", label: "Open the 3D studio" },
    models: ["object-fast", "object-tripo", "object-hunyuan"],
    steps: [
      { title: "Add a picture", text: "Open 3D objects and upload a JPEG, PNG or WebP, or pick one from your library. One object on a plain background works best. On Draft you can add up to 4 pictures of the same object from different sides." },
      { title: "Add words if you like", text: "With a picture, words are optional. With no picture, describe the object, like a carved wooden chair with a woven seat." },
      { title: "Pick the quality", text: "Draft is quick and simple, Standard gives good shape and surface, and Best gives the most detail. The price shows before you make it." },
      { title: "Turn it, download it, use it", text: "When it arrives, drag to turn it, show its lines and download the GLB. You can also put it in a World to set a scene." },
    ],
    sections: [
      {
        heading: "How image to 3D works on ToffeePix",
        paragraphs: [
          "Three models sit behind the Quality switch. Draft uses Rodin 2.5 Fast for quick, simple shapes. Standard uses Tripo H3.1, which gives good shape and surface. Best uses Hunyuan 3D Pro from Tencent, which gives the most detail. Each one works from a picture or from words.",
          "Standard and Best read one picture, so give them a clear one: the whole object in view, on a plain background, with nothing else in the frame. Draft can read up to 4 pictures of the same object from different sides, which helps it get the back and sides right; when you add a second picture, the studio switches to Draft for you. Words are then optional.",
          "A new object takes a minute or two, and you can keep working in the meantime. It appears in your library when it is ready.",
        ],
      },
      {
        heading: "AI 3D model generator from text",
        paragraphs: [
          "If you have no photo, write what the object is. The 3D model generator reads up to 1,000 letters, so you can name the material, the shape and small details. Describe one object at a time.",
          "You can also start from a picture you made here. Open any image in your library and choose Turn into a 3D object, and the 3D studio opens with that picture ready.",
        ],
      },
      {
        heading: "GLB export and what you can do with it",
        paragraphs: [
          "Every object is saved as a single GLB file, which you can download from its details. The viewer also shows how many triangles it has, so you know how heavy it is before you use it elsewhere.",
          "Inside ToffeePix, choose Put it in a world to stand the object in a scene. The viewer lets you turn it left and right, brighten it, and show its lines to check the shape.",
        ],
      },
      {
        heading: "What image to 3D costs",
        paragraphs: [
          "Draft costs {credits:object-fast:0} credits, Standard {credits:object-tripo:0} and Best {credits:object-hunyuan:0}. You see the number before you press Make it, and if the job fails every credit comes back.",
          "New accounts get {free} free credits once, with no card. That covers a Draft object. Standard and Best each cost more than the free credits, so for those you need a plan or a credit pack, starting at ₹{pack:pack-200:inr} (${pack:pack-200:usd}) for {pack:pack-200:credits} credits.",
        ],
      },
    ],
    faqs: [
      { q: "Can I turn an image into 3D for free?", a: "New accounts get {free} free credits once, and a Draft object costs {credits:object-fast:0} credits, so your first image to 3D model is covered. Standard and Best cost more than the free credits, so they need a plan or a credit pack." },
      { q: "What file format does the AI 3D model generator export?", a: "GLB. Each object is saved as one GLB file that you can download from its details in your library." },
      { q: "What kind of picture works best?", a: "One object on a plain background, with the whole thing in view. Standard and Best take one picture per object; Draft takes up to 4 pictures of the same object from different sides." },
      { q: "Can I make a 3D model from text instead of an image?", a: "Yes. Leave the picture out and describe the object in up to 1,000 letters. All three quality levels can work from words alone." },
      { q: "How long does image to 3D take?", a: "Usually a minute or two. The object appears in your library when it is ready, and you can carry on with other work meanwhile." },
      { q: "Which models does ToffeePix use for 3D?", a: "Rodin 2.5 Fast on Draft, Tripo H3.1 on Standard and Hunyuan 3D Pro from Tencent on Best. Each is run through a provider, and the price shows before you start." },
      { q: "Can I open the 3D model in other software?", a: "Each object downloads as a GLB file, a common format for 3D models. Check that the program or engine you use can open GLB files, and look at the triangle count in the viewer to judge how heavy the model is." },
    ],
    related: ["ai-image-generator", "ai-background-remover", "ai-product-photography", "ai-video-generator", "ai-models"],
  },
  {
    slug: "kling-ai",
    category: "models",
    title: "Kling AI Video Generator and Motion Control",
    description: "Make cinematic Kling v3 Pro clips with sound, or copy a movement with Kling motion control. See the credit price before you start; failed work is refunded.",
    h1: "Kling AI on ToffeePix: video with sound and motion control",
    answer: "Kling AI is a family of video models made by Kuaishou. ToffeePix runs two of them through a provider: Kling v3 Pro for cinematic 5 or 10-second clips with sound, and Kling v3 motion control for copying a movement onto your picture. A 5-second Kling v3 Pro clip costs {credits:kling-v3-pro:5} credits. ToffeePix is not made by Kuaishou.",
    cta: { href: "/create?kind=video", label: "Make a Kling video" },
    models: ["kling-v3-pro", "motion-best"],
    steps: [
      { title: "Open the video studio", text: "Go to Create, choose Video and pick Kling v3 Pro from the model list. Setting the quality to Best usually picks it for you." },
      { title: "Write the shot, or start from a picture", text: "Describe the scene and the camera move. To animate a picture, add it as a reference and the video starts from it." },
      { title: "Set shape and length", text: "Choose wide, story or square, and 5 or 10 seconds. The credits show on the button before you start." },
      { title: "Make it", text: "The clip arrives with its own sound. If the model fails, every credit comes back." },
    ],
    sections: [
      {
        heading: "Kling AI video generator: what you get here",
        paragraphs: [
          "Kling v3 Pro is the top video model on ToffeePix. It makes clips of 5 or 10 seconds in wide, story or square shapes, with sound made alongside the picture. You can start from words alone or from a picture of your own, and the Improve wording button rewrites your prompt for the model without costing any credits.",
          "ToffeePix does not train or change Kling. It sends your prompt to the model through a provider, saves the result in your library and records the model and the cost against it, so you can see what each clip used.",
        ],
      },
      {
        heading: "Kling AI pricing on ToffeePix",
        paragraphs: [
          "A 5-second clip costs {credits:kling-v3-pro:5} credits and a 10-second clip costs {credits:kling-v3-pro:10}. Each second costs a tenth of the 10-second price. You can make one or two clips at a time, and the button shows the total before anything starts.",
          "One clip costs more than the {free} free credits a new account gets, so for Kling you will need a plan or a pack. Plans run from ₹{plan:creator:inr} (${plan:creator:usd}) for {plan:creator:credits} credits to ₹{plan:business:inr} (${plan:business:usd}) for {plan:business:credits}, each lasting 30 days and never renewing by itself. We do not set or quote Kuaishou's own prices.",
        ],
      },
      {
        heading: "Kling motion control",
        paragraphs: [
          "Kling motion control copies the movement of a person in a video onto the person in your picture. On ToffeePix it lives in Copy a movement: add a picture of one person with the whole body in view, choose a video of the movement up to 30 seconds long, and pick Closer match, which uses Kling v3 motion control. Quick uses a different, cheaper model.",
          "The price follows the length of the movement clip: 10 seconds costs {credits:motion-best:10} credits. Before you start, you confirm you have the right to use both the person in the picture and the video. You can add a line of direction, like she smiles at the end.",
        ],
      },
      {
        heading: "When to choose a different model",
        paragraphs: [
          "Kling v3 Pro costs the most per second of the video models in Create. For trying ideas, Draft quality uses H3 Max Turbo at 480p, where 5 seconds cost {credits:h3-turbo-480:5} credits. Standard usually picks LTX-2.3, an open source model that makes 1080p video with sound.",
          "A sensible way to work is to test a shot on Draft, then remake the one you like on Kling. Each finished clip shows the credits it actually used, so you can keep track as you go.",
        ],
      },
    ],
    faqs: [
      { q: "Is Kling AI made by ToffeePix?", a: "No. Kling is made by Kuaishou. ToffeePix is a separate studio that runs Kling v3 Pro and Kling v3 motion control through a provider, alongside other models." },
      { q: "How much does Kling AI cost on ToffeePix?", a: "A 5-second Kling v3 Pro clip costs {credits:kling-v3-pro:5} credits and a 10-second clip costs {credits:kling-v3-pro:10}. Credits come from a plan or a pack, and the price always shows before you start." },
      { q: "Can I try Kling AI for free?", a: "New accounts get {free} free credits once, which is less than one Kling clip costs. You can still open the studio and see the exact price without an account, and try a cheaper model with the free credits." },
      { q: "Does Kling make video with sound?", a: "Yes. On ToffeePix, Kling v3 Pro is asked to make sound along with the picture, so the clip arrives with audio. You can still lay your own voice or music over it with Add sound." },
      { q: "What is Kling motion control?", a: "It moves the person in your picture the way the person in a video moves. On ToffeePix, open Copy a movement and choose Closer match to use it. The price follows the length of the movement clip." },
      { q: "Can I start a Kling video from my own photo?", a: "Yes. Add one picture as a reference and the video starts from it. Only use photos of people who have agreed to it." },
    ],
    related: ["ai-video-generator", "image-to-video-ai", "motion-control-ai", "ai-video-cost", "ltx-2"],
  },
  {
    slug: "nano-banana",
    category: "models",
    title: "Nano Banana 3 and Nano Banana 2 Image Models",
    description: "Use Google's Nano Banana 3 and Nano Banana 2 to make and edit images with up to four reference pictures. Prompt tips, prices first, failed work refunded.",
    h1: "Nano Banana image models: 3, 3 in 2K, and 2",
    answer: "Nano Banana is Google's family of Gemini image models, offered on ToffeePix for accurate text and edits from reference pictures. You can pick Nano Banana 3, Nano Banana 3 in 2K for print-ready detail, or Nano Banana 2, and each takes up to four reference images. One Nano Banana 3 image costs {credits:nano-banana-3:0} credits. ToffeePix is not made by Google.",
    cta: { href: "/create?kind=image", label: "Try Nano Banana" },
    models: ["nano-banana-3", "nano-banana-2", "nano-banana-3-2k"],
    steps: [
      { title: "Open Create and pick the model", text: "Choose Image, then pick Nano Banana 3, Nano Banana 3, 2K or Nano Banana 2 from the model list." },
      { title: "Add reference pictures", text: "Upload up to four JPEG, PNG or WebP pictures, or pick them from your library. Say in your prompt what to keep and what to change." },
      { title: "Write the prompt", text: "Describe the image or the edit in plain words. Improve wording can rewrite it for the model at no cost." },
      { title: "Check the price and make it", text: "Pick a shape and how many images, from one to four. The total shows on the button, and failed images cost nothing." },
    ],
    sections: [
      {
        heading: "Which Nano Banana to choose",
        paragraphs: [
          "Nano Banana 3 is the everyday choice, listed for accurate text and edits, and ToffeePix sends it straight to Google. Nano Banana 3, 2K is the same model at a larger size, for print and other work where detail matters. Nano Banana 2 runs through a provider and is listed for edits from references.",
          "All three take up to four reference images and make square, portrait, story, wide and classic shapes. Prices differ: Nano Banana 3 costs {credits:nano-banana-3:0} credits an image, the 2K version {credits:nano-banana-3-2k:0} and Nano Banana 2 {credits:nano-banana-2:0}.",
        ],
      },
      {
        heading: "Nano Banana prompt tips",
        paragraphs: [
          "Write the prompt as an instruction. Say what the picture shows, where things sit, the light and the style. For an edit, start with what must stay the same, like the face, the product label or the background, then say what changes.",
          "If you want words in the image, put them in quotation marks and say where they go, such as on the sign above the door. Keep the text short and check the spelling on the result before you publish.",
          "Improve wording rewrites your prompt for the model, and Undo puts your own words back if you prefer them.",
        ],
      },
      {
        heading: "Nano Banana and Gemini: who makes what",
        paragraphs: [
          "Nano Banana models are made by Google as part of Gemini. ToffeePix is a separate studio that offers them next to other image models, with its own credits, library and tools. It is not made by Google.",
          "Every image you make records which model made it and what it cost, so you can compare Nano Banana with the other models on your own work.",
        ],
      },
      {
        heading: "What Nano Banana costs on ToffeePix",
        paragraphs: [
          "A single Nano Banana 3 image costs {credits:nano-banana-3:0} credits, and making four at once costs four times that. The {free} free credits every new account gets once, with no card, cover several images.",
          "For more, a {pack:pack-200:credits}-credit pack costs ₹{pack:pack-200:inr} (${pack:pack-200:usd}) and lasts a year, or a plan gives you a set of credits for 30 days without renewing by itself.",
        ],
      },
    ],
    faqs: [
      { q: "Is Nano Banana made by ToffeePix?", a: "No. Nano Banana is made by Google as part of its Gemini models. ToffeePix offers Nano Banana 3, Nano Banana 3 in 2K and Nano Banana 2 as models you can pick in its image studio." },
      { q: "What is the difference between Nano Banana 3 and Nano Banana 2?", a: "On ToffeePix, Nano Banana 3 is listed for accurate text and edits and runs directly with Google, while Nano Banana 2 is listed for edits from references and runs through a provider. Both take up to four reference pictures. Nano Banana 3 costs {credits:nano-banana-3:0} credits an image and Nano Banana 2 costs {credits:nano-banana-2:0}." },
      { q: "Can I use Nano Banana for free?", a: "New accounts get {free} free credits once, with no card, and a Nano Banana 3 image costs {credits:nano-banana-3:0}. That is enough to try it several times before you buy anything." },
      { q: "How many reference images can Nano Banana use?", a: "Up to four on ToffeePix. Say in the prompt what to keep from each picture and what to change." },
      { q: "What is a good Nano Banana prompt?", a: "Say what stays, what changes and how it should look. For example: keep the bottle and its label exactly as they are, put it on a wet slate surface at dawn, soft light from the left." },
      { q: "Can I get a high resolution Nano Banana image?", a: "Choose Nano Banana 3, 2K for a larger, print-ready picture. It costs {credits:nano-banana-3-2k:0} credits an image. For more size afterwards, the Bigger and sharper tool doubles an image." },
    ],
    related: ["ai-image-generator", "ai-image-editor", "consistent-character-ai", "ai-product-photography", "qwen-image"],
  },
  {
    slug: "ltx-2",
    category: "models",
    title: "LTX 2.3: Open Source AI Video With Sound",
    description: "Make 1080p video with sound using LTX-2.3, the open source model from Lightricks. Clips of 6, 8 or 10 seconds from text or a picture, price shown first.",
    h1: "LTX 2.3: open source video with sound",
    answer: "LTX-2.3 is an open source video model from Lightricks, in its LTX-2 line, that makes 1080p video with sound from words or a starting picture. On ToffeePix you run it in Create, with clips of 6, 8 or 10 seconds in wide or story shape. A 10-second clip costs {credits:ltx-2.3:10} credits, and the price shows before you start.",
    cta: { href: "/create?kind=video", label: "Make an LTX-2.3 video" },
    models: ["ltx-2.3"],
    steps: [
      { title: "Open Create and choose LTX-2.3", text: "Pick Video, then LTX-2.3 from the model list. With Standard quality and Choose for me, ToffeePix usually picks it for you." },
      { title: "Describe the shot or add a picture", text: "Write what happens and how the camera moves. To start from an image, add it as a reference." },
      { title: "Choose shape and length", text: "Wide or story, and 6, 8 or 10 seconds. The price on the button updates as you change them." },
      { title: "Make it", text: "The clip comes back in 1080p with sound. If the model fails, every credit is returned." },
    ],
    sections: [
      {
        heading: "What LTX 2.3 does on ToffeePix",
        paragraphs: [
          "LTX-2.3 makes 1080p video with sound in the same job, either from a text prompt or from a picture that the clip starts on. ToffeePix offers it in two shapes, wide and story, and three lengths: 6, 8 and 10 seconds.",
          "Because it is open source, ToffeePix prefers it when it matches the quality you ask for. With Standard quality and Choose for me, it is usually the model picked, unless you ask for a square video, which it does not make.",
        ],
      },
      {
        heading: "LTX 2 as an open source video model",
        paragraphs: [
          "Open source here means the model's weights are published under a licence that allows commercial use, which is the rule ToffeePix uses before it labels a model open source. You do not need your own computer or graphics card to use it: ToffeePix runs it through a provider and saves the result in your library.",
          "ToffeePix's own code is open source too, under the GNU AGPL, so you can read how models are picked and priced.",
        ],
      },
      {
        heading: "LTX 2.3 prices",
        paragraphs: [
          "A 6-second clip costs {credits:ltx-2.3:6} credits, 8 seconds costs {credits:ltx-2.3:8} and 10 seconds costs {credits:ltx-2.3:10}. Every second costs the same, so the 10-second price divided by ten is the price of one second.",
          "A minute of footage is six 10-second clips, so six times the 10-second price. One clip costs more than the {free} free credits a new account gets, so for LTX-2.3 you will need a plan or a pack. The smallest pack is {pack:pack-200:credits} credits for ₹{pack:pack-200:inr} (${pack:pack-200:usd}).",
        ],
      },
      {
        heading: "Tips for LTX prompts",
        paragraphs: [
          "Describe one shot at a time: the subject, the action, the place, the light and the camera. Because LTX-2.3 makes sound too, say what should be heard, like rain on the window or a busy street.",
          "Use a starting picture when the look must be exact, such as a product or a character you have already made. For longer pieces, make several clips and join them in Short films, where joining clips costs no credits.",
        ],
      },
      {
        heading: "When LTX-2.3 is the right choice",
        paragraphs: [
          "Choose LTX-2.3 when you want sharp 1080p footage with sound at a middle price. A 10-second LTX-2.3 clip costs {credits:ltx-2.3:10} credits, against {credits:kling-v3-pro:10} for Kling v3 Pro and {credits:h3-turbo-480:10} for an H3 Max Turbo draft.",
          "Choose something else when you need a square clip, a clip longer than 10 seconds, or a quick test. Gemini Omni Flash makes clips of up to 15 seconds, and H3 Max Turbo makes square drafts at a lower price.",
        ],
      },
    ],
    faqs: [
      { q: "Is LTX 2 free to use?", a: "The model is open source, but running it still costs compute, so on ToffeePix it is paid for in credits: {credits:ltx-2.3:6} for 6 seconds. New accounts get {free} free credits once, which is less than one LTX-2.3 clip." },
      { q: "Which version of LTX does ToffeePix run?", a: "LTX-2.3, from Lightricks. It makes 1080p video with sound in clips of 6, 8 or 10 seconds." },
      { q: "Does LTX 2.3 make sound?", a: "Yes. ToffeePix asks it to make sound with the picture, so each clip arrives with audio. You can lay a voice or music over it afterwards with Add sound." },
      { q: "Can LTX 2.3 make vertical video?", a: "Yes. It makes 9:16 story video as well as 16:9 wide video. It does not make square video, so choose another model for that." },
      { q: "Can I start LTX 2.3 from an image?", a: "Yes. Add one picture as a reference and the clip starts from it. Use your own pictures or ones you have the right to use." },
      { q: "Who makes LTX?", a: "Lightricks makes the LTX models. ToffeePix is a separate studio that runs LTX-2.3 through a provider." },
      { q: "How long can an LTX 2.3 video be?", a: "Each clip is 6, 8 or 10 seconds. For something longer, make several clips and join them in Short films, which costs no credits." },
    ],
    related: ["ai-video-generator", "text-to-video-ai", "image-to-video-ai", "kling-ai", "ai-video-cost"],
  },
  {
    slug: "qwen-image",
    category: "models",
    title: "Qwen-Image: Open Source AI for Text in Images",
    description: "Make pictures with clear text using Qwen-Image, the open source model from Alibaba's Qwen team. Five shapes, the price shown first and free credits to start.",
    h1: "Qwen-Image: open source AI image model for clear text",
    answer: "Qwen-Image is an open source image model from Alibaba's Qwen team, listed on ToffeePix for clear text in pictures. You pick it in Create, describe the image and any words it should show, and choose one of five shapes. One image costs {credits:qwen-image:0} credits, and new accounts get {free} free credits once, with no card needed.",
    cta: { href: "/create?kind=image", label: "Try Qwen-Image" },
    models: ["qwen-image"],
    steps: [
      { title: "Open Create and choose Qwen-Image", text: "Pick Image, then Qwen-Image from the model list. With Standard quality and no reference pictures, Choose for me usually picks it." },
      { title: "Write the prompt and the words", text: "Describe the scene, then put any text the image should show in quotation marks, with where it goes." },
      { title: "Pick a shape and how many", text: "Square, portrait, story, wide or classic, and one to four images. The total shows on the button." },
      { title: "Make it and check the text", text: "Read every word on the result before you use it. If an image fails, its credits come back." },
    ],
    sections: [
      {
        heading: "What Qwen-Image is good at",
        paragraphs: [
          "Qwen-Image is listed on ToffeePix for clear text in pictures: posters, labels, signs, menus and social posts where the words have to be readable. It works from words alone and does not take reference pictures here, so it suits new images rather than edits.",
          "Each image is a little under one megapixel, sized to the shape you pick. For a bigger file afterwards, the Bigger and sharper tool doubles the size.",
        ],
      },
      {
        heading: "Qwen image AI as an open source model",
        paragraphs: [
          "Qwen-Image's weights are published under a licence that allows commercial use, which is ToffeePix's rule for calling a model open source. ToffeePix leans towards open source models when they match the quality you ask for, which is why Standard quality with Choose for me usually lands on Qwen-Image.",
          "You do not need to install anything or run a graphics card. ToffeePix runs the model through a provider and keeps the result in your library, with the model name and cost noted against it.",
        ],
      },
      {
        heading: "Prompts for text in pictures",
        paragraphs: [
          "Quote the words exactly as you want them, like a sign that reads \"Open late\". Say where the text sits, how big it is and what it is printed on.",
          "Then describe the rest of the image as you would for any model: the subject, the setting, the light and the style. If the text comes out wrong, change only the words and try again rather than rewriting the whole prompt.",
          "For posts where the words must stay editable, Posts in the Design menu keeps the text as text over a picture.",
        ],
      },
      {
        heading: "What Qwen-Image costs",
        paragraphs: [
          "One image costs {credits:qwen-image:0} credits in any of the five shapes, and four at once cost four times that. If a job fails, the credits come back by themselves.",
          "The {free} free credits every new account gets once cover several Qwen-Image pictures. After that, plans start at ₹{plan:creator:inr} (${plan:creator:usd}) for {plan:creator:credits} credits over 30 days, and they do not renew by themselves.",
        ],
      },
      {
        heading: "When Qwen-Image is the right pick",
        paragraphs: [
          "Choose Qwen-Image for a new picture where the words matter, at a lower price than the Nano Banana models. One image costs {credits:qwen-image:0} credits, against {credits:nano-banana-3:0} for Nano Banana 3.",
          "Choose another model when you need to work from your own photos, which only the Nano Banana models do here, or when you just want quick, cheap drafts. For drafts, Z-Image Turbo costs {credits:z-image-turbo:0} of your credits an image.",
        ],
      },
    ],
    faqs: [
      { q: "Who makes Qwen-Image?", a: "Alibaba's Qwen team. ToffeePix is a separate studio that runs Qwen-Image through a provider alongside other image models." },
      { q: "Is Qwen-Image open source?", a: "Yes. Its weights are published under a licence that allows commercial use, and ToffeePix marks it as open source in the model list." },
      { q: "Is Qwen-Image good at text in images?", a: "It is listed on ToffeePix for clear text in pictures, and that is what it is chosen for here. Always check the spelling on the result before you publish it." },
      { q: "Can Qwen-Image edit my photo?", a: "Not on ToffeePix. Here it makes new images from words and takes no reference pictures. For edits from your own pictures, choose Nano Banana 3 or Nano Banana 2." },
      { q: "How much does Qwen-Image cost?", a: "Each image costs {credits:qwen-image:0} credits, shown before you start. New accounts get {free} free credits once, with no card." },
      { q: "Can I use Qwen-Image pictures commercially?", a: "Our terms say what you make is yours as far as the law allows, including for paid work. Do not use it to copy someone else's brand, character or art." },
      { q: "Is Qwen-Image free?", a: "The model is open source, but running it still costs compute, so on ToffeePix each image costs {credits:qwen-image:0} credits. New accounts get {free} free credits once, with no card, which covers several images." },
    ],
    related: ["ai-image-generator", "ai-social-media-post-generator", "z-image-turbo", "nano-banana", "ai-thumbnail-generator"],
  },
  {
    slug: "z-image-turbo",
    category: "models",
    title: "Z-Image Turbo: Fast Open Source AI Images",
    description: "Draft image ideas fast and cheaply with Z-Image Turbo, the open source model from Alibaba's Tongyi lab. Prompt tips, prices and free credits to start.",
    h1: "Z-Image Turbo: fast, low-cost drafts from an open source model",
    answer: "Z-Image Turbo is an open source image model from Alibaba's Tongyi lab, made for fast drafts. On ToffeePix it is the model Draft quality usually picks, and you can also choose it by name in Create. Each image costs {credits:z-image-turbo:0} of your credits, the lowest of any image model here, so the {free} free credits every new account gets go a long way.",
    cta: { href: "/create?kind=image", label: "Try Z-Image Turbo" },
    models: ["z-image-turbo"],
    steps: [
      { title: "Choose Draft or pick it by name", text: "In Create, choose Image and Draft quality, and Choose for me usually picks Z-Image Turbo. You can also select it from the model list." },
      { title: "Write a short prompt", text: "Describe the subject, setting, light and style. Improve wording can tidy it up at no cost." },
      { title: "Make several at once", text: "Choose up to four images per go and any of the five shapes. The total shows on the button before you start." },
      { title: "Take the best one further", text: "Open the image you like and use it in a new image, turn it into a video or turn it into a 3D object." },
    ],
    sections: [
      {
        heading: "Why use Z-Image Turbo",
        paragraphs: [
          "Z-Image Turbo is made for fast drafts at a low price, so it suits the stage where you are still working out an idea. Make four versions of a scene, see which way you like, then remake the winner on a model with more detail, like Nano Banana 3, 2K.",
          "It makes new images from words and does not take reference pictures on ToffeePix. For edits of your own photos, choose a Nano Banana model instead.",
        ],
      },
      {
        heading: "Z-Image Turbo prompts that work",
        paragraphs: [
          "Short, concrete prompts suit a draft model. Name the subject first, then the place, the light, the angle and the style, for example: a ceramic cup on a wet stone ledge, early morning light, soft focus behind.",
          "Change one thing at a time between runs, such as the light or the angle, so you can see what each word does. Make another like this, in any image's details, opens Create with the same settings so you can try again quickly.",
        ],
      },
      {
        heading: "Z-Image Turbo as an open source model",
        paragraphs: [
          "Z-Image Turbo's weights are published under a licence that allows commercial use, so ToffeePix marks it as open source. When an open source model matches the quality you ask for, ToffeePix picks it ahead of closed ones, which is why Draft quality usually uses it.",
          "You do not need a graphics card or any setup. ToffeePix runs it through a provider, keeps each image in your library and notes the model and the cost against it.",
        ],
      },
      {
        heading: "What Z-Image Turbo costs",
        paragraphs: [
          "Each image costs {credits:z-image-turbo:0} of your credits, the lowest price of any image model on ToffeePix. Four at once cost four times that. If an image fails, its credits come back.",
          "New accounts get {free} free credits once, with no card. After that, a {pack:pack-200:credits}-credit pack costs ₹{pack:pack-200:inr} (${pack:pack-200:usd}) and lasts a year.",
        ],
      },
      {
        heading: "When to move to another model",
        paragraphs: [
          "Z-Image Turbo is the place to start, not always the place to finish. When you need clear words in the picture, Qwen-Image is listed for that and costs {credits:qwen-image:0} credits an image. For edits from your own photos, Nano Banana 3 takes up to four references for {credits:nano-banana-3:0}.",
          "For print or other work where detail matters, Nano Banana 3, 2K costs {credits:nano-banana-3-2k:0} credits an image. Each result shows the model and the price, so you can see what you spent at each stage.",
        ],
      },
    ],
    faqs: [
      { q: "Who makes Z-Image Turbo?", a: "Alibaba's Tongyi lab. ToffeePix is a separate studio that runs it through a provider next to other image models." },
      { q: "Is Z-Image Turbo open source?", a: "Yes. Its weights are published under a licence that allows commercial use, and it is marked open source in ToffeePix's model list." },
      { q: "Is Z-Image Turbo good for final images?", a: "It is made for fast drafts. Use it to try ideas cheaply, then remake the one you like on a model listed for more detail, such as Nano Banana 3, 2K." },
      { q: "How much does Z-Image Turbo cost?", a: "Each image costs {credits:z-image-turbo:0} of your credits, the lowest of any image model on ToffeePix. The price shows on the button before you start." },
      { q: "Can Z-Image Turbo use a reference picture?", a: "Not on ToffeePix. It makes new images from words. To work from your own pictures, choose Nano Banana 3 or Nano Banana 2." },
      { q: "Is Z-Image Turbo free?", a: "The model is open source, but running it still costs compute, so on ToffeePix each image costs {credits:z-image-turbo:0} of your credits. The {free} free credits every new account gets once cover many drafts." },
      { q: "What is a good Z-Image Turbo prompt?", a: "Lead with the subject, then the place, light, angle and style, in one or two sentences. For example: a red bicycle against a white wall, hard noon sun, long shadow, seen from low down." },
    ],
    related: ["ai-image-generator", "qwen-image", "nano-banana", "ai-thumbnail-generator", "ai-models"],
  },
  {
    slug: "ai-models",
    category: "models",
    title: "AI Models for Images, Video and Audio",
    description: "Every AI model on ToffeePix in one guide: what each image, video, audio and 3D model is good at, who makes it, and what it costs in credits before you start.",
    h1: "AI models for images, video and audio on ToffeePix",
    answer: "ToffeePix gives you AI models for images, video and audio, plus 3D, in one studio, and shows each one's price in credits before you start. Images range from Z-Image Turbo for cheap drafts to Nano Banana 3, 2K for print. Video runs from H3 Max Turbo to Kling v3 Pro. Audio covers voices, music and sound effects. You pick a model by name or let ToffeePix choose.",
    cta: { href: "/create", label: "Open the studio" },
    models: ["z-image-turbo", "qwen-image", "nano-banana-3", "nano-banana-2", "nano-banana-3-2k", "h3-turbo-480", "h3-turbo-768", "ltx-2.3", "omni-flash", "kling-v3-pro", "voice-lite", "voice-best", "music-ace", "music-stable", "music-lyria", "sound-eleven", "object-fast", "object-tripo", "object-hunyuan"],
    steps: [
      { title: "Open a studio", text: "Create for images and video, Sound for voices, music and effects, and 3D objects for 3D." },
      { title: "Pick a model, or let ToffeePix choose", text: "In Create, choose a model by name, or leave it on Choose for me and pick a quality: Draft, Standard or Best." },
      { title: "Check the price", text: "The credits show before you press make, and they change as you change the model, length or count." },
      { title: "See what was used", text: "Each finished piece lists the model that made it and what it cost." },
    ],
    sections: [
      {
        heading: "AI image models",
        paragraphs: [
          "Five models make images from a prompt. With Choose for me, Draft quality usually uses Z-Image Turbo, Standard uses Qwen-Image unless you add reference pictures, and Best uses Nano Banana 3, 2K.",
          "Only the Nano Banana models take reference pictures, up to four each, so choose one of them for edits and for keeping a product or character the same.",
        ],
        bullets: [
          "Z-Image Turbo, from Alibaba's Tongyi lab, open source: fast drafts. Credits per image: {credits:z-image-turbo:0}.",
          "Qwen-Image, from Alibaba's Qwen team, open source: clear text in pictures. Credits per image: {credits:qwen-image:0}.",
          "Nano Banana 3, from Google: accurate text and edits. Credits per image: {credits:nano-banana-3:0}.",
          "Nano Banana 2, from Google: edits from references. Credits per image: {credits:nano-banana-2:0}.",
          "Nano Banana 3, 2K, from Google: print-ready detail. Credits per image: {credits:nano-banana-3-2k:0}.",
        ],
      },
      {
        heading: "AI video models",
        paragraphs: [
          "Five models make video from a prompt or a starting picture. Draft usually uses H3 Max Turbo at 480p, Standard usually uses LTX-2.3, and Best uses Kling v3 Pro. Gemini Omni Flash is the one to pick for 15-second clips.",
          "Video is priced by the second. The figures below are for the longest clip each model makes, and shorter clips cost less.",
        ],
        bullets: [
          "H3 Max Turbo, draft: quick motion tests at 480p, 5 or 10 seconds. Credits for 10 seconds: {credits:h3-turbo-480:10}.",
          "H3 Max Turbo: good value at 768p, 5 or 10 seconds. Credits for 10 seconds: {credits:h3-turbo-768:10}.",
          "LTX-2.3, from Lightricks, open source: 1080p with sound, 6 to 10 seconds. Credits for 10 seconds: {credits:ltx-2.3:10}.",
          "Gemini Omni Flash, from Google: 720p with sound, 5 to 15 seconds. Credits for 15 seconds: {credits:omni-flash:15}.",
          "Kling v3 Pro, from Kuaishou: cinematic, with sound, 5 or 10 seconds. Credits for 10 seconds: {credits:kling-v3-pro:10}.",
        ],
      },
      {
        heading: "AI audio models",
        paragraphs: [
          "Audio lives in Sound. You choose Voice, Music or Effect and a quality, and ToffeePix picks the model.",
          "Standard music usually uses ACE-Step and falls back to Stable Audio 3 if ACE-Step has been failing often.",
        ],
        bullets: [
          "Gemini 3.8 Flash Lite voice, from Google: clear and natural, on Standard. Credits for 1,000 letters: {credits:voice-lite:1000}.",
          "Gemini 3.8 Flash voice, from Google: takes direction best, on Best. Credits for 1,000 letters: {credits:voice-best:1000}.",
          "ACE-Step, open source: instrumental music from 15 seconds to 2 minutes. Credits for 2 minutes: {credits:music-ace:120}.",
          "Stable Audio 3, from Stability AI: instrumental music. Credits per track: {credits:music-stable:30}.",
          "Lyria 3.5, from Google: full songs that can sing, on Best. Credits per song: {credits:music-lyria:0}.",
          "ElevenLabs Sound Effects: one sound or a loop, 3 to 30 seconds. Credits for 20 seconds: {credits:sound-eleven:20}.",
        ],
      },
      {
        heading: "3D models and single-job tools",
        paragraphs: [
          "3D objects come from three models, picked by quality: Rodin 2.5 Fast on Draft, Tripo H3.1 on Standard and Hunyuan 3D Pro, from Tencent, on Best. They cost {credits:object-fast:0}, {credits:object-tripo:0} and {credits:object-hunyuan:0} credits, and each saves a GLB file.",
          "Some models do one job and are reached through a tool rather than the model list. For pictures there are Background removal, Object removal, FLUX.1 Fill and FLUX.2 Outpaint from Black Forest Labs, and Topaz for upscaling. For video there are FLUX 3 video edit, H3 Max Turbo extend, ByteDance upscaler, H3 Max reframe, VEED lip sync, DreamActor v2, Kling v3 motion control and H3 Max 3D to video.",
          "Joining clips, sound and captions into a film uses Film cut, which costs no credits.",
        ],
      },
      {
        heading: "Choosing between AI models for images, video and audio",
        paragraphs: [
          "Start cheap and finish well. Try ideas on Draft, where images and clips cost the least, then remake the one you like on Standard or Best. The open source models, Z-Image Turbo, Qwen-Image, LTX-2.3 and ACE-Step, are picked first when they match the quality you ask for.",
          "If a model starts failing often, ToffeePix notices from recent jobs and moves Choose for me to the next best match. You are never charged for a failed job either way.",
        ],
      },
    ],
    faqs: [
      { q: "Which AI model is best for images?", a: "It depends on the job. Z-Image Turbo is the cheapest for drafts, Qwen-Image is listed for clear text, Nano Banana 3 for accurate edits from up to four references, and Nano Banana 3, 2K for print-ready detail." },
      { q: "Which AI video model should I use?", a: "Use H3 Max Turbo on Draft to test motion cheaply. LTX-2.3 suits 1080p with sound on Standard, and Gemini Omni Flash is the one for 15-second clips. Kling v3 Pro gives a cinematic result when you can spend more." },
      { q: "Can I choose the model myself?", a: "Yes. In Create you can pick any connected image or video model by name. In Sound and 3D objects you pick a quality and ToffeePix chooses the matching model." },
      { q: "Are any of the models open source?", a: "Yes: Z-Image Turbo, Qwen-Image, LTX-2.3 and ACE-Step. ToffeePix only marks a model open source when its weights are published under a licence that allows commercial use." },
      { q: "Why do prices differ between models?", a: "Each credit covers up to a fixed slice of what the model maker charges, so a model that costs more to run costs more credits. The price is worked out from each model's own rate and shown before you start." },
      { q: "Does ToffeePix make these models?", a: "No. Each model is made by its own maker and run through a provider, or directly with Google for some Google models. ToffeePix picks, prices and runs them, and keeps your results in one library." },
    ],
    related: ["ai-image-generator", "ai-video-generator", "ai-video-cost", "nano-banana", "kling-ai"],
  },
  {
    slug: "ai-video-cost",
    category: "guides",
    title: "AI Video Cost: Price Per Second and Minute",
    description: "How much does AI video cost? Credits per clip for every ToffeePix video model, per-minute maths, plan prices in rupees and dollars, and refunds on failures.",
    h1: "AI video cost: what a clip costs per second and per minute",
    answer: "AI video cost on ToffeePix depends on the model and the length, because video is priced by the second. A 5-second draft at 480p costs {credits:h3-turbo-480:5} credits, a 10-second LTX-2.3 clip in 1080p with sound costs {credits:ltx-2.3:10}, and a 10-second Kling v3 Pro clip costs {credits:kling-v3-pro:10}. The price shows before you start, and failed clips are refunded.",
    cta: { href: "/pricing", label: "See plans and packs" },
    models: ["h3-turbo-480", "h3-turbo-768", "ltx-2.3", "omni-flash", "kling-v3-pro"],
    steps: [
      { title: "Open Create and choose Video", text: "Visitors can open it without an account and see live prices against the free credits." },
      { title: "Set model, quality and length", text: "Pick a model by name or leave Choose for me on, then set the shape and the length. Each change updates the price." },
      { title: "Read the price on the button", text: "The number on Make video is the total in credits, including when you make two clips at once." },
      { title: "Make it and check the charge", text: "When the clip arrives, its details show the credits actually charged. If it failed, they are all back in your balance." },
    ],
    sections: [
      {
        heading: "AI video cost per second, model by model",
        paragraphs: [
          "Every video model on ToffeePix charges by the second, and the price of a clip is its length times the model's rate, rounded up to a whole credit. Here is what the longest clip of each model costs. Divide by the seconds for the price of one second.",
          "H3 Max Turbo can run a little over the length you ask for, so ToffeePix holds back enough credits for the extra and returns what is not used. You pay for what arrives, and never more than the figure shown.",
        ],
        bullets: [
          "H3 Max Turbo, draft, 480p: 10 seconds for {credits:h3-turbo-480:10} credits.",
          "H3 Max Turbo, 768p: 10 seconds for {credits:h3-turbo-768:10} credits.",
          "LTX-2.3, 1080p with sound: 10 seconds for {credits:ltx-2.3:10} credits.",
          "Gemini Omni Flash, 720p with sound: 15 seconds for {credits:omni-flash:15} credits.",
          "Kling v3 Pro, cinematic with sound: 10 seconds for {credits:kling-v3-pro:10} credits.",
        ],
      },
      {
        heading: "AI video cost per minute",
        paragraphs: [
          "No model here makes a minute in one go. The longest single clips are 10 seconds, or 15 seconds with Gemini Omni Flash, so a minute is several clips joined together.",
          "With Kling v3 Pro, LTX-2.3 or H3 Max Turbo, a minute is six 10-second clips, so six times the 10-second price above. With Gemini Omni Flash it is four 15-second clips. Joining the clips into one film in Short films costs no credits, but any voice or music you add is priced on its own.",
          "In practice you will make more clips than you keep, so budget for a few tries per shot. Draft quality is the cheap way to find the shot before you pay for the final version.",
        ],
      },
      {
        heading: "What a credit is, in rupees and dollars",
        paragraphs: [
          "One credit covers up to eight tenths of a US cent of what the model maker charges, and every price is worked out from each model's own rate. New accounts get {free} free credits once, with no card, which is enough for a short draft clip but not for a 10-second LTX-2.3 or Kling clip.",
          "Credit packs last a year: {pack:pack-200:credits} credits for ₹{pack:pack-200:inr} (${pack:pack-200:usd}), {pack:pack-500:credits} for ₹{pack:pack-500:inr} (${pack:pack-500:usd}) and {pack:pack-2000:credits} for ₹{pack:pack-2000:inr} (${pack:pack-2000:usd}).",
          "Plans are one payment for 30 days, their credits last those 30 days, and they do not renew by themselves. They cost as follows.",
        ],
        bullets: [
          "Creator: ₹{plan:creator:inr} or ${plan:creator:usd} for {plan:creator:credits} credits.",
          "Pro: ₹{plan:pro:inr} or ${plan:pro:usd} for {plan:pro:credits} credits.",
          "Studio: ₹{plan:studio:inr} or ${plan:studio:usd} for {plan:studio:credits} credits.",
          "Business: ₹{plan:business:inr} or ${plan:business:usd} for {plan:business:credits} credits.",
        ],
      },
      {
        heading: "AI video cost in India",
        paragraphs: [
          "ToffeePix takes payment in rupees through Razorpay, and the plan cards show the rupee price next to the dollar one.",
          "To work out a clip's cost in rupees, divide the rupee price of your plan or pack by its credits, then multiply by the clip's credits. Do the same for each option you are weighing, because the rate per credit differs between plans and packs.",
        ],
      },
      {
        heading: "What you never pay for",
        paragraphs: [
          "Credits are set aside when a clip starts and only charged when it arrives. If a model fails, every credit comes back by itself.",
          "Improve wording costs no credits, and neither does joining clips into a film or adding a sound you already have to a video. If you do not like a clip that worked, though, the credits are spent, so test on Draft first.",
        ],
      },
    ],
    faqs: [
      { q: "How much does AI video cost per second?", a: "It depends on the model. On ToffeePix a 10-second clip costs {credits:h3-turbo-480:10} credits on H3 Max Turbo draft, {credits:ltx-2.3:10} on LTX-2.3 and {credits:kling-v3-pro:10} on Kling v3 Pro. Divide by ten for about one second." },
      { q: "How much does a minute of AI video cost?", a: "A minute is six 10-second clips on most models here, so six times the 10-second price: for LTX-2.3, six times {credits:ltx-2.3:10} credits. Allow for extra tries, because not every clip will be the one you keep." },
      { q: "How much is AI video in India?", a: "ToffeePix charges in rupees. Plans run from ₹{plan:creator:inr} for {plan:creator:credits} credits to ₹{plan:business:inr} for {plan:business:credits}, and packs start at ₹{pack:pack-200:inr} for {pack:pack-200:credits} credits." },
      { q: "Is there an AI video cost calculator?", a: "The video studio itself works as one. Open Create, choose Video, and change the model, length and number of clips. The price on the button updates each time, even before you sign up." },
      { q: "Do I pay for failed videos?", a: "No. Credits are held when a job starts and charged only when the clip arrives. If the model fails, they all come back by themselves." },
      { q: "Do plans renew automatically?", a: "No. A plan is one payment for 30 days, and its credits last those 30 days. A credit pack lasts a year." },
    ],
    related: ["ai-video-generator", "kling-ai", "ltx-2", "ai-models", "higgsfield-alternative"],
  },
  {
    slug: "higgsfield-alternative",
    category: "guides",
    title: "Higgsfield Alternative: Open Source AI Studio",
    description: "Looking for a Higgsfield alternative? ToffeePix shows prices before you make anything, returns credits for failed work, and has plans that do not renew.",
    h1: "A Higgsfield alternative with prices shown first and open source code",
    answer: "If you want a Higgsfield alternative, ToffeePix is one option: an AI studio for images, video, sound and 3D whose source code is public under the GNU AGPL. It shows the credit price before you press make, returns credits when a job fails, and sells plans that do not renew by themselves. Compare current prices on both services yourself before you choose.",
    cta: { href: "/create", label: "Open a studio" },
    models: ["z-image-turbo", "qwen-image", "ltx-2.3", "music-ace", "kling-v3-pro", "nano-banana-3"],
    steps: [
      { title: "Open a studio without signing up", text: "Create, Sound, 3D objects and the other studios open for visitors, with live prices against the free credits." },
      { title: "Price the work you actually make", text: "Set up the image or clip you would normally make and note the credits shown on the button." },
      { title: "Compare on the same day", text: "Price the same piece on any other service you use, at the same quality and length, and compare." },
      { title: "Try it with free credits", text: "Sign up for {free} free credits once, with no card, and make something before deciding." },
    ],
    sections: [
      {
        heading: "What to look for in a Higgsfield alternative",
        paragraphs: [
          "When you compare AI studios, the useful questions are practical. Can you see the price before you start? What happens to your credits when a job fails? Does the plan renew without asking? Can you choose the model, and can you see how the service works? Below are ToffeePix's answers, taken from how the product works today.",
          "We do not describe other services here. Their prices and rules change, so check them directly on the day you compare.",
        ],
      },
      {
        heading: "The price before you press make",
        paragraphs: [
          "Every studio on ToffeePix shows the credits before anything starts, and the number changes as you change the model, quality, length or count. You can do this as a visitor, before signing up.",
          "Credits are set aside when a job starts and charged only when the result arrives. If a model fails, every credit comes back by itself. If a result worked but you do not like it, the credits are spent, which is why Draft quality exists for trying ideas cheaply.",
        ],
      },
      {
        heading: "Plans that do not renew by themselves",
        paragraphs: [
          "A ToffeePix plan is one payment for 30 days. It does not renew on its own, so there is nothing to cancel. Plan credits last those 30 days, and credit packs last a year.",
          "Plans run from ₹{plan:creator:inr} (${plan:creator:usd}) for {plan:creator:credits} credits to ₹{plan:business:inr} (${plan:business:usd}) for {plan:business:credits}. Payment is taken in rupees. Payments are not refunded except when we charged you by mistake, so start with the free credits.",
        ],
      },
      {
        heading: "An open source alternative: code and models",
        paragraphs: [
          "ToffeePix's source code is public at github.com/theroshannane/toffeepix under the GNU Affero General Public License, version 3 or later. You can read how models are picked, how prices are worked out and how credits move.",
          "Four of the models on offer are open source, with weights published under licences that allow commercial use: Z-Image Turbo and Qwen-Image for images, LTX-2.3 for video and ACE-Step for music. When one of them matches the quality you ask for, ToffeePix picks it ahead of closed models.",
          "Closed models are there too, including Kling v3 Pro, Nano Banana 3 and Lyria 3.5, and you can pick any connected image or video model by name.",
        ],
      },
    ],
    faqs: [
      { q: "Is ToffeePix cheaper than Higgsfield?", a: "We do not publish claims about other services' prices, because they change. Price the exact piece you need in a ToffeePix studio, which works without an account, then price the same piece elsewhere on the same day and compare." },
      { q: "Is there an open source Higgsfield alternative?", a: "ToffeePix's own code is open source under the GNU AGPL, version 3 or later, at github.com/theroshannane/toffeepix. It also offers open source models: Z-Image Turbo, Qwen-Image, LTX-2.3 and ACE-Step." },
      { q: "Can I try ToffeePix for free?", a: "Yes. New accounts get {free} free credits once, with no card. That covers several images, a few voice-overs or a short draft video, so you can judge the results before paying." },
      { q: "What happens if a job fails?", a: "Credits are held when the job starts and charged only when the result arrives. If the model fails, every credit comes back by itself." },
      { q: "Do ToffeePix plans renew automatically?", a: "No. A plan is one payment for 30 days and does not renew by itself. Its credits last 30 days, and credit packs last a year." },
      { q: "Which models can I use on ToffeePix?", a: "Images come from Z-Image Turbo, Qwen-Image and the Nano Banana models, and video from H3 Max Turbo, LTX-2.3, Gemini Omni Flash and Kling v3 Pro. Sound and 3D have their own models, picked by the quality you choose. Each model's price shows before you start." },
      { q: "Who owns what I make on ToffeePix?", a: "What you put in stays yours, and as far as the law allows, what you make is yours too, including for paid work. In some countries AI work has little or no copyright, and someone else may get a similar result." },
    ],
    related: ["ai-models", "ai-video-cost", "ai-video-generator", "ai-image-generator", "kling-ai"],
  },
];
