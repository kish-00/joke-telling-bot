# Changelog

## Unreleased

- Voice is now a slide switch and is off by default — the `Play / Stop / Replay` controls and voice settings stay hidden until the user turns Voice on; unsupported browsers show a muted hint next to the switch instead of a red status
- Reworked `src/speech.js` as a capability-first controller separating API support, voice readiness, and playback state; speech now waits up to 3 seconds for asynchronous voice discovery and reports a recoverable `no-voices` state instead of failing silently
- `speak()` now handles synchronous throws, rejected promises, interruption, cancellation, and stale callbacks from replaced requests without escaping or leaving a false speaking state
- Retry after a speak failure is explicit and never auto-replays audio that may already be playing
- Utterances now speak with the joke's language (`en` from JokeAPI, otherwise the document language) and name native error codes (`synthesis-unavailable`, `voice-unavailable`, `language-unavailable`, `audio-busy`, `audio-hardware`, `network`, `text-too-long`) so failures diagnose themselves instead of reporting a generic "Speech failed."
- Voice quality: espeak-ng (the default Linux engine) sounds robotic. Documented installing Piper neural TTS (`en_GB-alan-medium`, male Great Britain / London-area English) through a user-local speech-dispatcher `sd_generic` module for a clearer voice, selectable as "Alan (Piper)" in the app's voice list.
- Speech status and errors are surfaced through one atomic status snapshot; the UI renders distinct hints for unsupported, voice discovery, no voices, and speak failures
- Removed the "Showing a bundled joke." status message — offline fallback jokes now appear silently
- Benign `interrupted`/`canceled` speech errors no longer show as failures
- Credit lines link to the credited author's page; removed the Comedy legends panel
- Documented Linux Brave speech-dispatcher setup (`--enable-speech-dispatcher`) in README and CONTRIBUTING
- Service worker now fetches same-origin assets network-first with cache fallback, fixing a stale-stylesheet bug where the precache pinned an old `styles/main.css` for the session
- Verdict buttons are now icon-only: Like morphs 👍 to 😂 and floats a laughing emoji over the joke card; Bomb morphs 💣 to 💥 and floats an explosion emoji, with a shake instead of a pop
- Reaction motion, timing, and randomized variants are modeled on YouTube's reaction animation; everything respects `prefers-reduced-motion`
- Verdict feedback is now motion-only on screen — status line reserved for offline and error messages, with a visually-hidden live region announcing verdicts to screen readers

## 0.2.0 — 2026-12-14

- Added 👍/💣 verdict buttons; bombed jokes are re-served less often and liked ones more often via weighted picking (`src/reactions.js`)
- Added the Classics category with public-domain folk jokes
- Added credit lines for named authors
- Expanded README with architecture, deployment, troubleshooting, and browser support details
- Added `CONTRIBUTING.md` with development, testing, and pull request guidelines
- Added bug report and feature request issue templates
- Added a pull request template

## 0.1.0

- Refactored the app into modular JavaScript
- Added accessible, responsive, themeable UI
- Added safe mode and category filtering
- Added support for single and two-part jokes
- Added speech playback controls
- Added offline joke fallback
- Added PWA manifest, icons, and service worker
- Added GitHub Actions CI and GitHub Pages deployment
