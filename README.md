# VerbaHuman — Free AI-to-Human Studio (Zero API Keys Required)

An open-source, multilingual AI-to-human text conversation and naturalization studio built for empathetic, context-aware, high-originality writing. **Works 100% free with zero API keys required** across Web, Localhost, Windows, macOS, Linux, Android, and Chrome/Edge Extension.

## Direct Web URL & Downloads

- **Live Web App (No Setup / No API Key):** https://gujjumohitreddy.github.io/AI_to_Human/
- **Repository:** https://github.com/gujjumohitreddy/AI_to_Human

| Platform | Package / Method | Download / Open |
| --- | --- | --- |
| **Web URL** | Works directly in any browser (Zero-Key Free Mode) | [Open Web App](https://gujjumohitreddy.github.io/AI_to_Human/) |
| **Windows** | Portable Desktop App Launcher (`VerbaHuman-Windows-v2.0.0.zip`) | [Download for Windows](https://github.com/gujjumohitreddy/AI_to_Human/releases/latest/download/VerbaHuman-Windows-v2.0.0.zip) |
| **macOS** | Mac App Launcher Bundle (`VerbaHuman-macOS-v2.0.0.zip`) | [Download for macOS](https://github.com/gujjumohitreddy/AI_to_Human/releases/latest/download/VerbaHuman-macOS-v2.0.0.zip) |
| **Linux** | Desktop Bundle & Launcher (`VerbaHuman-Linux-v2.0.0.tar.gz`) | [Download for Linux](https://github.com/gujjumohitreddy/AI_to_Human/releases/latest/download/VerbaHuman-Linux-v2.0.0.tar.gz) |
| **Android** | Installable PWA + Offline Bundle (`VerbaHuman-Android-PWA-v2.0.0.zip`) | [Download for Android](https://github.com/gujjumohitreddy/AI_to_Human/releases/latest/download/VerbaHuman-Android-PWA-v2.0.0.zip) |
| **Chrome / Edge Extension** | Manifest V3 Extension (`VerbaHuman-Chrome-Extension-v2.0.0.zip`) | [Download Extension](https://github.com/gujjumohitreddy/AI_to_Human/releases/latest/download/VerbaHuman-Chrome-Extension-v2.0.0.zip) |

## Project Highlights

- **100% Free & Zero API Keys Needed:** Built-in deterministic de-AI & cadence engine runs locally in the browser, extension, desktop bundles, and server with zero API keys, zero rate limits, and zero sign-ups. (Optional Gemini API key support is still available under **Apps & Setup** if you ever want multi-pass LLM translation.)
- **Humanize Studio:** Strips LLM clichés, chatbot preambles/outros, markdown clutter, em-dashes, participial tails, and uniform sentence pacing, with selectable modes (`Natural`, `Empathetic`, `Concise`, `Fluency`, `Formal`, `Academic`), side-by-side word diffs, and Pinpoint AI sentence alternatives.
- **Originality & AI-Risk Audit:** Deterministic linguistic engine measuring 3-gram source overlap (`100 - overlap%`), sentence-length burstiness, lexical diversity, and estimated AI-detector pattern risk.
- **Empathetic Multilingual Conversation:** Reply Coach & dialogue workspace with tone-steering and local session archive in browser storage.
- **Works Everywhere:** Direct Web URL, Localhost (`npm run dev`), Chrome/Edge Extension (right-click context menu + direct popup rewrite + replace-on-page), and installable PWA App with Android Share Target.

## Run Locally (Optional Developer Setup)

```bash
git clone https://github.com/gujjumohitreddy/AI_to_Human.git
cd AI_to_Human
npm install
npm test
npm run dev
```

Open `http://localhost:3000` in your browser — works immediately without any `.env` or API key.

## Install as Mobile / Desktop App (PWA)

- **Android (Chrome):** Open https://gujjumohitreddy.github.io/AI_to_Human/ in Chrome, tap **Install App** (or `⋮` → **Install app**) to install it as a standalone app with Android Share Target support.
- **iOS (Safari):** Open the Web URL in Safari, tap **Share** → **Add to Home Screen**.
- **Desktop (Chrome / Edge):** Click **Install App** in the top bar or download the **Windows / macOS / Linux** release bundle above.

## Chrome / Edge Extension Setup

1. Download [VerbaHuman-Chrome-Extension-v2.0.0.zip](https://github.com/gujjumohitreddy/AI_to_Human/releases/latest/download/VerbaHuman-Chrome-Extension-v2.0.0.zip) and unzip it (or use the `chrome-extension/` folder).
2. Open `chrome://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select the unzipped folder.
4. Highlight text on any page and click the extension icon → **Grab Selection** → **Humanize Free** (or right-click selected text → **Humanize with VerbaHuman**).
