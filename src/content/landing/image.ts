import type { LandingPage } from "@/lib/landing";

/** Search pages for the picture tools. Every price is a token, filled in from the live models and plans. */
export const IMAGE_PAGES: LandingPage[] = [
  {
    slug: "ai-image-generator",
    category: "image",
    title: "AI Image Generator from Text, Free to Start",
    description: "Use the ToffeePix AI image generator to turn a text prompt into a picture. Five models, five shapes, the price shown first and free credits to start.",
    h1: "AI image generator: type a prompt, get a picture",
    answer: "An AI image generator turns a written description into a picture. In ToffeePix you type a prompt of up to 4,000 characters, pick a shape and a quality, and get one to four images from models such as Nano Banana 3, Qwen-Image and Z-Image Turbo. The price shows before you press make, every account starts with {free} free credits once, and a failed picture costs nothing.",
    cta: { href: "/create?kind=image", label: "Make an image" },
    models: ["z-image-turbo", "qwen-image", "nano-banana-3", "nano-banana-2", "nano-banana-3-2k"],
    steps: [
      { title: "Describe the picture", text: "Open Create image and write what you want to see: the subject, the place, the light and the mood. If your words feel thin, press Improve wording and edit what comes back." },
      { title: "Choose shape and quality", text: "Pick Square, Portrait, Story, Wide or Classic. Draft is the cheapest, Standard suits most work and Best gives print-ready detail. Leave the model on Choose for me, or pick one yourself." },
      { title: "Check the price and make it", text: "Choose how many, from one to four. The price shows on the button before you press it. If a picture fails, every credit comes back." },
      { title: "Keep, edit or build on it", text: "Open a result to approve it, download it or press Edit to change one part. You can also turn it into a video or use it to start a new image." },
    ],
    sections: [
      {
        heading: "How the AI image generator in ToffeePix works",
        paragraphs: [
          "You write a prompt and a model draws a new picture from it. ToffeePix puts several image models in one place, so you do not need a separate account for each. Choose for me picks a model that suits the quality you set, or you can pick one by name from the list.",
          "Draft and Standard pictures are about one megapixel, roughly 1024 x 1024 for a square. Best uses Nano Banana 3 at 2K for finer detail. Every picture is saved to your library, where you can search it, approve it or download it later.",
        ],
      },
      {
        heading: "Which model to choose",
        paragraphs: [
          "Each model has its own strengths. The table on this page shows what each one costs per picture, so you can weigh speed and detail against price.",
          "Models marked Open source in the table have licences that allow commercial use. The Nano Banana models are Google's.",
        ],
        bullets: [
          "Z-Image Turbo: fast drafts from an open-source model, the cheapest way to try an idea.",
          "Qwen-Image: an open-source model from Alibaba's Qwen team that handles clear text inside pictures.",
          "Nano Banana 3: accurate with text and edits, and it can follow up to four reference pictures.",
          "Nano Banana 2: good at edits from references, also up to four pictures.",
          "Nano Banana 3, 2K: the Best setting, for print-ready detail.",
        ],
      },
      {
        heading: "Write prompts that work",
        paragraphs: [
          "Say what is in the picture before you say how it looks. A short line about the subject, then the place, the light, the lens or the style, gives the model less to guess. If you need words in the picture, put them in quotation marks and choose Qwen-Image or Nano Banana 3.",
          "To keep one look across many pictures, save it as a Look and pick it in Create image. To keep one face, save a Character and add it, up to two per picture. To start from your own photo, press Add a picture; with a Nano Banana model you can add up to four.",
        ],
      },
      {
        heading: "Free credits, prices and who owns the pictures",
        paragraphs: [
          "Every account starts with {free} free credits once, with no card. A Standard picture with Qwen-Image costs {credits:qwen-image:0} credits and one with Nano Banana 3 costs {credits:nano-banana-3:0} credits. Z-Image Turbo drafts cost less still.",
          "When you need more, a plan is one payment for 30 days and does not renew by itself. Creator is ${plan:creator:usd}, or ₹{plan:creator:inr} in India, for {plan:creator:credits} credits. A pack of {pack:pack-200:credits} credits lasts a year.",
          "As far as the law allows, what you make is yours, including for paid work. Some countries give AI work little or no copyright, and someone else may get a similar result, so check before you publish.",
        ],
      },
    ],
    faqs: [
      { q: "Is the AI image generator free?", a: "Every ToffeePix account starts with {free} free credits once, with no card needed. That covers several pictures, since a Standard picture with Qwen-Image costs {credits:qwen-image:0} credits. After that you can buy a plan for 30 days or a credit pack, and neither renews by itself." },
      { q: "Can I make AI images online with no login?", a: "You can open the studio, try the settings and see every price without an account. To make a picture you need to sign up, because each one is saved to your own library. Your free credits arrive when you do." },
      { q: "How do I generate an image from text?", a: "Open Create image, describe what you want in plain words, choose a shape and press make. Press Improve wording first if you want the prompt filled out. Your pictures appear on the page when they are ready and stay in your library." },
      { q: "Which model is best for words inside a picture?", a: "Qwen-Image and Nano Banana 3 are the two made for clear text. Put the words you want in quotation marks in your prompt. Check the spelling in the result before you use it, since AI lettering can still slip a letter." },
      { q: "Can I use the images commercially?", a: "As far as the law allows, what you make in ToffeePix is yours, including for paid work. The open-source models have licences that allow commercial use. Some countries give AI work little or no copyright, so check before you publish." },
      { q: "What if a picture fails or looks wrong?", a: "If a model fails, every credit comes back to you. A picture that works but is not what you wanted is not refunded, so try a Draft first while you explore an idea. You can also press Edit on any result to change one part." },
    ],
    related: ["ai-image-editor", "ai-thumbnail-generator", "consistent-character-ai", "nano-banana", "qwen-image"],
  },
  {
    slug: "ai-image-editor",
    category: "image",
    title: "AI Image Editor: Change Photos with a Prompt",
    description: "Edit any photo with the ToffeePix AI image editor: change one thing, remove an object, swap the background, relight it or make it bigger. Price shown first.",
    h1: "AI image editor: say what to change and the rest stays",
    answer: "An AI image editor changes a picture from a written instruction instead of brushes and layers. In ToffeePix you open any picture you made or uploaded, press Edit and pick a tool such as Change something, Remove something, New background or Bigger and sharper. You see the price first, the edit arrives as a new version and your original stays as it was.",
    cta: { href: "/create?kind=image", label: "Upload a picture" },
    models: ["nano-banana-3", "nano-banana-2", "object-erase", "background-remove", "upscale"],
    steps: [
      { title: "Bring in your picture", text: "In Create image, press Add a picture, then Upload from this device. JPG, PNG or WebP files up to 20 MB work. The upload is saved to your library under Uploads, and any picture you made in ToffeePix works too." },
      { title: "Open it and press Edit", text: "Find the picture in your library and open it. Press Edit to see every tool for that picture." },
      { title: "Say what should change", text: "Pick a tool and write a short instruction, such as make the jacket dark green. Some tools need no words at all, and Repaint a part asks you to brush over the area first." },
      { title: "Check the price and make it", text: "The price shows before you press Make it. The new version appears beside the first one, which stays untouched, and you can download either." },
    ],
    sections: [
      {
        heading: "What the AI image editor can do",
        paragraphs: [
          "The editor is a set of tools that each do one job. Pick the one that matches what you want, and the app sends your picture to a model suited to it.",
          "There is also Copy a movement, which turns a still picture of a person into a video that moves like the person in another clip.",
        ],
        bullets: [
          "Change something: say what to change and the rest stays.",
          "Repaint a part: brush over one area and say what should be there.",
          "Remove something: name a thing and it goes.",
          "New background: keep the subject and change the place.",
          "Change the light: morning, night, studio or neon.",
          "New style: the same scene made another way, such as watercolour or a pencil sketch.",
          "Another angle: move the camera, from above or low and looking up.",
          "Make it wider or taller: add more picture around the edges.",
          "Bigger and sharper: twice the size, for print.",
          "Cut out: removes the background and saves a PNG with nothing behind it.",
        ],
      },
      {
        heading: "Editing with a prompt",
        paragraphs: [
          "Change something, New background, Change the light, New style and Another angle all work from a few words. Behind them sit models that read pictures as well as text, such as Nano Banana 3, and the app picks one that suits the job. The instruction asks the model to keep everything you did not mention.",
          "Short, concrete instructions work best. Make it winter, add a person reading or swap the cup for a glass are the kind of thing these tools expect. Small details may still shift, so check hands, faces and any words before you use the result.",
        ],
      },
      {
        heading: "When to brush instead of describe",
        paragraphs: [
          "Repaint a part uses FLUX.1 Fill from Black Forest Labs. You brush over the area that should change, with a brush size you can set and an Undo button, then say what should be there instead. Only that part changes.",
          "Brush a little past the edges for a clean join. The price of Repaint a part grows with the size of the picture and, as with every tool, it is shown before you start.",
        ],
      },
      {
        heading: "Versions, prices and your originals",
        paragraphs: [
          "Every edit makes a new file. The first one stays, and the picture's Versions list lets you go back to any earlier state, so nothing is overwritten.",
          "Some tools cost the same for any picture: Remove something is {credits:object-erase:0} credits, Cut out is {credits:background-remove:0} credits and Bigger and sharper is {credits:upscale:0} credits. Prompt edits are priced by the model chosen. If an edit fails, every credit comes back.",
        ],
      },
    ],
    faqs: [
      { q: "Is there a free AI image editor online?", a: "ToffeePix runs in your browser, and every account starts with {free} free credits once, with no card. You can spend them on any tool, such as Cut out at {credits:background-remove:0} credits. When they run out, a plan or a credit pack tops you up." },
      { q: "Can I edit photos without signing up?", a: "You can look around the studio and see every tool and price without an account. To upload a photo or make an edit you need to sign up, because your files are kept in your own library." },
      { q: "How do I edit an image with a prompt?", a: "Open the picture, press Edit and choose Change something. Write what should change in one short sentence, check the price and press Make it. The model is asked to keep the rest of the picture as it was." },
      { q: "Will the editor change parts I did not ask for?", a: "It tries not to, but small details such as hands, faces and lettering can shift with prompt edits, so check them. For a change to one area only, use Repaint a part and brush over that area." },
      { q: "Which files can I upload?", a: "JPG, PNG and WebP images up to 20 MB, at least 200 pixels on each side. Uploads are saved to your library under Uploads, ready to open and edit." },
      { q: "Can I use edited pictures commercially?", a: "As far as the law allows, what you make is yours, including for paid work, and what you upload stays yours. Some countries give AI work little or no copyright. Check every edit before you publish it." },
    ],
    related: ["ai-background-remover", "remove-object-from-image", "ai-image-upscaler", "ai-image-extender", "ai-image-generator"],
  },
  {
    slug: "ai-background-remover",
    category: "image",
    title: "AI Background Remover for Clean PNG Cutouts",
    description: "Remove the background from a photo with the ToffeePix AI background remover. Get a PNG with nothing behind the subject, or put it somewhere new.",
    h1: "AI background remover: cut out the subject, keep the edges",
    answer: "An AI background remover finds the subject of a photo and takes away everything behind it. In ToffeePix you open a picture, press Edit and choose Cut out. It costs {credits:background-remove:0} credits, needs no prompt and saves a PNG with nothing behind the subject. To place the subject somewhere else instead, New background swaps the scene in one step.",
    cta: { href: "/create?kind=image", label: "Upload a picture" },
    models: ["background-remove", "nano-banana-3", "nano-banana-2"],
    steps: [
      { title: "Bring in your photo", text: "In Create image, press Add a picture, then Upload from this device. JPG, PNG or WebP up to 20 MB. It is saved to your library under Uploads." },
      { title: "Open it and press Edit", text: "Open the photo from your library and press Edit to see the tools." },
      { title: "Choose Cut out", text: "No words needed. The price, {credits:background-remove:0} credits, shows before you press Make it." },
      { title: "Download the PNG", text: "The cut-out is saved as a new version. Open it and press Download. Your first photo stays in the library too." },
    ],
    sections: [
      {
        heading: "How the AI background remover works",
        paragraphs: [
          "Cut out sends your picture to a model built only for background removal. It looks for the main subject, keeps it and clears everything else. You do not write a prompt, so there is nothing to get wrong.",
          "The file comes back as a PNG with nothing behind the subject, ready to place on a page, a slide or another picture. It is kept as a new version, and the original stays in your library.",
        ],
      },
      {
        heading: "Cut out or New background",
        paragraphs: [
          "Cut out is for when you want the subject on its own. New background is for when you want it somewhere else. You write where it should be, such as on a marble counter by a window, and the model keeps the subject in the same place and at the same size while it builds the new scene around it.",
          "New background also matches the light and shadows so the result reads as one photograph. It uses a model that reads pictures, such as Nano Banana 3, so its price is that model's price, shown before you start. The tool suggests ideas like these:",
        ],
        bullets: [
          "Plain white, soft shadow, for a shop listing.",
          "A quiet beach at sunset.",
          "A busy Mumbai street at night.",
        ],
      },
      {
        heading: "Getting clean edges",
        paragraphs: [
          "Start with a sharp photo where the subject stands clear of what is behind it. Fine hair and glass are the hardest edges for any remover, so zoom in and check them before you use the result.",
          "If the photo is small, run Bigger and sharper first to double its size, then cut it out. A larger picture gives the model more to work with at the edge.",
        ],
      },
      {
        heading: "Price, file types and what happens if it fails",
        paragraphs: [
          "Cut out costs {credits:background-remove:0} credits whatever the size of the picture. Every account starts with {free} free credits once, with no card. If the cut-out fails, every credit comes back.",
          "Uploads can be JPG, PNG or WebP up to 20 MB. For products, the Products studio can also photograph your item in ten ready-made scenes, from plain white to studio drama, without a cut-out step.",
        ],
      },
    ],
    faqs: [
      { q: "Is the AI background remover free?", a: "Every ToffeePix account starts with {free} free credits once, with no card, and a cut-out costs {credits:background-remove:0} credits. That is enough to try it on several photos. After that you can buy a plan or a credit pack." },
      { q: "Does it work on high quality and HD photos?", a: "Yes, you can upload JPG, PNG or WebP files up to 20 MB. The cut-out is made from the picture you give it, so a sharp, well-lit photo gives the cleanest edge. Check fine hair and glass closely, since they are the hardest parts." },
      { q: "Can I remove a background without signing up?", a: "You can see the tools and prices without an account. To upload a photo and make a cut-out you need to sign up, because the files are kept in your own library." },
      { q: "What file do I get?", a: "A PNG with nothing behind the subject, saved as a new version next to your original. Open it and press Download to save it to your device." },
      { q: "Can I put a new background behind the subject?", a: "Yes. Choose New background instead of Cut out and write where the subject should be. The model keeps the subject in the same place and size and matches the light, and the price shows before you start." },
      { q: "Can I remove the background from many photos at once?", a: "Cut out works on one picture at a time, from that picture's Edit panel. Each one costs {credits:background-remove:0} credits, and the price shows before every cut-out." },
      { q: "Can I use the cut-outs commercially?", a: "As far as the law allows, what you make is yours, including for paid work, and your uploads stay yours. Check the edges and the subject before you publish, especially on product listings." },
    ],
    related: ["ai-image-editor", "remove-object-from-image", "ai-product-photography", "ai-image-upscaler"],
  },
  {
    slug: "remove-object-from-image",
    category: "image",
    title: "Remove Object from Image with AI",
    description: "Remove object from image files by naming it. ToffeePix takes out people, wires or clutter, keeps your original and shows the price before you start.",
    h1: "Remove object from image: name it and it goes",
    answer: "Remove object from image in ToffeePix with one tool: open the picture, press Edit, choose Remove something and type what should go, such as the power lines. A model built for object removal takes it out and fills the space to match what is around it. It costs {credits:object-erase:0} credits, the result arrives as a new version, and your original stays untouched.",
    cta: { href: "/create?kind=image", label: "Upload a picture" },
    models: ["object-erase", "nano-banana-3", "nano-banana-2"],
    steps: [
      { title: "Open the picture", text: "Upload it in Create image with Add a picture, then Upload from this device, or pick any picture you made. Open it from your library." },
      { title: "Press Edit, then Remove something", text: "The tool list shows every edit for that picture. Remove something is the one for taking things out." },
      { title: "Name what should go", text: "Type it plainly: the power lines, the man on the left, the bin by the door. One thing at a time gives the model a clear target." },
      { title: "Check and download", text: "The price shows before you press Make it. The result is a new version beside the original. Open it and press Download." },
    ],
    sections: [
      {
        heading: "Remove object from image: three tools that do it",
        paragraphs: [
          "Remove something is the quickest. You name the thing, and a model built only for object removal finds it and takes it out. It works best on things that stand apart from what is behind them, such as a person on an empty beach or a sign against the sky.",
          "Repaint a part is for when naming is not enough. You brush over the area, then say what should be there instead, such as plain wall or more sand. Its price grows with the size of the picture.",
          "Change something can also take things out as part of a bigger edit, for example remove the cars and make it evening. It uses a model that reads pictures, such as Nano Banana 3.",
        ],
      },
      {
        heading: "Keeping the rest of the picture as it was",
        paragraphs: [
          "Each tool works on a copy, so the first picture is never changed. Remove something aims to change only the object you named and the space it leaves. Look closely at that area afterwards, especially where the object met a busy pattern.",
          "If you need the picture larger for print, do the clean-up first, then run Bigger and sharper, which doubles the size for {credits:upscale:0} credits. That way the clean-up is part of the final, larger file.",
        ],
      },
      {
        heading: "What works well and what is harder",
        paragraphs: [
          "When a removal leaves a mark, try again on the new version, name the object more plainly, or switch to Repaint a part and brush a little past the edges for a clean join.",
          "Very large removals, such as half of a crowd, ask the model to invent a lot of new picture at once. Take things out one at a time instead, and check each version as you go.",
        ],
        bullets: [
          "Works well: a stranger in the background, power lines against the sky, a bin on a plain pavement.",
          "Harder: things that overlap your main subject, or objects with a busy pattern right behind them.",
        ],
      },
      {
        heading: "Price and free credits",
        paragraphs: [
          "Remove something costs {credits:object-erase:0} credits for any picture. Every account starts with {free} free credits once, with no card, and if a removal fails every credit comes back.",
          "A removal that works but is not quite right is not refunded, so it pays to name the object clearly the first time. You can see the price before every try.",
        ],
      },
    ],
    faqs: [
      { q: "Can I remove an object from an image online for free?", a: "Every ToffeePix account starts with {free} free credits once, with no card, and a removal costs {credits:object-erase:0} credits. That is enough for several tries. After that, a plan or a credit pack adds more." },
      { q: "Does removing an object lose quality?", a: "The tool aims to change only the object and the space around it, and the result is saved as a new version, so your original is never touched. Look closely at the area where the object was. If you need a larger file afterwards, Bigger and sharper doubles the size." },
      { q: "How do I remove a person from a photo?", a: "Open the photo, press Edit, choose Remove something and type the person, for example the man on the left. Say where they are if there is more than one person. If they stand close to your subject, Repaint a part gives you more control." },
      { q: "Do I need to sign up?", a: "You can see the tools and prices without an account. To upload a picture and remove something you need to sign up, because your files are kept in your own library." },
      { q: "What if the object is still there?", a: "Try again on the new version and name the object more plainly, or brush over it with Repaint a part. A failed job refunds every credit, but a result you do not like is not refunded, so check the price before each try." },
      { q: "Can I use the edited picture commercially?", a: "As far as the law allows, what you make is yours, including for paid work, and your uploads stay yours. Check the cleaned area before you publish." },
    ],
    related: ["ai-image-editor", "ai-background-remover", "ai-image-upscaler", "ai-image-extender"],
  },
  {
    slug: "ai-image-upscaler",
    category: "image",
    title: "AI Image Upscaler: Twice the Size, Sharper",
    description: "The ToffeePix AI image upscaler uses Topaz to double the width and height of a picture and sharpen it for print. One fixed price, shown before you start.",
    h1: "AI image upscaler and enhancer: twice the size, sharper",
    answer: "An AI image upscaler makes a picture larger while keeping it sharp. In ToffeePix, Bigger and sharper uses Topaz from Topaz Labs to double the width and height of any picture up to 6 megapixels, so 1920 x 1080 becomes 3840 x 2160. It costs {credits:upscale:0} credits, a JPG stays a JPG, and your original stays untouched.",
    cta: { href: "/create?kind=image", label: "Upload a picture" },
    models: ["upscale"],
    steps: [
      { title: "Bring in your picture", text: "In Create image, press Add a picture, then Upload from this device. JPG, PNG or WebP up to 20 MB. Any picture you made in ToffeePix works too." },
      { title: "Press Edit, then Bigger and sharper", text: "Open the picture from your library, press Edit and choose Bigger and sharper. No words are needed." },
      { title: "Check the price", text: "It costs {credits:upscale:0} credits whatever the size, and the price shows before you press Make it." },
      { title: "Download the larger copy", text: "The bigger picture arrives as a new version. Open it and press Download. The smaller one stays in your library." },
    ],
    sections: [
      {
        heading: "How the AI image upscaler works",
        paragraphs: [
          "Bigger and sharper sends your picture to Topaz, a model made for enlarging photos. It doubles each side, so the new file has four times as many pixels, and it sharpens what it finds as it goes.",
          "It cannot bring back what was never there. A blurred face stays a blurred face, only larger. It does best with a photo that is clear but small.",
          "Because the price is fixed, a small picture and a large one cost the same. The size is checked before the job starts, so a picture that is too large is turned away before any credits are spent.",
        ],
      },
      {
        heading: "What size you get",
        paragraphs: [
          "The new picture is twice the width and twice the height of the one you give it. A few examples:",
          "Pictures above 6 megapixels, such as a 4000 x 3000 photo, are already large enough to print, and the tool says so before you are charged anything.",
        ],
        bullets: [
          "A 1024 x 1024 square becomes 2048 x 2048.",
          "A 1344 x 768 wide picture becomes 2688 x 1536.",
          "A 1920 x 1080 photo becomes 3840 x 2160, the size of 4K UHD.",
        ],
      },
      {
        heading: "AI image enhancer or upscaler: which tool to use",
        paragraphs: [
          "If the picture is the right size but looks flat, Change the light can relight it, and Change something can fix one small part. If it has the right look but is too small, Bigger and sharper is the one to use.",
          "You can chain them. Fix the picture first at its smaller size, then enlarge it last, so the fixes are part of the final file. A JPG comes back as a JPG and a PNG as a PNG.",
        ],
      },
      {
        heading: "Price, free credits and limits",
        paragraphs: [
          "Bigger and sharper costs {credits:upscale:0} credits for any picture it accepts. Every account starts with {free} free credits once, with no card. If an upscale fails, every credit comes back.",
          "Uploads can be JPG, PNG or WebP up to 20 MB. To enlarge a video instead, the video tools have their own upscaler.",
        ],
      },
    ],
    faqs: [
      { q: "Is the AI image upscaler free?", a: "Every ToffeePix account starts with {free} free credits once, with no card, and an upscale costs {credits:upscale:0} credits. After that you can buy a plan for 30 days or a credit pack, and neither renews by itself." },
      { q: "Can it upscale to 4K?", a: "It doubles each side once. A 1920 x 1080 photo becomes 3840 x 2160, which is 4K UHD, while a 1344 x 768 picture becomes 2688 x 1536. You can run it again on a result that is still under 6 megapixels." },
      { q: "Will it fix a blurry photo?", a: "It sharpens and enlarges, but it cannot bring back detail that was never captured. A photo that is small but clear gives the best result. After an upscale, check faces and any lettering closely." },
      { q: "Can I upscale an image without signing up?", a: "You can see the tool and its price without an account. To upload a picture and enlarge it you need to sign up, because the files are kept in your own library." },
      { q: "Which files does it accept and return?", a: "You can upload JPG, PNG or WebP up to 20 MB, and pictures up to 6 megapixels can be enlarged. A JPG comes back as a JPG and a PNG as a PNG, saved as a new version." },
      { q: "Does upscaling change my original?", a: "No. The larger picture is saved as a new version and the smaller one stays in your library. The picture's Versions list shows both, so you can go back at any time." },
      { q: "Can I use the upscaled image commercially?", a: "As far as the law allows, what you make is yours, including for paid work, and your uploads stay yours. Check the enlarged picture at full size before you send it to print." },
    ],
    related: ["ai-image-editor", "ai-image-extender", "ai-video-upscaler", "ai-background-remover"],
  },
  {
    slug: "ai-image-extender",
    category: "image",
    title: "AI Image Extender: Outpaint to a New Shape",
    description: "Make a picture wider or taller with the ToffeePix AI image extender. FLUX.2 Outpaint adds new edges to fit 1:1, 4:5, 9:16, 16:9 or 4:3 and keeps the middle.",
    h1: "AI image extender: make any picture wider or taller",
    answer: "An AI image extender adds new picture around the edges so a photo fits a different shape. In ToffeePix you open a picture, press Edit, choose Make it wider or taller and pick a new shape, such as 16:9 or 9:16. FLUX.2 Outpaint invents the new edges and leaves the middle as it was. The price depends on the size and shows before you start.",
    cta: { href: "/create?kind=image", label: "Upload a picture" },
    models: ["expand"],
    steps: [
      { title: "Open the picture", text: "Upload it in Create image with Add a picture, then Upload from this device, or use any picture you made. Open it from your library." },
      { title: "Choose Make it wider or taller", text: "Press Edit and pick Make it wider or taller from the list of tools. No prompt is needed." },
      { title: "Pick the new shape", text: "Choose 1:1, 4:5, 9:16, 16:9 or 4:3. It has to differ from the shape the picture already has, since the tool only adds edges." },
      { title: "Check the price and make it", text: "The price shows before you press Make it. The wider or taller picture arrives as a new version, and the first one stays." },
    ],
    sections: [
      {
        heading: "How the AI image extender works",
        paragraphs: [
          "Outpainting means painting outside the frame. Make it wider or taller works out how much to add on each side to reach the shape you chose, then FLUX.2 Outpaint from Black Forest Labs fills that space to match the picture.",
          "The middle stays untouched. The new edges are invented, so they can look right without being a record of what was really there. Keep that in mind for photos of real places or real products.",
        ],
      },
      {
        heading: "Common reasons to extend a picture",
        paragraphs: [
          "The extended picture is a normal file in your library, so you can edit it, upscale it or turn it into a video like any other.",
          "Pick the shape where the picture will be seen. Taking a wide picture to 9:16 adds picture above and below it, while taking a tall one to 16:9 adds picture to the left and right.",
        ],
        bullets: [
          "A wide photo that needs to fill a 9:16 story.",
          "A tall portrait that needs to become a 16:9 banner.",
          "A tight product shot that needs more space around it for words.",
          "A square picture that needs more sky or more floor.",
        ],
      },
      {
        heading: "Size limits and price",
        paragraphs: [
          "The tool adds at most 2048 pixels to any side, and the finished picture can be up to 4 megapixels. If a shape would go past that, the app asks you to try a smaller picture instead of charging you.",
          "The price grows with the size of the picture you start from and the size you end with, because the model handles both. The exact figure shows before you press Make it, and if the job fails every credit comes back. Every account starts with {free} free credits once, with no card.",
        ],
      },
      {
        heading: "Getting a natural join",
        paragraphs: [
          "Simple edges extend most easily: sky, sea, a wall, a floor, a field. Busy scenes, or words near the border, give the model more to guess, so look closely at the join.",
          "If one area of the new edge looks wrong, open the new version, press Edit and use Repaint a part to brush over it and say what should be there.",
        ],
      },
    ],
    faqs: [
      { q: "Is the AI image extender free online?", a: "It runs in your browser, and every ToffeePix account starts with {free} free credits once, with no card. The price of each extension depends on the picture's size and shows before you start. After the free credits, a plan or a credit pack adds more." },
      { q: "What is outpainting?", a: "Outpainting is adding new picture beyond the original frame. The model looks at what is already there and invents edges that continue it, so a square photo can become a wide or a tall one." },
      { q: "Does it change the original part of the picture?", a: "The middle is left as it was and only the new edges are made up. The result is saved as a new version, so your first picture stays in your library either way." },
      { q: "How big can the extended picture be?", a: "Up to 4 megapixels in total, with at most 2048 pixels added to any one side. If your choice would go past that, the app tells you before you spend anything." },
      { q: "Do I need an account?", a: "You can see the tool and its prices without one. To upload a picture and extend it you need to sign up, because your files are kept in your own library." },
      { q: "Can I extend a picture more than once?", a: "Yes. The extended picture is a normal file, so you can press Edit on it and extend it again. Each step has to stay within 4 megapixels, and the price shows before each one." },
      { q: "Can I use extended pictures commercially?", a: "As far as the law allows, what you make is yours, including for paid work. Remember that the new edges are invented, so do not present them as a true record of a real place." },
    ],
    related: ["ai-image-editor", "ai-image-upscaler", "remove-object-from-image", "image-to-video-ai"],
  },
  {
    slug: "ai-product-photography",
    category: "image",
    title: "AI Product Photography from Your Own Photos",
    description: "Turn a few photos of your product into a full shoot with ToffeePix AI product photography: ten ready scenes, the product kept as it is, prices shown first.",
    h1: "AI product photography: one product, a whole photoshoot",
    answer: "AI product photography places your real product into new scenes without a studio shoot. In ToffeePix you save a product with up to four photos of it, then tick scenes such as Plain white, In the hand or Studio drama, and get one picture for each. The model is told to keep the product's shape, colours, logo and words, and the total price shows before you make anything.",
    cta: { href: "/products", label: "Add a product" },
    models: ["nano-banana-3", "nano-banana-2", "nano-banana-3-2k"],
    steps: [
      { title: "Add your product", text: "Open Products and give it a name. Under Photos of it, add up to four photos of the real thing from different sides." },
      { title: "Write the true facts", text: "Note what is true about it, such as the material or the size. Only what you write there is said about it, and nothing is made up." },
      { title: "Pick the scenes", text: "Tick any of the ten scenes, or write somewhere of your own. Under More options you can add a line that applies to every picture and set the quality." },
      { title: "Check and make", text: "You get one picture per scene. The total price shows first, and each picture lands in your library to download, edit or use in posts." },
    ],
    sections: [
      {
        heading: "How AI product photography works in ToffeePix",
        paragraphs: [
          "Your product photos go to the model as reference pictures, with a direction to keep the product exactly as it is. The model then builds the scene around it: the surface, the light, the props and the camera angle. It adds no label, claim or price of its own.",
          "Standard quality is the default and uses a model that reads pictures, such as Nano Banana 3 from Google. Best quality uses Nano Banana 3 at 2K for print-ready detail.",
        ],
      },
      {
        heading: "The ten ready-made scenes",
        paragraphs: [
          "Each scene comes with its own shape, so the picture fits where it is going.",
          "Tick as many as you like in one go. Each ticked scene makes one picture, and the total price for the set shows before you press make.",
        ],
        bullets: [
          "Plain white, square, for a shop page.",
          "Close detail, square, for texture and finish.",
          "From above, 4:5, a flat lay.",
          "In the hand, 4:5, to show the size.",
          "At home, 4:5, for everyday use.",
          "Outdoors, 16:9, in fresh air.",
          "Studio drama, 16:9, for a launch.",
          "Festive, 4:5, for seasons and gifts.",
          "On a shelf, 16:9, as if in a shop.",
          "Room for words, 16:9, with space for the text of an advert.",
        ],
      },
      {
        heading: "Product photo prompts that help",
        paragraphs: [
          "The scenes carry their own prompts, so you do not have to write one. When you want a place of your own, describe it in one line, such as on a train table with rain on the window. Use Same for every picture for something that should hold across the set, like a backdrop colour or a season.",
          "Keep the true facts short and correct. They are the only things said about the product, which matters when you go on to make posts about it.",
        ],
      },
      {
        heading: "Check before you publish",
        paragraphs: [
          "AI can get small things wrong, such as a cap that is a slightly different shape or a label with a missing letter. Check every picture against the real thing before you put it on a shop page or in an advert. If one detail is off, open the picture, press Edit and fix that part.",
          "From a product page you can also press Make it 3D, or Make posts about it, which opens Designs with the product already chosen. You can keep up to 100 products.",
        ],
      },
    ],
    faqs: [
      { q: "Is there a free AI product photo generator?", a: "Every ToffeePix account starts with {free} free credits once, with no card. A Standard picture with Nano Banana 3 costs {credits:nano-banana-3:0} credits, so the free credits cover a few scenes. After that you can buy a plan or a credit pack." },
      { q: "Do I need my own product photos?", a: "Yes. The scenes are built around photos of your real product, so the app asks for at least one before you start. Up to four from different sides help the model see its shape." },
      { q: "Will the product look the same in every picture?", a: "The model is told to keep the shape, colours, logo and words exactly as they are, and to add no label, claim or price. Small details can still slip, so compare each picture with the real product before you publish." },
      { q: "Can I write my own scene for a product photoshoot?", a: "Yes. Write it in Or somewhere of your own, such as on a train table with rain on the window. You can use it alone or alongside any of the ten ready-made scenes." },
      { q: "Can I use the photos on my shop and in adverts?", a: "As far as the law allows, what you make is yours, including for paid work, and your product photos stay yours. Check every picture against the real thing first, so buyers see what they will get." },
      { q: "Can I try it without signing up?", a: "You can look around and see the prices without an account. To save a product and photograph it you need to sign up, because the product and its pictures are kept in your own library." },
    ],
    related: ["ai-background-remover", "ai-social-media-post-generator", "ai-ad-generator", "image-to-3d", "ai-image-editor"],
  },
  {
    slug: "ai-thumbnail-generator",
    category: "image",
    title: "AI Thumbnail Generator for YouTube",
    description: "Make 16:9 YouTube thumbnails with the ToffeePix AI thumbnail generator: models that write clear words, your own photo as a reference, the price shown first.",
    h1: "AI thumbnail generator: wide pictures with words that read",
    answer: "An AI thumbnail generator makes the wide picture people see before they click a video. In ToffeePix you open Create image, pick the Wide 16:9 shape and describe the scene, with any short title in quotation marks. Qwen-Image and Nano Banana 3 are the models made for clear text, and with Nano Banana 3 you can add your own photo as a reference.",
    cta: { href: "/create?kind=image", label: "Make a thumbnail" },
    models: ["qwen-image", "nano-banana-3", "nano-banana-3-2k"],
    steps: [
      { title: "Pick the Wide shape", text: "Open Create image and choose Wide, 16:9. A Wide picture is about 1344 x 768." },
      { title: "Describe the moment", text: "Say who is in it, what they are doing and the one feeling you want. Put a short title in quotation marks so the model knows to write it." },
      { title: "Choose a model for words", text: "Pick Qwen-Image or Nano Banana 3. To show your face, add a photo of yourself with Add a picture and use Nano Banana 3." },
      { title: "Make a few and choose", text: "Make up to four at once and compare them. The price shows on the button before you press it." },
    ],
    sections: [
      {
        heading: "How the AI thumbnail generator works",
        paragraphs: [
          "A thumbnail has to read at a small size. Create image gives you the Wide 16:9 shape, the models that are best at lettering, and up to four results at a time so you can pick the strongest.",
          "Qwen-Image is an open-source model from Alibaba's Qwen team that handles clear text in pictures, at {credits:qwen-image:0:16:9} credits. Nano Banana 3, from Google, is accurate with text and edits, at {credits:nano-banana-3:0:16:9} credits, and it can take up to four reference pictures.",
        ],
      },
      {
        heading: "Thumbnails with your own face",
        paragraphs: [
          "Add a photo of yourself as a reference and say what you are doing in the scene. Or save yourself once as a Character, choosing Me, and add that Character to any picture so your face stays the same across a series.",
          "Only use the faces of people who have agreed. The terms ask you to confirm consent for real people and to label AI work of them.",
        ],
      },
      {
        heading: "Titles that stay editable",
        paragraphs: [
          "AI lettering can still slip a letter. If your title must be exact, make the picture without words, then add the title as text in Designs. Its Banner shape is 1600 x 900, the same 16:9 shape, and every word stays editable.",
          "In Designs, Suggest three gives you new wordings for a page, and you can add them all as new pages. Download each page as a PNG and test a few titles on the same picture.",
        ],
      },
      {
        heading: "Thumbnail prompts to start from",
        paragraphs: [
          "Keep one main subject, one feeling and a title of a few words. Try prompts like these and change the details to suit your video:",
          "Every account starts with {free} free credits once, with no card. If a picture fails, every credit comes back, so a weak idea costs only what you saw on the button.",
        ],
        bullets: [
          "A surprised cook holding a burnt cake, smoke in the kitchen, bright colours, the words 'Never Again' in bold letters.",
          "A tiny house on a cliff at dusk, a person pointing at it, the words 'I Built This' on the left.",
          "Two phones side by side on a desk, one cracked, high contrast, the word 'Which?' in large letters.",
        ],
      },
    ],
    faqs: [
      { q: "Is there a free AI thumbnail generator for YouTube?", a: "Every ToffeePix account starts with {free} free credits once, with no card. A Wide picture with Qwen-Image costs {credits:qwen-image:0:16:9} credits, so you can try several ideas. After that you can buy a plan or a credit pack." },
      { q: "What size are the thumbnails?", a: "The Wide shape is 16:9, about 1344 x 768. If you want it larger, Bigger and sharper doubles each side for {credits:upscale:0} credits. The Banner shape in Designs is 1600 x 900." },
      { q: "Can the AI write the title on the thumbnail?", a: "Yes. Put the title in quotation marks in your prompt and choose Qwen-Image or Nano Banana 3, the two models made for clear text. Check the spelling, or add the title as editable text in Designs when it must be exact." },
      { q: "Can I put my face on the thumbnail?", a: "Yes. Add a photo of yourself as a reference with Nano Banana 3, or save yourself as a Character and add it to the picture. Use only faces of people who have agreed." },
      { q: "Do I need to sign up?", a: "You can try the settings and see every price without an account. To make a thumbnail you need to sign up, because each picture is saved to your own library." },
      { q: "Can I use the thumbnails on a monetised channel?", a: "As far as the law allows, what you make is yours, including for paid work. The open-source models have licences that allow commercial use. Some countries give AI work little or no copyright, so check before you publish." },
    ],
    related: ["ai-image-generator", "consistent-character-ai", "ai-social-media-post-generator", "qwen-image", "nano-banana"],
  },
  {
    slug: "consistent-character-ai",
    category: "image",
    title: "Consistent Character AI for Images and Video",
    description: "Keep one face across pictures and films with ToffeePix consistent character AI. Save a character once, then add it to any image, video or short film.",
    h1: "Consistent character AI: save a face once, use it everywhere",
    answer: "Consistent character AI keeps the same person looking the same from one picture to the next. In ToffeePix you save a Character with up to four pictures and a short description of their look, clothes and manner. Then you add them to a new image, up to two at a time, or put them in a film, where they can also speak in their own voice.",
    cta: { href: "/characters", label: "Create a character" },
    models: ["nano-banana-3", "nano-banana-2", "nano-banana-3-2k"],
    steps: [
      { title: "Create the character", text: "Open Characters, give them a name and say who they are: made up, you, or someone who said yes." },
      { title: "Add pictures and a description", text: "Add up to four pictures; the first one leads. Fill in how they look, what they usually wear and how they carry themselves. For a made-up character with no picture yet, press Make a portrait." },
      { title: "Put them in a picture", text: "Press Put in a picture to open Create image with the character chosen, then describe the scene. You can add a second character to the same picture." },
      { title: "Put them in a film", text: "Press Put in a film to build a short film with them. Each shot starts from a still frame of the scene, then becomes a video take." },
    ],
    sections: [
      {
        heading: "How consistent character AI works in ToffeePix",
        paragraphs: [
          "A Character is a saved set of reference pictures and words. When you add one to an image, its pictures go to the model with a direction to keep that person's face, hair, skin tone, age and build exactly the same. Your scene description does the rest.",
          "This uses models that read pictures, such as Nano Banana 3, which take up to four reference pictures per image. Up to two characters can share one picture.",
          "Characters stay in your account, so the same face is ready next week or next month without uploading anything again.",
        ],
      },
      {
        heading: "Consistent characters in video and film",
        paragraphs: [
          "For a single video, the character's picture becomes the starting frame when you do not give one of your own, so the clip opens on the face you saved.",
          "In a film you can cast up to four characters. Each shot gets a still frame with the right people in it, then a video take, and characters can speak their lines in the voice saved with them.",
        ],
      },
      {
        heading: "Prompts for a consistent character generator",
        paragraphs: [
          "Let the Character carry the face, and write the prompt about the scene: where they are, what they are doing, the light and the camera. Change the clothes in the prompt when the scene calls for it.",
          "Clear reference pictures from different angles, with the face well lit, give the model the most to hold on to. The first picture leads, so put your best one first.",
        ],
      },
      {
        heading: "Real people and consent",
        paragraphs: [
          "If the character is you, choose Me. If it is someone else, choose Someone who said yes and confirm you have their consent. A made-up character can get a fresh portrait from Make a portrait, a 4:5 head-and-shoulders picture.",
          "Small details can still shift from one picture to the next, so check each face before you publish. The terms also ask you to label AI work of real people.",
        ],
      },
    ],
    faqs: [
      { q: "Is consistent character AI free to try?", a: "Saving a Character is part of your account, and every account starts with {free} free credits once, with no card. A Standard picture with Nano Banana 3 costs {credits:nano-banana-3:0} credits. You need to sign up to save characters and make pictures." },
      { q: "How many characters can be in one picture?", a: "Up to two in one image, and their reference pictures share the model's limit of four. A film can cast up to four characters across its shots." },
      { q: "Can I make a consistent character for video?", a: "Yes. Press Put in a film to use the character in a short film, where each shot starts from a still frame and becomes a video take. In a single video, their picture becomes the starting frame if you give no picture of your own." },
      { q: "Can I use my own face?", a: "Yes. Create a Character, choose Me and add photos of yourself. You can then add yourself to pictures and films, and give the character a voice for spoken lines." },
      { q: "Will the character look exactly the same every time?", a: "The model is told to keep the face, hair, skin tone, age and build the same, and it follows the reference pictures closely. Small details can still shift, so check each result before you use it." },
      { q: "Can I use my characters commercially?", a: "As far as the law allows, what you make is yours, including for paid work. Made-up characters are the simplest case. For a real person, you need their consent, and the terms ask you to label AI work of them." },
    ],
    related: ["ai-image-generator", "ai-short-film-generator", "ai-lip-sync", "image-to-video-ai", "ai-thumbnail-generator"],
  },
  {
    slug: "ai-social-media-post-generator",
    category: "image",
    title: "AI Social Media Post Generator with Images",
    description: "Write and design posts with the ToffeePix AI social media post generator: square, portrait and story shapes, words you can edit and pictures priced first.",
    h1: "AI social media post generator: posts you can still change",
    answer: "An AI social media post generator writes the words and lays out the pictures for a set of posts. In ToffeePix you open Designs, say what the posts are about and pick a shape and how many, up to 20. Writing the words costs no credits, every word stays editable, and pictures are priced before you make them.",
    cta: { href: "/designs", label: "Make posts" },
    models: ["qwen-image", "nano-banana-3", "nano-banana-2"],
    steps: [
      { title: "Say what the posts are about", text: "Open Designs and write what they are about. Put in any price, date or fact you want on them, since the writer never invents facts, prices, reviews or offers." },
      { title: "Pick shape, number and language", text: "Choose a shape and make 1, 3, 6, 10 or 20, in English, Hindi, Marathi, Arabic, Spanish, French, German or Portuguese. Then press Write them." },
      { title: "Make the pictures", text: "Each page says what its picture should show. Make all the missing pictures at once; the total in credits shows on the button, and they drop into place." },
      { title: "Change anything, then download", text: "Edit any word, move layers, or swap the layout and colours. Download one page as a PNG, all pages as PNGs in a zip, or a PDF." },
    ],
    sections: [
      {
        heading: "How the AI social media post generator works",
        paragraphs: [
          "Designs writes a set of posts from your brief, each with its own headline and body text, then lays each one out with a layout, a font pair and a palette. The pictures are made separately with no words inside them, so the words always stay as text you can change.",
          "The writer keeps to plain copy: no hashtags, no emoji and no exclamation marks, and it does not make up facts, prices, reviews or offers. Anything specific has to come from you.",
        ],
      },
      {
        heading: "Instagram shapes and sizes",
        paragraphs: [
          "Square post, Portrait post and Story match the sizes Instagram feed posts and stories use. Use this shape on every page changes the whole set at once.",
          "ToffeePix does not post for you. You download the files and upload them to your accounts yourself.",
        ],
        bullets: [
          "Square post, 1080 x 1080.",
          "Portrait post, 1080 x 1350.",
          "Story, 1080 x 1920.",
          "Banner, 1600 x 900.",
          "Slides, 1920 x 1080.",
          "Poster or leaflet, 1588 x 2246.",
        ],
      },
      {
        heading: "Posts with images, your brand and your product",
        paragraphs: [
          "Pick a saved Brand and its colours, logo and typefaces are used. Pick a Product and its photos guide the pictures, so the product in the post is the one you sell. A saved Look keeps the pictures in one style.",
          "There are eight layouts, from Full picture and Half and half to Big words, Offer and List, and six font pairs, with fonts for Hindi and Marathi letters too.",
        ],
      },
      {
        heading: "Editing, rewording and price",
        paragraphs: [
          "Every word, picture and shape is a layer you can move or change. Add words, a picture or a shape, and use Suggest three on any page to get three new wordings to choose from. A set can run to 40 pages.",
          "Writing and rewording cost no credits. Pictures are priced by the model chosen for each one, and the total shows before you make them. Every account starts with {free} free credits once, with no card, and if a picture fails every credit comes back.",
        ],
      },
    ],
    faqs: [
      { q: "Is the AI social media post generator free?", a: "Writing the posts costs no credits. Pictures do, and every account starts with {free} free credits once, with no card. You can also start with one blank page and add your own photos." },
      { q: "Can it make Instagram posts with images?", a: "Yes. Choose Square post, Portrait post or Story, and Designs writes the words and makes a picture for each page. The pictures carry no words, so the text stays editable on top of them." },
      { q: "Will it post to my accounts?", a: "No. ToffeePix makes the files and you post them yourself. Download one page as a PNG, every page as PNGs in a zip, or the whole set as a PDF, or save them to your library." },
      { q: "Which languages can it write in?", a: "English, Hindi, Marathi, Arabic, Spanish, French, German and Portuguese. Pick the language before you press Write them, and edit any word afterwards." },
      { q: "Does it add hashtags and emoji?", a: "No. The writer leaves out hashtags, emoji and exclamation marks, so you can add your own in the caption when you post. Every word on the design can be edited." },
      { q: "Can I add my own photos to the posts?", a: "Yes. Add a picture layer to any page and choose a photo from your library, or upload one from your device. You can also pick a saved Product so its photos guide the pictures that are made." },
      { q: "Can I use the posts for my business?", a: "As far as the law allows, what you make is yours, including for paid work. The writer only states facts you give it, but check every price, date and claim before you publish." },
    ],
    related: ["ai-product-photography", "ai-ad-generator", "ai-image-generator", "ai-thumbnail-generator", "consistent-character-ai"],
  },
];
