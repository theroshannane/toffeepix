import type { LandingPage } from "@/lib/landing";

/** Search pages for the video studio. Every claim here is something the app really does. */
export const VIDEO_PAGES: LandingPage[] = [
  {
    slug: "ai-video-generator",
    category: "video",
    title: "AI Video Generator from Text or a Photo",
    description: "An AI video generator for a sentence or a photo: quick 480p drafts up to Kling v3 Pro with sound. The price shows first, and new accounts get free credits.",
    h1: "AI video generator: describe it, or bring a photo",
    answer: "An AI video generator turns a written description, or a still photo, into a short moving clip. In ToffeePix you open Create video, write what should happen and pick Draft, Standard or Best quality. Clips run 5 to 15 seconds, depending on the model, and the price shows before you start. New accounts get {free} free credits, enough for one 5 second draft.",
    cta: { href: "/create?kind=video", label: "Create a video" },
    models: ["h3-turbo-480", "h3-turbo-768", "ltx-2.3", "omni-flash", "kling-v3-pro"],
    steps: [
      { title: "Open Create video", text: "Choose Video at the top of the Create panel. Leave the model on Choose for me, or pick one by name." },
      { title: "Describe it, or add a picture", text: "Write what happens and how the camera moves. To animate a photo, upload it or take one from your library, and the clip starts from it." },
      { title: "Set quality, shape and length", text: "Choose Draft, Standard or Best, then wide, tall or square, then the seconds. The button shows the exact credits." },
      { title: "Make it, then keep going", text: "The clip lands in your library. From there you can make it longer, sharper or a new shape, or add sound." },
    ],
    sections: [
      {
        heading: "What the AI video generator can make",
        paragraphs: [
          "ToffeePix makes short clips in two ways. Text to video draws every frame from your description. Image to video starts the clip from a picture you give it, so it opens on the place, product or person you chose.",
          "Five models do the work. If you leave the model on Choose for me, ToffeePix picks one that fits your quality, shape and length, and tells you why. You can also pick any of them by name.",
        ],
        bullets: [
          "H3 Max Turbo, draft: 480p, 5 or 10 seconds, for quick motion tests.",
          "H3 Max Turbo: 768p, 5 or 10 seconds, good value.",
          "LTX-2.3: open source, 1080p with sound, 6, 8 or 10 seconds, wide or tall.",
          "Gemini Omni Flash, from Google: 720p with sound, 5, 10 or 15 seconds, wide or tall.",
          "Kling v3 Pro, from Kuaishou: cinematic, with sound, 5 or 10 seconds.",
        ],
      },
      {
        heading: "From text, or from a photo you already have",
        paragraphs: [
          "For text to video, write one clear action and one camera move. A ceramic cup on a wet stone ledge, steam rising, the camera moving in slowly, is the kind of prompt that works. Improve wording turns a rough idea into a fuller prompt, adding light, setting and what happens over time, and it costs nothing.",
          "For image to video, add one picture as the reference. Upload a JPG, PNG or WebP, or use something from your library. Every picture in your library also has a Turn into a video button that opens Create video with it already in place.",
          "You can make one or two clips at a time, and bring in a saved character or look if you have one.",
        ],
      },
      {
        heading: "What it costs, and what the free credits buy",
        paragraphs: [
          "Every price is in credits, and the button shows the exact number before you start. A 5 second clip costs:",
          "A new account gets {free} free credits once, with no card. That buys one 5 second draft. Every other model costs more than the free credits for a single clip, so for those you need a plan or a credit pack. The Creator plan gives {plan:creator:credits} credits for one month, for ${plan:creator:usd} or ₹{plan:creator:inr}, and it does not renew by itself.",
          "If a clip fails, every credit comes back by itself.",
        ],
        bullets: [
          "H3 Max Turbo draft, 480p: {credits:h3-turbo-480:5} credits.",
          "H3 Max Turbo, 768p: {credits:h3-turbo-768:5} credits.",
          "Gemini Omni Flash, with sound: {credits:omni-flash:5} credits.",
          "Kling v3 Pro, with sound: {credits:kling-v3-pro:5} credits.",
          "LTX-2.3 starts at 6 seconds, for {credits:ltx-2.3:6} credits.",
        ],
      },
      {
        heading: "After the first clip",
        paragraphs: [
          "Each clip lands in your library. Open it and choose Edit to make it longer, sharper or a new shape, or to change something in it by words. Add sound lays a voice-over or music over any video at no cost.",
          "For anything longer than one shot, Short films writes a shot list from your idea, makes each shot, the voice and the music, then joins them into one film for free.",
        ],
      },
    ],
    faqs: [
      { q: "Is there a free AI video generator?", a: "ToffeePix gives every new account {free} credits once, with no card. That covers one 5 second draft at 480p, which costs {credits:h3-turbo-480:5} credits. The models that make sound cost more than that for a single clip, so you need a plan or a credit pack for those." },
      { q: "Can I make an AI video from text alone?", a: "Yes. In ToffeePix you write what happens, choose a quality and press Make, and the model draws every frame from your words. Improve wording can fill in light, setting and a camera move for you, at no cost." },
      { q: "Can I make an AI video from an image?", a: "Yes. Add one picture to Create video, upload it or take it from your library, and the clip starts from that picture. Your description then says what moves and how the camera behaves." },
      { q: "Which AI video models make sound?", a: "In ToffeePix, LTX-2.3, Gemini Omni Flash and Kling v3 Pro make sound with the picture. For any other clip, Add sound in your library lays a voice-over or music over it, free." },
      { q: "How long can an AI video be?", a: "A single clip in ToffeePix runs 5 to 15 seconds, depending on the model. Make it longer adds 5 or 10 seconds at a time. For a 15, 30 or 60 second film with several shots, use Short films." },
      { q: "Can I use the videos in paid work?", a: "The ToffeePix terms say that, as far as the law allows, what you make is yours, including for paid work. In some countries AI work has little or no copyright, and someone else may get a similar result." },
    ],
    related: ["text-to-video-ai", "image-to-video-ai", "ai-short-film-generator", "kling-ai", "ai-video-cost"],
  },

  {
    slug: "image-to-video-ai",
    category: "video",
    title: "Image to Video AI: Make a Photo Move",
    description: "Image to video AI that turns a photo into a short clip. Add a picture, say how it moves, and pick Kling v3 Pro, LTX-2.3 or a quick draft. Price shown first.",
    h1: "Image to video AI: bring a still picture to life",
    answer: "Image to video AI starts a clip from a picture you give it and moves it the way you describe. In ToffeePix, open Create video, add one picture as the reference, write what happens and choose a model such as Kling v3 Pro or LTX-2.3. Every new account gets {free} free credits, enough for one 5 second draft at 480p.",
    cta: { href: "/create?kind=video", label: "Make a photo move" },
    models: ["kling-v3-pro", "ltx-2.3", "omni-flash", "h3-turbo-768", "h3-turbo-480"],
    steps: [
      { title: "Add your picture", text: "In Create video, upload a JPG, PNG or WebP, or take one from your library. The clip starts from this picture." },
      { title: "Say what moves", text: "Describe the action and one camera move, for example: steam rises and the camera moves in slowly." },
      { title: "Pick the model and length", text: "Choose for me picks by quality and price. Or choose Kling v3 Pro, LTX-2.3, Gemini Omni Flash or H3 Max Turbo by name." },
      { title: "Make it", text: "The price is on the button before you press it. If the job fails, every credit comes back." },
    ],
    sections: [
      {
        heading: "How image to video AI works here",
        paragraphs: [
          "Every video model in ToffeePix takes one picture. The clip starts from it, and your words say what happens next: who moves, what changes and where the camera goes. The picture sets the look, so you spend your words on the movement.",
          "Any picture in your library has a Turn into a video button. It opens Create video with that picture already added, so a product shot or a portrait you made earlier can become a clip in a few clicks.",
          "Pick the shape before you make it. Wide, tall and square work on Kling v3 Pro and H3 Max Turbo, which also offers 4:3. LTX-2.3 and Gemini Omni Flash make wide or tall clips.",
        ],
      },
      {
        heading: "Image to video with Kling",
        paragraphs: [
          "Kling v3 Pro, made by Kuaishou, is the top model here. It makes cinematic clips with sound, 5 or 10 seconds long. Choose it in the Model list, or pick Best quality and let ToffeePix choose.",
          "A 5 second Kling v3 Pro clip costs {credits:kling-v3-pro:5} credits, and 10 seconds costs {credits:kling-v3-pro:10}. Try the movement on a cheaper model first, then make the final version on Kling.",
        ],
      },
      {
        heading: "Cheaper and free options",
        paragraphs: [
          "Not every test needs the top model. These are the prices for one clip:",
          "A new account gets {free} free credits once, with no card. They cover one 5 second draft. Each of the other models costs more than that for one clip, so plan on a credit pack, such as {pack:pack-200:credits} credits for ${pack:pack-200:usd} or ₹{pack:pack-200:inr}, which last a year.",
        ],
        bullets: [
          "H3 Max Turbo draft, 480p, 5 seconds: {credits:h3-turbo-480:5} credits.",
          "H3 Max Turbo, 768p, 5 seconds: {credits:h3-turbo-768:5} credits.",
          "LTX-2.3, open source, 1080p with sound, 6 seconds: {credits:ltx-2.3:6} credits.",
          "Gemini Omni Flash, 720p with sound, 5 seconds: {credits:omni-flash:5} credits.",
        ],
      },
      {
        heading: "Pictures that work well",
        paragraphs: [
          "One clear subject gives the model less to guess. Say what should move and what should stay still, and keep to one action per clip. Faces and small details can drift as things move, so check them before you use the clip.",
          "Only use photos you have the right to use. The ToffeePix terms do not allow a real person's face without their clear permission.",
        ],
      },
    ],
    faqs: [
      { q: "Is there a free image to video AI?", a: "ToffeePix gives every new account {free} credits once, with no card. That covers one 5 second draft at 480p, at {credits:h3-turbo-480:5} credits. Kling v3 Pro, LTX-2.3 and Gemini Omni Flash each cost more than that for one clip." },
      { q: "Can I use Kling for image to video?", a: "Yes. Kling v3 Pro is one of the models in ToffeePix Create video. Add your picture, choose Kling v3 Pro in the Model list, and you get a 5 or 10 second clip with sound." },
      { q: "Does it work online?", a: "Yes. ToffeePix runs in your web browser, so there is nothing to install. You upload the picture, make the clip and download it from the same page." },
      { q: "How many pictures can one clip use?", a: "One. Every video model in ToffeePix takes a single picture to start from. For a story told across several pictures, Short films draws a still for each shot and films each one from its still." },
      { q: "Does the video have sound?", a: "Kling v3 Pro, LTX-2.3 and Gemini Omni Flash make sound with the picture. For a clip without it, Add sound in your ToffeePix library lays a voice-over or music over the video, free." },
      { q: "Can I make a person in a photo copy a dance or a walk?", a: "That is a different tool. In ToffeePix, Copy a movement takes the motion from a video and gives it to the person in your picture, for clips of up to 30 seconds." },
    ],
    related: ["ai-video-generator", "kling-ai", "text-to-video-ai", "motion-control-ai", "ai-image-generator"],
  },

  {
    slug: "text-to-video-ai",
    category: "video",
    title: "Text to Video AI, with Sound and Open Source",
    description: "Write a sentence and get a video clip. Text to video AI with LTX-2.3 (open source), Gemini Omni Flash, Kling v3 Pro and quick drafts. Free credits to start.",
    h1: "Text to video AI: from a written idea to a clip",
    answer: "Text to video AI makes a moving clip from words alone. In ToffeePix you write what happens, pick a quality and a model draws every frame, with sound on LTX-2.3, Gemini Omni Flash and Kling v3 Pro. Clips run 5 to 15 seconds. New accounts get {free} free credits, enough for one 5 second draft at 480p.",
    cta: { href: "/create?kind=video", label: "Write your first clip" },
    models: ["ltx-2.3", "omni-flash", "kling-v3-pro", "h3-turbo-768", "h3-turbo-480"],
    steps: [
      { title: "Write the prompt", text: "Open Create video and describe the subject, the place, the light and one camera move." },
      { title: "Improve the wording", text: "Press Improve wording to fill in what is missing. It keeps your details, adds what happens over time, and costs nothing." },
      { title: "Choose quality, shape and length", text: "Draft, Standard or Best. Wide, tall or square. Then the seconds, and one or two clips." },
      { title: "Make it", text: "The button shows the credits first. The finished clip lands in your library, ready to download or edit." },
    ],
    sections: [
      {
        heading: "How text to video AI turns words into a clip",
        paragraphs: [
          "The model reads your prompt and draws every frame. It does best with one subject, one action and one camera move. Name the place and the light, and say what changes from the start of the clip to the end.",
          "Try something like: a fisherman pulls a net onto a wooden boat at dawn, mist on the water, the camera slowly rises. That gives the model a scene, a movement and a mood without asking it to tell a whole story in five seconds.",
          "If you are not sure how to start, write a few rough words and press Improve wording. It rewrites them as one prompt of under 90 words and leaves out artist names.",
        ],
      },
      {
        heading: "The models, and which to pick",
        paragraphs: [
          "Leave the model on Choose for me and ToffeePix picks one that fits your quality, shape and length. Or choose by name:",
          "Each of them can also start from a picture, so the same prompt works for image to video. Test an idea on the draft model, then make the version you keep on a model with sound.",
        ],
        bullets: [
          "H3 Max Turbo, draft: 480p, 5 or 10 seconds. For testing an idea cheaply.",
          "H3 Max Turbo: 768p, 5 or 10 seconds. Good value.",
          "LTX-2.3: open source, 1080p with sound, 6, 8 or 10 seconds.",
          "Gemini Omni Flash, from Google: 720p with sound, up to 15 seconds.",
          "Kling v3 Pro, from Kuaishou: cinematic, with sound, 5 or 10 seconds.",
        ],
      },
      {
        heading: "Open source text to video: LTX-2.3",
        paragraphs: [
          "LTX-2.3 is an open source model from Lightricks. In ToffeePix it makes 1080p clips with sound, 6, 8 or 10 seconds long, in wide or tall shapes. You do not need a graphics card or any set-up, because it runs on our side and you use it in the browser.",
          "When two models are equally good for what you asked, Choose for me prefers the open source one. A 6 second LTX-2.3 clip costs {credits:ltx-2.3:6} credits, and 10 seconds costs {credits:ltx-2.3:10}.",
        ],
      },
      {
        heading: "Price, and what is free",
        paragraphs: [
          "Every new account gets {free} free credits once, with no card. A 5 second draft at 480p costs {credits:h3-turbo-480:5} credits, so the free credits buy one. A 5 second clip on Gemini Omni Flash costs {credits:omni-flash:5}, and on Kling v3 Pro {credits:kling-v3-pro:5}, both more than the free credits.",
          "For more, the Creator plan gives {plan:creator:credits} credits for one month, for ${plan:creator:usd} or ₹{plan:creator:inr}. If a clip fails, every credit comes back by itself.",
        ],
      },
    ],
    faqs: [
      { q: "Is there a free text to video AI?", a: "ToffeePix gives every new account {free} credits once, with no card. That buys one 5 second draft at 480p, which costs {credits:h3-turbo-480:5} credits. The models with sound cost more than that for one clip." },
      { q: "Is there an open source text to video AI?", a: "Yes. LTX-2.3, from Lightricks, is open source, and ToffeePix runs it for you at 1080p with sound. A 6 second clip costs {credits:ltx-2.3:6} credits." },
      { q: "Can I use text to video AI online?", a: "Yes. ToffeePix works in your web browser, with nothing to install and no graphics card needed. You write the prompt, make the clip and download it from the same page." },
      { q: "How long is a text to video clip?", a: "In ToffeePix a clip runs 5 to 15 seconds, depending on the model. Gemini Omni Flash goes up to 15 seconds. For a longer piece with several shots, Short films plans and joins a 15, 30 or 60 second film." },
      { q: "Why does the clip not match my words exactly?", a: "Video models read a prompt as a guide, not a script, and the more you ask for in one clip, the more they leave out. Keep to one action and one camera move, and make two clips at once to compare." },
      { q: "Can I turn a script into a video?", a: "Yes. Paste the script into ToffeePix Short films and it writes a shot list, keeping your words for the spoken lines. Each shot is then drawn, filmed and voiced, and the film is joined for free." },
    ],
    related: ["ai-video-generator", "ltx-2", "image-to-video-ai", "ai-short-film-generator", "ai-video-cost"],
  },

  {
    slug: "motion-control-ai",
    category: "video",
    title: "Motion Control AI: Motion Transfer to a Photo",
    description: "AI motion transfer: film a movement once, then give it to the person in any picture. With DreamActor v2 or Kling v3 motion control, priced by the second.",
    h1: "Motion control AI: transfer a movement from a video to a picture",
    answer: "Motion control AI, also called AI motion transfer, takes the movement from one video and gives it to the person in a picture. In ToffeePix, open Copy a movement, choose the picture, choose a clip of up to 30 seconds, and pick Quick or Closer match. The price follows the clip's length: {credits:motion-lite:5} credits for 5 seconds on Quick.",
    cta: { href: "/motion", label: "Copy a movement" },
    models: ["motion-lite", "motion-best"],
    steps: [
      { title: "Choose who moves", text: "Upload a picture or take one from your library. It needs one person, with the whole body in view." },
      { title: "Choose the movement", text: "Pick a video from your library or upload an MP4, MOV or WebM. Up to 30 seconds, one person, whole body in view." },
      { title: "Pick Quick or Closer match", text: "Quick uses DreamActor v2. Closer match uses Kling v3 motion control and follows the original movement more closely." },
      { title: "Confirm and make it", text: "Tick that you have the right to use both the person and the video. Check the price, then press Make the video." },
    ],
    sections: [
      {
        heading: "What motion control AI does",
        paragraphs: [
          "A motion control model splits the job in two. The movement comes from a video: a walk, a wave, a dance. The look comes from a picture: the face, the clothes, the style. The result is a new video of the person in your picture moving the way the person in the video did.",
          "That means you can film yourself once on a phone and give the same movement to anyone you have drawn, including a character you made in ToffeePix. The movement clip stays in your library, so you can use it again.",
        ],
      },
      {
        heading: "Motion transfer or motion control: is there a difference?",
        paragraphs: [
          "For this job, both names mean the same thing. Motion transfer describes the result: the movement is transferred from a video to a picture. Motion control is the name Kling gives its own model for it. ToffeePix calls the tool Copy a movement, because that is what you do with it.",
          "Elsewhere, motion control can also mean steering the camera, which is a different job. For that, open the video studio and say in your own words how the camera should move.",
        ],
      },
      {
        heading: "Quick or closer match",
        paragraphs: [
          "Quick uses DreamActor v2, from ByteDance. It is the cheaper choice and is good for trying a movement out. Closer match uses Kling v3 motion control, from Kuaishou, which follows the original more faithfully. With Closer match, a short note such as she smiles at the end is passed on to the model.",
          "Both are priced by the length of the movement clip, rounded up to whole seconds:",
        ],
        bullets: [
          "Quick, 5 seconds: {credits:motion-lite:5} credits. 10 seconds: {credits:motion-lite:10}.",
          "Closer match, 5 seconds: {credits:motion-best:5} credits. 10 seconds: {credits:motion-best:10}.",
        ],
      },
      {
        heading: "Is motion control AI free to try?",
        paragraphs: [
          "Every new account gets {free} free credits once, with no card. A 3 second movement on Quick costs {credits:motion-lite:3} credits, so the free credits cover a short test. Five seconds on Quick costs {credits:motion-lite:5}, which is more than the free credits.",
          "Because the price follows the clip, trimming the movement video before you upload it is the simplest way to spend less. If a job fails, every credit comes back by itself.",
        ],
      },
      {
        heading: "Getting a clean result",
        paragraphs: [
          "The rule that matters most is the same for both sides: one person, with the whole body in view, in the picture and in the video. A cropped body or a second person gives the model too much to guess.",
          "You must also confirm that you have the right to use both the person in the picture and the video. The ToffeePix terms do not allow a real person's face without their clear permission.",
        ],
      },
    ],
    faqs: [
      { q: "What is AI motion transfer?", a: "AI motion transfer takes the movement from a video and gives it to a person in a picture, so the person in the picture moves the same way. The face, clothes and style come from the picture. In ToffeePix the tool is called Copy a movement." },
      { q: "How do I transfer motion from a video to a photo?", a: "Open Copy a movement, choose the photo, then choose a video of the movement, up to 30 seconds long. Pick Quick or Closer match, confirm you have the right to use both, check the price and press Make the video." },
      { q: "Is there a free motion control AI?", a: "ToffeePix gives every new account {free} credits once, with no card. A 3 second movement on Quick costs {credits:motion-lite:3} credits, so a short test is covered. Longer clips need a plan or a credit pack." },
      { q: "What is a motion control AI video generator?", a: "It makes a new video by copying the movement from one clip onto the person in a picture. In ToffeePix this is Copy a movement, which uses DreamActor v2 or Kling v3 motion control." },
      { q: "How long can the movement clip be?", a: "Up to 30 seconds in ToffeePix. The price is worked out from the clip's length, so a shorter clip costs less." },
      { q: "Can it copy a dance?", a: "Yes. Film yourself walking, waving or dancing, then give that movement to the person in your picture. Keep one person in frame with the whole body in view, in both the video and the picture." },
      { q: "Can I use a drawing or a made-up character?", a: "Yes, as long as the picture shows one person with the whole body in view. A character or picture you made in ToffeePix works, and any picture in your library has a Copy a movement option under Edit." },
      { q: "What is the difference between Quick and Closer match?", a: "Quick uses DreamActor v2 and costs less. Closer match uses Kling v3 motion control, follows the original movement more closely and costs more per second." },
      { q: "Does the new video keep the sound of the movement clip?", a: "With Closer match, ToffeePix asks the model to keep the original sound from your movement clip. For a voice-over or music instead, Add sound in your library lays it over the finished video, free." },
    ],
    related: ["image-to-video-ai", "consistent-character-ai", "ai-lip-sync", "ai-video-generator", "kling-ai"],
  },

  {
    slug: "ai-lip-sync",
    category: "video",
    title: "AI Lip Sync: Match the Mouth to a Voice",
    description: "Make the mouth in a video match a voice-over or your own recording. AI lip sync for clips up to 60 seconds, priced by the second, with the cost shown first.",
    h1: "AI lip sync: make the lips match the voice",
    answer: "AI lip sync moves the mouth in a video so it matches a voice recording. In ToffeePix, open a video in your library, choose Edit, then Match lips to a voice, and pick a voice-over or an MP3 or WAV file. It works with clips and voices of up to 60 seconds, and 5 seconds costs {credits:lip-sync:5} credits.",
    cta: { href: "/library", label: "Open your library" },
    models: ["lip-sync"],
    steps: [
      { title: "Start from a video with a face", text: "Use a clip from your library, or press Upload in Library to add your own MP4, MOV or WebM. If you only have a photo, turn it into a video first in Create video." },
      { title: "Choose Edit, then Match lips to a voice", text: "Open the clip in your library, press Edit and pick Match lips to a voice." },
      { title: "Choose the voice", text: "Pick a voice-over from your library, upload an MP3 or WAV, or make one first in Voice-over." },
      { title: "Confirm and make it", text: "Tick that you have the right to use this face and voice, check the price, and press Make it." },
    ],
    sections: [
      {
        heading: "How AI lip sync works in ToffeePix",
        paragraphs: [
          "The tool uses VEED lip sync. It reads the recording and moves the mouth in your video to fit the words. The rest of the picture is left to the video you gave it.",
          "One face, turned towards the camera, works best. Side views, a hand over the mouth or several people talking give the model more to guess.",
          "The result is a new version. Your first video stays as it was, and both are kept together under Versions.",
        ],
      },
      {
        heading: "An AI lip sync video generator, start to finish",
        paragraphs: [
          "You do not need to film anyone. You can build a talking clip from nothing inside ToffeePix:",
          "Each step shows its price before you start, and if one fails, its credits come back. Voice-over is priced by the length of the script, so a short line costs little.",
        ],
        bullets: [
          "Make a picture of the presenter, or save one as a character to use again.",
          "Turn it into a short video in Create video, with the person facing the camera.",
          "Write the script in Voice-over and choose a voice.",
          "Open the video, choose Match lips to a voice and pick that voice-over.",
        ],
      },
      {
        heading: "Length and price",
        paragraphs: [
          "Lip sync is priced by the second, using whichever is longer, the video or the voice, rounded up to whole seconds. Both can be up to 60 seconds, and the video file up to 50 MB.",
          "Five seconds costs {credits:lip-sync:5} credits, 10 seconds costs {credits:lip-sync:10} and 30 seconds costs {credits:lip-sync:30}. Every new account gets {free} free credits once, with no card. They cover a 2 second test, at {credits:lip-sync:2} credits, but not a 5 second clip. If a job fails, every credit comes back by itself.",
        ],
      },
      {
        heading: "Consent comes first",
        paragraphs: [
          "Before it starts, you confirm that you have the right to use this person's face and voice. The ToffeePix terms do not allow a real person's face or voice without their clear permission.",
          "Be open that the result was made with AI, and follow any rule where you live that says you must label it.",
        ],
      },
    ],
    faqs: [
      { q: "Is there a free AI lip sync?", a: "ToffeePix gives every new account {free} credits once, with no card. That covers a 2 second lip sync test at {credits:lip-sync:2} credits. A 5 second clip costs {credits:lip-sync:5} credits, more than the free credits." },
      { q: "Can I lip sync a photo?", a: "Not directly, because the tool works on video. In ToffeePix, turn the photo into a short clip in Create video first, then use Match lips to a voice on that clip." },
      { q: "Can I use my own voice recording?", a: "Yes. When ToffeePix asks you to choose a voice, you can upload an MP3 or WAV file. Only upload recordings you have the right to use." },
      { q: "Does AI lip sync work online?", a: "Yes. ToffeePix runs in your browser, so there is nothing to install. You choose the video and the voice, and the new version appears in your library." },
      { q: "How long can the video and the voice be?", a: "Up to 60 seconds each. ToffeePix prices the job by whichever is longer, the video or the voice, rounded up to whole seconds." },
      { q: "Can I make an AI character talk?", a: "Yes. Make a picture of the character in ToffeePix, turn it into a short video facing the camera, then use Match lips to a voice with a voice-over. You still confirm that you have the right to use the face and the voice." },
      { q: "Which model does the lip sync?", a: "ToffeePix uses VEED lip sync. It takes your video and the recording and returns a new version with the mouth moved to fit the words." },
    ],
    related: ["ai-voice-generator", "image-to-video-ai", "consistent-character-ai", "ai-video-editor", "motion-control-ai"],
  },

  {
    slug: "ai-video-upscaler",
    category: "video",
    title: "AI Video Upscaler: Sharper, in Full HD",
    description: "Bring a soft or low-resolution clip up to full HD with the AI video upscaler. Works on clips up to 60 seconds, priced by the second, cost shown first.",
    h1: "AI video upscaler: bring a clip up to full HD",
    answer: "An AI video upscaler rebuilds a clip at a higher resolution so it looks sharper. ToffeePix uses the ByteDance upscaler to bring a clip up to full HD, which is 1080p, not 4K. Open a video in your library, choose Edit, then Sharper. Clips of up to 60 seconds work, and 10 seconds costs {credits:video-upscale:10} credits.",
    cta: { href: "/library", label: "Open your library" },
    models: ["video-upscale"],
    steps: [
      { title: "Open the clip", text: "Find the clip in your library: one you made in Create video, or your own, added with Upload in Library." },
      { title: "Choose Edit, then Sharper", text: "Sharper brings the clip up to full HD. There is nothing else to set and no prompt to write." },
      { title: "Check the price", text: "The price follows the clip's length and shows before you start. Then press Make it." },
      { title: "Download the new version", text: "The sharper clip appears as a new version. Your first one stays as it was." },
    ],
    sections: [
      {
        heading: "What the AI video upscaler does",
        paragraphs: [
          "The upscaler looks at each frame and rebuilds it at a higher resolution, filling in detail so edges and textures look cleaner. It is set to deliver full HD at 30 frames a second.",
          "It cannot bring back what was never there. A face that is a blur of a few pixels will come back sharper, but the model has to invent the detail, so check faces and words before you use the result.",
          "There is nothing to set. You do not write a prompt or choose a size: Sharper takes the clip as it is and saves the full HD result as a new version, next to the first one.",
        ],
      },
      {
        heading: "Full HD, not 4K",
        paragraphs: [
          "This upscaler brings clips up to full HD, which is 1080p. It does not make 4K, and we would rather say so plainly. For most phones, social feeds and web pages, full HD is what gets shown anyway.",
          "If you already have a 1080p clip, upscaling it will not add much. It is most useful on 480p drafts and other small clips, where the step up to full HD is biggest.",
        ],
      },
      {
        heading: "Draft first, sharpen the one you keep",
        paragraphs: [
          "A good way to spend less is to try ideas as cheap 480p drafts, then upscale only the clip you like. A 5 second draft costs {credits:h3-turbo-480:5} credits, and sharpening those 5 seconds costs {credits:video-upscale:5}.",
          "It also helps with clips made by Make it longer or Change the shape, before you join them into a film.",
        ],
      },
      {
        heading: "Clips worth sharpening",
        paragraphs: [
          "Sharper works on any video in your library of up to 60 seconds, whichever model made it, including the 768p clips from H3 Max Turbo.",
          "Clips from Copy a movement, Match lips to a voice and Make it longer can be sharpened the same way, as long as they are 60 seconds or shorter. Each one keeps its earlier versions, so you can always go back.",
        ],
      },
      {
        heading: "Price, free credits and limits",
        paragraphs: [
          "The upscaler is priced by the clip's length, rounded up to whole seconds:",
          "Every new account gets {free} free credits once, with no card, which is enough to sharpen a 20 second clip. If a job fails, every credit comes back by itself.",
        ],
        bullets: [
          "5 seconds: {credits:video-upscale:5} credits.",
          "10 seconds: {credits:video-upscale:10} credits.",
          "20 seconds: {credits:video-upscale:20} credits.",
          "60 seconds, the longest it takes: {credits:video-upscale:60} credits.",
          "Video files of up to 50 MB.",
        ],
      },
    ],
    faqs: [
      { q: "Is there a free AI video upscaler?", a: "ToffeePix gives every new account {free} credits once, with no card. Sharpening a 20 second clip costs {credits:video-upscale:20} credits, so the free credits cover it. Longer clips need a plan or a credit pack." },
      { q: "Can the AI video upscaler make 4K?", a: "No. The ToffeePix upscaler brings clips up to full HD, which is 1080p. It does not make 4K video." },
      { q: "Does it work online?", a: "Yes. ToffeePix runs in your browser, so there is nothing to install. Open the clip in your library, choose Edit, then Sharper." },
      { q: "How long can my video be?", a: "Up to 60 seconds, and the file can be up to 50 MB. ToffeePix prices it by the second, so a 10 second clip costs {credits:video-upscale:10} credits." },
      { q: "Will it fix a blurry video?", a: "It makes a soft clip look sharper, but it cannot bring back detail that was never recorded. The model invents fine detail, so check faces and any words in the picture." },
      { q: "Can I upscale a picture instead?", a: "Yes, with a different tool. Pictures in your ToffeePix library have their own upscaler, which makes them twice the size. Sharper is the one for video." },
      { q: "Does it change the frame rate?", a: "The ToffeePix upscaler is set to deliver full HD at 30 frames a second. Your first clip is kept as it was, so you can compare the two." },
    ],
    related: ["ai-video-editor", "ai-image-upscaler", "ai-video-extender", "ai-video-generator", "ai-video-cost"],
  },

  {
    slug: "ai-caption-generator",
    category: "video",
    title: "AI Caption Generator: Auto Subtitles on Video",
    description: "Add captions to a video automatically: the AI hears the speech and writes it onto the clip, in the language spoken. Clips up to 2 minutes, price shown first.",
    h1: "AI caption generator: add subtitles to a video automatically",
    answer: "An AI caption generator listens to the speech in a video and writes the words onto it, timed to when they are said. In ToffeePix, open a clip in your library, choose Edit, then Add captions. It hears the language by itself, works on clips of up to 2 minutes, and a 60 second clip costs {credits:captions:60} credits.",
    cta: { href: "/library", label: "Open your library" },
    models: ["captions"],
    steps: [
      { title: "Open the clip", text: "Find the video in your library: one you made in ToffeePix, or your own, added with Upload in Library. It needs sound with someone speaking." },
      { title: "Choose Edit, then Add captions", text: "There is nothing to write and nothing to set. The speech is turned into words and the language is worked out for you." },
      { title: "Check the price", text: "The price follows the clip's length and shows before you start. Then press Make it." },
      { title: "Download the captioned version", text: "The captioned clip appears as a new version, ready for Reels, Shorts or a post. Your first one stays as it was." },
    ],
    sections: [
      {
        heading: "How the captions are made",
        paragraphs: [
          "Two things happen. First, the sound of your clip goes to ElevenLabs Scribe, a speech-to-text model, which writes down every word with the moment it was said. Then the ToffeePix server writes those words onto the video itself, a few at a time, so each caption appears as it is spoken and leaves when the next one starts.",
          "Captions are short on purpose. A new one starts at each pause and at the end of each sentence, and none runs longer than about 32 letters or 3 seconds, so they can be read at a glance on a phone. Each one stays on screen for at least most of a second, so a quick word does not flash past.",
          "The words are white and bold on a dark, see-through plate, which stays readable over bright and busy footage. On a tall video they sit a little higher than the bottom, clear of the buttons and text that Reels and Shorts lay over the lower part of the screen. On a wide video they sit near the bottom, where people expect subtitles.",
        ],
      },
      {
        heading: "Languages, including Hindi",
        paragraphs: [
          "You do not choose a language. The model hears which language is being spoken and writes the captions in it, in its own script. A video in Hindi gets captions in Devanagari, and English gets English. ToffeePix draws Hindi, Marathi, Tamil, Telugu, Bengali, Gujarati, Kannada, Malayalam, Punjabi, Odia and Arabic script as well as Latin letters.",
          "The captions are in the language spoken. The tool does not translate, so a Hindi clip will not come out with English subtitles. If you need captions in another language, the clip needs a voice in that language first. You can record one, or make one with the voice generator after listening to a short test line, and Match lips to a voice can then fit a face to it.",
          "Speech in two languages at once, as in Hinglish, is written as it is heard. Check the result before you post it, because mixed speech is the hardest for any speech-to-text model.",
        ],
      },
      {
        heading: "Burned in, so they show everywhere",
        paragraphs: [
          "These are open captions: the words become part of the picture. That is what makes them show up on Instagram, YouTube Shorts, WhatsApp and anywhere else a clip is played, whether or not the app supports subtitle files, and with the sound off, which is how most people first see a clip in a feed.",
          "The other side is that they cannot be switched off or edited afterwards. Your first version is always kept, so if a word is wrong you still have the clip without captions. Names, brand names and numbers are the words most worth checking.",
          "Short films work differently. There, each scene's line can be shown as a caption, and the download comes with a subtitles file that YouTube and editing programs can read.",
        ],
      },
      {
        heading: "Price, free credits and limits",
        paragraphs: [
          "Add captions is priced by the clip's length, rounded up to whole seconds:",
          "Every new account gets {free} free credits once, with no card, which is enough to caption several clips. If no speech is heard, or the video has no sound, nothing is added and every credit comes back by itself.",
        ],
        bullets: [
          "15 seconds: {credits:captions:15} credit.",
          "30 seconds: {credits:captions:30} credits.",
          "60 seconds: {credits:captions:60} credits.",
          "2 minutes, the longest it takes: {credits:captions:120} credits.",
          "Video files of up to 50 MB.",
        ],
      },
      {
        heading: "Getting the cleanest captions",
        paragraphs: [
          "Clear speech gives the best captions. One person talking close to the microphone, with music low or none, comes out almost word for word. Loud music, wind, several people talking over each other and very fast speech all make mistakes more likely.",
          "Caption the final cut. If you plan to make a clip longer, change its shape or sharpen it, do that first and add captions last, so the words are not stretched, cropped or redrawn by a later step.",
        ],
      },
    ],
    faqs: [
      { q: "Is there a free AI caption generator?", a: "ToffeePix gives every new account {free} credits once, with no card. Captioning a 60 second clip costs {credits:captions:60} credits, so the free credits cover several clips. After that, a plan or a credit pack." },
      { q: "How do I add subtitles to a video automatically?", a: "Upload the video to your ToffeePix library, open it, choose Edit, then Add captions. The speech is written onto the video, timed to when each word is said, and saved as a new version." },
      { q: "Can it make Hindi captions?", a: "Yes. The language is worked out from the speech, so a Hindi clip gets captions in Hindi, written in Devanagari. It does not translate, so English subtitles on a Hindi video need an English voice." },
      { q: "Can I change the font, colour or position?", a: "Not yet. Captions are white and bold on a dark plate, near the bottom of wide videos and a little higher on tall ones, so the Reels and Shorts buttons do not cover them." },
      { q: "Can I download an SRT file?", a: "Not from Add captions, which writes the words onto the picture. Short films in ToffeePix come with a subtitles file in SRT format when you download the film." },
      { q: "How long can my video be?", a: "Up to 2 minutes, and the file can be up to 50 MB. ToffeePix prices it by the second, so a 30 second clip costs {credits:captions:30} credits." },
      { q: "What if the captions get a word wrong?", a: "Your first version is kept, so you can go back to the clip without captions. Speech-to-text is very good on clear speech but can miss names and numbers, so check those before you post." },
      { q: "Will it caption music lyrics?", a: "It writes down words it can hear clearly, so sung lines may come out, but music under speech makes mistakes more likely. It is made for talking." },
    ],
    related: ["ai-video-editor", "ai-lip-sync", "ai-voice-generator", "ai-short-film-generator", "ai-video-upscaler"],
  },

  {
    slug: "ai-video-extender",
    category: "video",
    title: "AI Video Extender: Make a Clip Longer",
    description: "Add 5 or 10 seconds to a clip and say what happens next. The AI video extender works on clips up to 60 seconds, with the price shown before you start.",
    h1: "AI video extender: carry a clip on",
    answer: "An AI video extender adds new seconds to a clip, carrying on from where it ends. In ToffeePix, open a video in your library, choose Edit, then Make it longer, write what happens next and add 5 or 10 seconds. Five seconds costs {credits:video-extend:5} credits, and every new account starts with {free} free credits.",
    cta: { href: "/library", label: "Open your library" },
    models: ["video-extend"],
    steps: [
      { title: "Open the clip", text: "Find the clip in your library, or add your own with Upload in Library. It can be up to 60 seconds long." },
      { title: "Choose Edit, then Make it longer", text: "This is the extend tool. It asks one question: what happens next?" },
      { title: "Say what happens next", text: "Write the next moment, for example: she turns and walks out of the frame." },
      { title: "Pick 5 or 10 seconds", text: "Choose how much longer, check the price, and press Make it." },
    ],
    sections: [
      {
        heading: "How the AI video extender works",
        paragraphs: [
          "The tool uses H3 Max Turbo extend. It looks at your clip and makes the next 5 or 10 seconds, following what you wrote. The result is a new, longer version, and your first clip stays as it was.",
          "Write one action for the new part, in the same way you would for a new clip. Say what the person or camera does, not the whole rest of the story.",
        ],
      },
      {
        heading: "Longer clips, step by step",
        paragraphs: [
          "You can extend a clip, then extend the result again, as long as the clip you start from is no longer than 60 seconds. Each step adds 5 or 10 seconds.",
          "The further it goes, the more it may drift. Colours, faces and places can change slowly over several extensions, so check each step before you add the next.",
        ],
      },
      {
        heading: "Writing what happens next",
        paragraphs: [
          "Describe the next moment, not the rest of the film. Say who moves and where the camera goes, for example: the dog runs to the gate and stops, the camera stays low.",
          "Keep the place and the light as they are in your clip, so the new part has less to change. If the result drifts, your first clip is still there: try again with fewer changes in your words, or add 5 seconds instead of 10.",
        ],
      },
      {
        heading: "Is the AI video extender free?",
        paragraphs: [
          "The price depends on the seconds you add, not on the length of the clip you start from or the model that made it. Adding 5 seconds costs {credits:video-extend:5} credits, and adding 10 costs {credits:video-extend:10}.",
          "Every new account gets {free} free credits once, with no card, which covers one 5 second extension at today's price. For more, the Creator plan gives {plan:creator:credits} credits for one month, for ${plan:creator:usd} or ₹{plan:creator:inr}. If a job fails, every credit comes back by itself.",
        ],
      },
      {
        heading: "Extend, or make a short film",
        paragraphs: [
          "Extending suits one continuous moment, such as a walk that goes on or a camera that keeps moving. For a story with a change of place or angle, Short films is the better tool. It plans separate shots, makes each one, and joins them with voice and music for free.",
          "After extending, Sharper can bring the longer clip up to full HD, as long as it is still 60 seconds or shorter.",
        ],
      },
    ],
    faqs: [
      { q: "Is there a free AI video extender?", a: "ToffeePix gives every new account {free} credits once, with no card. Adding 5 seconds costs {credits:video-extend:5} credits, so the free credits cover one 5 second extension. Adding 10 seconds costs {credits:video-extend:10}." },
      { q: "Does the AI video extender work online?", a: "Yes. ToffeePix runs in your browser with nothing to install. Open the clip in your library, choose Edit, then Make it longer." },
      { q: "How much can I add at once?", a: "Five or 10 seconds each time. You can extend the longer clip again, as long as the clip you start from is 60 seconds or less." },
      { q: "Can I extend a clip made by Kling or LTX-2.3?", a: "Yes. Make it longer works on any video in your ToffeePix library of up to 60 seconds, whichever model made it. The new part is made by H3 Max Turbo extend at 768p, so it may look a little different from a 1080p clip." },
      { q: "Does a longer clip cost more to extend?", a: "No. ToffeePix prices Make it longer by the seconds you add, 5 or 10, not by the length of the clip you start from." },
      { q: "Will the new part match the old one?", a: "It carries on from your clip, but the further it goes, the more it may drift. Check faces and colours after each extension before you add more." },
      { q: "Is my original clip kept?", a: "Yes. ToffeePix saves the longer clip as a new version and leaves the first one as it was." },
    ],
    related: ["ai-video-editor", "ai-video-upscaler", "ai-video-generator", "ai-short-film-generator"],
  },

  {
    slug: "ai-video-editor",
    category: "video",
    title: "AI Video Editor: Edit a Clip with Words",
    description: "Edit video with a prompt: change the scene, turn wide into tall, add sound and join clips with captions. An AI video editor online, with prices shown first.",
    h1: "AI video editor: change a clip with a prompt",
    answer: "An AI video editor changes a clip from plain instructions instead of a timeline. In ToffeePix, open a video, choose Edit, then Change something, and write what should change, such as make it night, with rain. You can also turn a wide clip into a tall one, add sound for free, and join clips with captions in Short films.",
    cta: { href: "/library", label: "Open your library" },
    models: ["video-edit", "video-reframe", "film-cut", "video-extend", "video-upscale", "lip-sync"],
    steps: [
      { title: "Open a clip", text: "Find the clip in your library and open it. To edit your own footage, press Upload in Library first." },
      { title: "Choose Edit", text: "You see the video tools, including Change something, Make it longer, Change the shape, Sharper and Match lips to a voice." },
      { title: "Say what to change", text: "Write the change in plain words. The movement stays, and the price shows before you start." },
      { title: "Keep the version you like", text: "Each edit makes a new version. Your first clip stays, and every version is kept together." },
    ],
    sections: [
      {
        heading: "Edit video with a prompt",
        paragraphs: [
          "Change something uses FLUX 3 video edit. You say what should change and the movement stays the same. Make it winter, turn it into a pencil drawing, or change the car to red are all the kind of change it is made for.",
          "It works on clips of up to 15 seconds, and the sound may change too. A 5 second clip costs {credits:video-edit:5} credits and a 15 second clip {credits:video-edit:15}. Each edit is saved as a new version, so the clip you started with is never lost. The {free} free credits on a new account cover a 5 second edit.",
        ],
      },
      {
        heading: "Turn wide into tall, or tall into wide",
        paragraphs: [
          "Change the shape uses H3 Max reframe. Pick tall 9:16, wide 16:9, square 1:1 or classic 4:3, and the model fills in the new edges.",
          "The new edges are invented, so check them before you post. It works on clips of up to 15 seconds, and 5 seconds costs {credits:video-reframe:5} credits, which is more than the free credits.",
        ],
      },
      {
        heading: "Join clips, sound and captions, free",
        paragraphs: [
          "Putting pieces together costs nothing. In Short films, Put the film together joins every shot with its voice, the music and captions of the spoken lines, then you download the film.",
          "For a single clip, Add sound in your library lays a voice-over or music over the video, and you can keep the clip's own sound under it. In Workflows, a Join into a film step puts clips, voice and music in one video, also free.",
        ],
      },
      {
        heading: "The rest of the AI video editor",
        paragraphs: [
          "The same Edit list has more tools for whole clips:",
          "ToffeePix edits whole clips by instruction. It is not a frame-by-frame timeline, so for fine trims you may still want a desktop editor.",
        ],
        bullets: [
          "Make it longer adds 5 or 10 seconds and asks what happens next.",
          "Sharper brings a clip of up to 60 seconds up to full HD.",
          "Match lips to a voice moves the mouth to fit a recording.",
          "Make a 3D move real turns a plain 3D camera move into film.",
        ],
      },
    ],
    faqs: [
      { q: "Is there a free AI video editor?", a: "In ToffeePix, joining clips in Short films and adding sound to a video are free. Every new account also gets {free} credits once, with no card, which covers a 5 second edit by words at {credits:video-edit:5} credits." },
      { q: "Can I edit a video with a prompt?", a: "Yes. Open the clip in ToffeePix, choose Edit, then Change something, and write the change, such as make it night, with rain. The movement stays the same, and clips can be up to 15 seconds." },
      { q: "Can I edit my own video?", a: "Yes. In Library, press Upload and add an MP4, MOV or WebM of up to 80 MB. It is checked, then saved under Uploads, and every edit tool can open it, within each tool's length limit. Only upload footage you have the right to use." },
      { q: "Does the AI video editor work online?", a: "Yes. ToffeePix runs in your browser, so there is nothing to install. Your clips, edits and versions all stay in your library." },
      { q: "Can I turn a wide video into a vertical one?", a: "Yes. Change the shape in ToffeePix turns a wide clip into a tall 9:16 one, or the other way round, and fills in the new edges. It works on clips of up to 15 seconds." },
      { q: "Can I add captions?", a: "Yes, two ways. For any clip of up to 2 minutes, open it in ToffeePix, choose Edit, then Add captions: the speech is turned into words and written onto the video. Short films also show the spoken lines as captions, and you can turn them off in the film's settings." },
      { q: "Can I trim or cut a clip?", a: "Not frame by frame. ToffeePix edits whole clips by instruction, and Short films lets you reorder shots or leave some out before it joins them for free. For a fine trim, a desktop editor is still the better tool." },
      { q: "Does editing a clip change its sound?", a: "It can. Change something works on the whole clip, and the sound may change too. To put your own voice or music on it afterwards, Add sound in ToffeePix lays it over the video, free." },
    ],
    related: ["ai-video-extender", "ai-video-upscaler", "ai-lip-sync", "ai-short-film-generator", "ai-image-editor"],
  },

  {
    slug: "ai-short-film-generator",
    category: "video",
    title: "AI Short Film Generator and Storyboard",
    description: "An AI short film generator: an idea or script becomes a shot list, storyboard stills, clips, voice and music, joined for free. Every shot is priced first.",
    h1: "AI short film generator: from idea to finished film",
    answer: "An AI short film generator turns an idea or a script into a planned, finished film. In ToffeePix, describe the film and pick a style, shape and length, and you get a shot list for free. Then draw a storyboard still for each shot, film each clip from its still, record the lines and music, and put it together for free.",
    cta: { href: "/film", label: "Plan a film" },
    models: ["h3-turbo-480", "h3-turbo-768", "ltx-2.3", "omni-flash", "kling-v3-pro", "film-cut"],
    steps: [
      { title: "Describe the film", text: "Write the idea or paste a script. Choose a style, a shape, a length of 15, 30 or 60 seconds, a narrator and a quality." },
      { title: "Read and change the shot list", text: "Planning is free. Edit any shot's words, camera, light and spoken line, move shots around, copy them or leave them out." },
      { title: "Draw, then film", text: "Draw a still for each shot, then film each clip from its still. Record the lines and make the music. Every button shows its price." },
      { title: "Put it together, free", text: "Join every shot with the voice, music and captions, then download the film." },
    ],
    sections: [
      {
        heading: "How the AI short film generator plans a film",
        paragraphs: [
          "You write what the film is about, from one line to a full script. ToffeePix plans about one shot for every 5 seconds, up to 12 shots, each 5 or 10 seconds long. It gives the film a small beginning, middle and end, and keeps places, people and light the same from shot to shot.",
          "If you paste a script, your words are kept for the spoken lines. Each shot lists the place and time, what we see, the camera, the light and the line, and you can change any of it before you spend a credit.",
        ],
      },
      {
        heading: "A storyboard generator AI, built in",
        paragraphs: [
          "The first step is the storyboard: one still for every shot. Stills are cheap, so you can draw a shot again until it looks right, and then choose which try to use.",
          "Each clip is then filmed from its still, so the finished film looks like its storyboard. A shot with no clip yet uses its still, which means you can put a rough cut together early and see how it flows.",
        ],
      },
      {
        heading: "Voice, music and captions",
        paragraphs: [
          "Choose a narrator, or nobody speaks. Characters with their own voice can say their own lines. The lines can be spoken in English, Hindi, Marathi, Arabic, French, German, Indonesian, Italian, Portuguese, Spanish or Turkish.",
          "Music is made to fit the film's length, or you can use music you already have. Set it to off, soft, medium or loud. Captions of the spoken lines are on unless you turn them off, and you can keep the sound that came with each clip.",
        ],
      },
      {
        heading: "Styles and characters",
        paragraphs: [
          "Nine house styles set the look, the voice and the music. None of them imitates a living director, a studio or a film:",
          "Add up to four saved characters, and the same faces appear from shot to shot.",
        ],
        bullets: [
          "Documentary, Commercial and Corporate film.",
          "Travel film, Fashion film and Luxury advert.",
          "Thriller, Science fiction and Music video.",
        ],
      },
      {
        heading: "What a short film costs",
        paragraphs: [
          "Planning is free and putting the film together is free. You pay for each still, clip, line and the music, and the call sheet adds up what is left. At Draft quality a still with no characters in it can cost as little as {credits:z-image-turbo} credit, and a 5 second clip costs {credits:h3-turbo-480:5}. At Best, a 5 second Kling v3 Pro clip costs {credits:kling-v3-pro:5}.",
          "The {free} free credits on a new account are enough to plan a film and draw much of its storyboard at Draft quality. Filming every shot needs a plan or a credit pack.",
        ],
      },
    ],
    faqs: [
      { q: "Is there a free AI short film generator?", a: "In ToffeePix, planning a film and putting it together are both free. The stills, clips, voice and music cost credits, and every new account gets {free} free credits once, with no card." },
      { q: "What is a storyboard generator AI?", a: "It draws one picture for each shot of a film so you can see the story before you film it. In ToffeePix Short films, the storyboard is the first step, and each clip is then filmed from its still." },
      { q: "How long can the film be?", a: "You choose 15, 30 or 60 seconds. ToffeePix plans up to 12 shots, each 5 or 10 seconds long, and you can add, copy or leave out shots." },
      { q: "Can I use my own script?", a: "Yes. Paste it into the idea box in ToffeePix Short films. The shot list keeps your words for the spoken lines and never invents facts, prices or names." },
      { q: "Can the same character appear in every shot?", a: "Yes. Add up to four saved characters to a film in ToffeePix, and up to two in any one shot. Their pictures guide every still, so faces stay the same." },
      { q: "Can I download the film?", a: "Yes. Once it is put together, ToffeePix gives you a Download film button for the finished video, and Download everything for all the pieces." },
    ],
    related: ["ai-video-generator", "consistent-character-ai", "ai-voice-generator", "ai-music-generator", "ai-ad-generator"],
  },

  {
    slug: "ai-ad-generator",
    category: "video",
    title: "AI Ad Generator: Copy, Pictures and Video",
    description: "Describe what you sell and get ad copy, a video script, pictures and a video from your facts alone. An AI ad generator that is free to plan.",
    h1: "AI ad generator: a whole campaign from one brief",
    answer: "An AI ad generator writes the adverts and makes the pictures and video to go with them. In ToffeePix, open Campaigns, say what you are selling and the facts to use, and get three ad ideas with copy, a video script and a list of pieces to make. Planning is free, and you approve the price before anything is made.",
    cta: { href: "/marketing", label: "Plan a campaign" },
    models: ["qwen-image", "nano-banana-3", "h3-turbo-768", "ltx-2.3", "kling-v3-pro"],
    steps: [
      { title: "Write the brief", text: "Say what you are selling, with the facts you want in the adverts: price, size, offer, dates. Add your website if you like, and who it is for." },
      { title: "Set the goal and language", text: "Pick a goal, such as launch something new or promote an offer, a language for the copy, a quality and a saved brand." },
      { title: "Read and adjust the plan", text: "Check the copy, the script and the pieces. Change any piece, leave one out, or ask for a change in your own words." },
      { title: "Approve and download", text: "Approve the total and everything is made. Download it all, or turn the copy into editable posts." },
    ],
    sections: [
      {
        heading: "What the AI ad generator gives you",
        paragraphs: [
          "One brief comes back as a full campaign, written for your goal and your audience:",
          "The pieces to make are usually four pictures and one video, in a mix of square, portrait and story shapes. Each piece has a description you can rewrite, a quality and a price.",
        ],
        bullets: [
          "One line on what makes the product worth choosing.",
          "Two or three groups of customers, and what each cares about.",
          "Three ad ideas, each with a hook, a headline, body copy and a call to action, ready to copy.",
          "A 15 to 30 second video script with shots and spoken lines.",
          "A list of every product fact used, to check before you publish.",
        ],
      },
      {
        heading: "Built from your facts, not invented ones",
        paragraphs: [
          "The copy uses only what you give it. If you add a website, ToffeePix reads the page for facts. It is told never to invent prices, specifications, awards, customer numbers, reviews or results, and if a fact is missing it leaves it out.",
          "AI still gets things wrong, so the plan ends with every claim it used, under Check these before you publish. Read that list before anything goes out.",
        ],
      },
      {
        heading: "AI marketing videos and commercials",
        paragraphs: [
          "The campaign's video piece runs 5, 10 or 15 seconds and is made from its own description, which you can rewrite before you approve. You also get the script, ready to film or to use in Short films.",
          "For a longer narrated commercial, Short films has Commercial and Luxury advert styles. It plans the shots, records a voice, makes the music and joins it all with captions for free.",
        ],
      },
      {
        heading: "Price, and what is free",
        paragraphs: [
          "Planning a campaign costs nothing, and so does asking for changes. Nothing is spent until you approve the total. A 5 second video piece costs {credits:h3-turbo-480:5} credits at Draft quality and {credits:kling-v3-pro:5} on Kling v3 Pro at Best.",
          "Every new account gets {free} free credits once, with no card. That covers some pictures at Draft quality, but not a full set with a video at Standard. Leave out a piece or lower its quality to fit what you have, or take the Creator plan: {plan:creator:credits} credits for one month, for ${plan:creator:usd} or ₹{plan:creator:inr}.",
        ],
      },
    ],
    faqs: [
      { q: "Is there a free AI ad generator?", a: "Planning a campaign in ToffeePix is free, including the ad copy, the video script and the list of pieces. Making the pictures and video costs credits, and every new account gets {free} free credits once, with no card." },
      { q: "Can I make an ad from a prompt?", a: "Yes. In ToffeePix Campaigns the brief is your prompt: what you sell, the facts, the goal and the audience. For a single ad clip, you can also write a prompt in Create video." },
      { q: "Can the AI ad generator make video ads?", a: "Yes. A ToffeePix campaign usually includes one video piece of 5, 10 or 15 seconds and a 15 to 30 second script. For a longer narrated advert, use Short films." },
      { q: "What is an AI commercial generator?", a: "It plans and makes a short advert film with AI. In ToffeePix, Short films with the Commercial or Luxury advert style writes the shots, films them, adds a voice and music, and joins them for free." },
      { q: "Will it make up claims about my product?", a: "It is told not to. ToffeePix writes copy only from the facts you give it or from your website, and lists every claim it used so you can check them before you publish." },
      { q: "Which languages can the ad copy be in?", a: "ToffeePix can write campaign copy in English, Hindi, Marathi, Arabic, Spanish, French, German or Portuguese. Choose the language in the brief." },
    ],
    related: ["ai-social-media-post-generator", "ai-product-photography", "ai-short-film-generator", "ai-video-generator", "ai-thumbnail-generator"],
  },
];
