# 04. Bambu Lab P2S Operations, Pricing, Telegram/Gemini Setup & ₹0 Hosting Guide

---

## 1. Personalize Your Studio Details (2 Minutes)

1. Open [`shared/studioConfig.ts`](../shared/studioConfig.ts) and update:
   * `contact.defaultWhatsappDigits`: your WhatsApp number with `91` country code (digits only, e.g. `919876543210`).
   * `contact.defaultUpiId`: your UPI ID (e.g. `yourname@okaxis`).
   * Adjust any filament `pricePerGramInr` or `minimumOrderInr` if you change your rates.
2. Copy `.env.example` to `.env` (for local / Render backend runs) and fill in your values.

---

## 2. Set Up Free Telegram Instant Alerts (2 Minutes, ₹0 Forever)

Whenever a customer submits an STL order or an AI Idea Brief (on localhost or Render), your Telegram will instantly buzz with their specs **plus the actual STL file or reference photo attached**:

1. Open Telegram and message **`@BotFather`**.
2. Send `/newbot`, choose a name like `3D Printing Solutions Bot` and username like `devanahalli_3dp_bot`.
3. Copy the **Bot Token** into `TELEGRAM_BOT_TOKEN=` in `.env` (or Render Environment Variables).
4. Start a chat with your new bot and send `"hi"`.
5. Open `https://api.telegram.org/bot<YOUR_TOKEN>/getUpdates` in your browser and copy the numeric `"chat":{"id": 123456789}` into `TELEGRAM_CHAT_ID=`.
6. Open **Owner Inbox → Test Telegram** on your website to verify!

---

## 3. Upgrade Chatbot to Live Gemini Vision AI (Optional, Free Tier)

Your chatbot works out of the box in **Smart Guided Mode** (₹0, no key required). To unlock **Gemini AI Vision** (which actually *sees* customer photos of broken parts & sketches!):

1. Go to [Google AI Studio API Keys](https://aistudio.google.com/apikey) and create a free API key.
2. Paste it into `GEMINI_API_KEY=` in `.env` (or Render Environment Variables).
3. Restart the server — the navbar badge automatically switches to **Gemini**!

---

## 4. How to Host for ₹0/month (2 Zero-Cost Options)

### Option A: GitHub Pages (Already Live & Instant — ₹0/mo, Zero Sleep!)
Your repo includes `.github/workflows/deploy-pages.yml`. Every push to `main` automatically deploys the full **Storefront + Three.js 3D STL Viewer + Instant P2S Quote Calculator + Smart Guided Idea Chatbot + WhatsApp Handoff + P2S Profit Calculator** for **₹0/month** with instant loading!
*Remember:* Edit `contact.defaultWhatsappDigits` in `shared/studioConfig.ts` and push to `main` so the WhatsApp buttons on GitHub Pages go straight to **your** phone!

### Option B: Render.com Free Web Service (₹0/mo — Adds Server File Storage, Live Gemini Vision & Telegram Push!)
1. Sign up free at [render.com](https://render.com) with your GitHub account (no credit card required for Free Web Services).
2. Click **New → Blueprint** and select your `3d-printing-solutions` repo — it automatically reads `render.yaml`!
3. Fill in the environment variables (`ADMIN_PIN`, `STUDIO_WHATSAPP`, `STUDIO_UPI_ID`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, and optional `GEMINI_API_KEY`).
4. Click **Apply**. You get a free `https://3d-printing-solutions.onrender.com` URL!
5. *Important Tip:* Render Free sleeps after 15 mins idle and resets local disk on restart — with **Telegram Bot enabled**, every order, STL file, and customer photo is saved permanently in your Telegram chat for ₹0!

### Option C: Local PC + Free Cloudflare Tunnel (`cloudflared`)
If you want unlimited local hard-drive storage for huge STL files and zero cold-start sleep while your PC is running:
```powershell
npm run build
npm start
# In a second terminal (install cloudflared via: winget install Cloudflare.cloudflared):
cloudflared tunnel --url http://localhost:3001
```

---

## 5. Bambu Lab P2S Workshop Cheat Sheet (Bengaluru Conditions)

### How to Do Crisp 2-Tone Prints Without an AMS (Pause-at-Layer)
Perfect for **UPI QR stands, apartment nameplates, logos, and keychains**:
1. Design raised text/QR/borders at least `0.8 mm – 1.2 mm` proud of the base plate.
2. Slice the model in **Bambu Studio** (`0.20 mm` layer height).
3. In the **Preview** tab, drag the right-hand vertical layer slider to the **first layer where the raised text begins**.
4. Right-click the `+` icon on the slider → select **Add Pause**.
5. Re-slice and print! When the P2S pauses, unload Spool 1 (e.g., Matte Black), load Spool 2 (e.g., Arctic White), purge until clean, and hit **Resume**.

### Bangalore Monsoon / Humidity Storage Tips
* **PETG, TPU, ABS, ASA, and especially PA-CF (Nylon)** absorb moisture quickly in Bengaluru monsoons—leading to stringing and weak layers.
* Keep opened spools in airtight plastic cereal boxes / vacuum bags with **rechargeable silica gel packets**.
* Dry PETG/TPU/PA-CF in a filament dryer (or on the P2S heatbed under a cardboard box cover) before critical B2B prints.

### Recommended Starter Filament Inventory (Single-Color Sweet Spot)
Start lean with just **4 spools (~₹5,500 total)** that cover 85% of Devanahalli demand:
1. **Matte Black PLA+** — prototypes, desk gear, 2-tone bases
2. **Arctic White PLA** — lithophane photo lamps, 2-tone raised text/QR
3. **Black or Grey PETG** — broken spare parts, college robotics, tough brackets
4. **Black ABS or ASA** — Aerospace/Hardware Park enclosures & outdoor/car mounts
*(Order TPU / PETG-CF / PA-CF spools on-demand once a customer pays a 50% advance!)*

### Never Underprice Rule
Always check the **P2S Profit Calculator** tab inside your Owner Inbox (`/admin`):
* Never take orders below **₹200 minimum** (even a 10g part takes 15 minutes of slicing, messaging, bed prep, and handoff).
* Always take **50% UPI advance** before starting custom CAD work or long (>3 hour) prints.
* For custom CAD jobs, **send a screenshot of the 3D model for customer sign-off** before slicing—eliminates rework!
