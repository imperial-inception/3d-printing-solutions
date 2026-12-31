# 3D Printing Solutions — Pan-India 3D Printing, 3D Builder & AI Idea Studio

**Pan-India 3D Printing & Custom CAD-to-Print Storefront** (Bengaluru / Devanahalli Studio) built for a single-color enclosed **Bambu Lab P2S (256 × 256 × 256 mm)**.

## Unique Standout Features
- **Interactive 3D `.STL` Viewer + Layer-by-Layer Print Simulator:** Drag-orbit on a realistic 256 × 256 mm P2S plate, scrub or play print layers from `0% → 100%`, preview 2-tone pause-at-layer filament swaps, scale live (`50%–200%`), and auto-fix tiny inch-scaled STL uploads (`×25.4`) in 1 click!
- **Zero-CAD Instant 3D Parametric Builder:** Customers with zero CAD skills can type text for a **2-Tone Nameplate / Door Sign**, or drag sliders to generate a custom **PCB Electronics Enclosure** or **Gusseted Wall L-Bracket** in real-time 3D—download the `.STL` free or order immediately!
- **5-Second Smart Filament Matcher:** Interactive recommender quiz matches Indoor / Outdoor / High-Heat / Flexible needs to the right Bambu P2S engineering plastic (`PLA`, `PLA+`, `PETG`, `ABS`, `ASA`, `TPU`, `PETG-CF`, `PA-CF`).
- **AI Idea-to-CAD Chatbot:** Multimodal intake assistant powered by Google Gemini Interactions API (`gemini-helium`) + automatic ₹0 Smart Guided Mode that turns rough ideas and photos into structured CAD briefs.
- **Public Live Order Status Tracker:** Customers check live status (`Received → Quoted → Printing on P2S → Shipped/Ready`) using their Order/Brief ID.
- **Owner Admin Inbox & Bambu P2S Profit Calculator:** PIN-protected (`1234` default), STL download, 1-click WhatsApp quote + UPI handoff, Telegram Bot push alerts, and BESCOM power + filament profit margin calculator.
- **Pan-India Shipping + Bengaluru Express:** Tracked courier across India (free ≥ ₹1,500), same-day Bengaluru Porter, and free Devanahalli workshop pickup.

## Quick Start (Local)

```bash
npm install
cp .env.example .env
npm run dev
```
- Storefront & 3D Builder: `http://localhost:5173`
- API Server: `http://localhost:3001`
- Default Owner Admin PIN: `1234`

## ₹0/Month Hosting
1. **GitHub Pages (Live & Instant — ₹0/mo, Zero Sleep):** Auto-deployed on every push to `main` via `.github/workflows/deploy-pages.yml`.
2. **Render.com Free Web Service (Full Backend — ₹0/mo):** Ready via `render.yaml` for server STL uploads, live Gemini AI Vision, and permanent Telegram Bot push notifications.

## Launch Kit Guides
- [01 — Google Maps, IndiaMART, Justdial & Directories](./launch-kit/01-GOOGLE-MAPS-AND-DIRECTORIES.md)
- [02 — WhatsApp Business, Instagram Reels, MyGate & Reddit](./launch-kit/02-WHATSAPP-AND-SOCIAL-KIT.md)
- [03 — Aerospace Park & Engineering College Outreach Scripts](./launch-kit/03-DEVANAHALLI-OUTREACH-SCRIPTS.md)
- [04 — P2S Pricing, 2-Tone Swaps, Telegram/Gemini & ₹0 Hosting Setup](./launch-kit/04-P2S-PRICING-AND-SETUP-GUIDE.md)
