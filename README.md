# VerbaHuman

An open-source, multilingual AI-to-human text conversation and naturalization studio built for empathetic, context-aware, high-originality communication.

## Core Capabilities

- **Humanize Studio**: Transforms robotic, stiff, or AI-generated drafts into natural, culturally authentic prose across 15+ languages with selectable empathy profiles, rewrite intensity, context briefs, side-by-side word diffs, and alternative openings.
- **Empathetic Multilingual Conversation**: Supports multi-turn context-aware dialogue and a Reply Coach mode for drafting culturally nuanced responses, complete with real-time cultural insights and quick tone-steering controls.
- **Originality & Human-Cadence Audit**: Deterministic linguistic engine measuring exact 3-gram source overlap (`100 - overlap%` originality), sentence-length burstiness (coefficient of variation), length-adjusted lexical diversity, and AI cliché detection, paired with one-click phrase re-humanization.
- **Local Session Archive**: Searchable, filterable history persisted in browser storage with Markdown export and instant reload into the studio.

## Architecture

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide icons (`src/App.tsx`, `src/components/*`).
- **Isomorphic Linguistic Engine**: Pure, zero-dependency text metrics & diffing (`src/utils/linguistics.ts`) verified by `node:test` unit tests (`src/utils/linguistics.test.ts`).
- **Backend Proxy**: Express server (`server.ts`) mounting Vite middleware in development and exposing server-side `/api/humanize`, `/api/chat`, and `/api/rehumanize-phrases` endpoints powered by `@google/genai` (`gemini-4-hydrogen`).

## Quick Start

1. Copy `.env.example` to `.env` and set `GEMINI_API_KEY`.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the unit tests:
   ```bash
   npx tsx --test src/utils/linguistics.test.ts
   ```
4. Start the full-stack server on port `3000`:
   ```bash
   npm run dev
   ```
5. Build and run in production:
   ```bash
   npm run build
   npm start
   ```

## Install as Mobile App (Android / iOS PWA)

VerbaHuman is an installable Progressive Web App (PWA) with a Web App Manifest, service worker, and icons:

- **Android (Chrome)**: Open your deployed Web Link URL in Chrome, tap **Install App** in the top bar (or Chrome menu `⋮` → **Install app** / **Add to Home screen**) to install it as a standalone app without sideloading an APK.
- **iOS (Safari)**: Open the Web Link URL in Safari, tap **Share** → **Add to Home Screen**.
- **Desktop (Chrome / Edge)**: Click **Install App** in the top bar or the address bar install icon.

## Chrome Extension

A ready-to-load Manifest V3 extension is included in `chrome-extension/`:

1. Open `chrome://extensions` in Chrome and enable **Developer mode**.
2. Click **Load unpacked** and select the `chrome-extension/` folder.
3. Click the VerbaHuman extension icon, confirm your deployed Web App URL, and click **Grab Selection** → **Open & Humanize**.

