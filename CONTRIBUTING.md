# Contributing to Got Jokes

Thanks for helping improve Got Jokes. This project is intentionally small and dependency-free at runtime, so contributions should keep it simple, accessible, and easy to deploy as a static site.

## Before you start

- Check existing issues and pull requests to avoid duplicate work.
- For large changes, open an issue first so the approach can be discussed.
- All contributions are welcome: bug fixes, accessibility improvements, tests, docs, and small feature enhancements.

## Development setup

You need Node.js 22 or newer.

```bash
git clone https://github.com/kish-00/joke-telling-bot.git
cd joke-telling-bot
npm install
npm start
```

Open http://localhost:5173.

Because the app uses ES modules and a service worker, do not open `index.html` directly from disk. Serve the directory over HTTP.

If you do not want to use `npm start`, this also works:

```bash
python3 -m http.server 5173
```

## Branching

- `main` is the default branch and represents the deployed site.
- Create a focused branch for your work:

```bash
git checkout -b fix/voice-list-duplicates
```

or

```bash
git checkout -b feature/favorites
```

Keep each pull request focused on one concern.

## Making changes

### Code style

- Use plain JavaScript ES modules. Do not add runtime dependencies without discussing it first.
- Prefer small, clear functions over clever abstractions.
- Keep the app working without JavaScript-dependent inline styles.
- Use `textContent` for joke text. Never render API data with `innerHTML`.
- Follow the existing file layout:

```text
src/api.js          JokeAPI requests and joke normalization
src/speech.js       Web Speech API wrapper
src/settings.js     localStorage-backed preferences
src/reactions.js    Verdict storage and weighted joke picking
src/ui.js           DOM rendering helpers
src/main.js         App wiring
src/fallbackJokes.js Offline and classics joke collections
styles/main.css     Design system and layout
sw.js               Offline app shell cache
tests/              Node tests
```

### Accessibility

The project aims to stay keyboard-friendly and screen-reader friendly. When changing UI:

- Label every control.
- Keep joke output in an `aria-live` region.
- Maintain visible focus states.
- Check color contrast in both themes.
- Respect `prefers-reduced-motion`.
- Do not rely on color alone to communicate state.

### Safe mode and categories

- Safe mode and flag blacklisting should stay enabled by default.
- The source of truth for supported categories is `supportedCategories` in `src/api.js`.
- If you add a category, also update the static options in `index.html` so the non-enhanced markup stays sensible.
- Offline jokes live in `src/fallbackJokes.js`. Keep them family-friendly and assign the correct category.

### Adding jokes and giving credit

Fallback jokes live in `src/fallbackJokes.js`. The credit line under a joke only appears when a **named human** is credited — anonymous material shows no credit.

- When the joke is yours, set `author` to your name or handle, for example `"kish-00"`, and set `url` to the page the credit should link to. The UI renders it as a clickable "By kish-00".
- Anonymous folk jokes get **no** `author` field. Note their history in an `origin` field instead, for example `"Folk joke in print since the 1800s"`. `origin` is provenance kept for the record; it is not displayed without an author.
- Do not add jokes copied from copyrighted material. Verbatim routines, bits, or quotes from living or estate-managed comedians are not acceptable, even with credit. Original material, folk tradition, and your own jokes are the only kinds that ship.
- Keep `source` untouched — it is the provider marker (`jokeapi`/`fallback`) set by the pickers, not part of the joke data.

### Voice

Voice is off by default. The `Play / Stop / Replay` controls and voice settings are hidden until the user turns the Voice slide switch on in Settings. When voice is enabled, the bot speaks the joke currently on screen. Any new voice-related UI must stay hidden when voice is disabled.

Voice uses the browser-native Web Speech API and installed system voices only. There is no bundled, remote, or server-side TTS fallback.

#### Speech controller contract

`src/speech.js` exposes a capability-first controller:

- `supported` — true only when `speechSynthesis` and `SpeechSynthesisUtterance` exist. This is API support, not voice availability.
- `capability` — `unsupported`, `loading`, `ready`, or `no-voices`. An empty initial voice list waits up to 3 seconds for `voiceschanged` before reporting `no-voices`, which is recoverable.
- `state` — `idle`, `queued`, `speaking`, `paused`, or `error`.
- `speak()` handles synchronous throws, rejected promises, interruption, cancellation, and stale callbacks from replaced requests.
- `stop()` invalidates pending callbacks before canceling playback.
- Retry after a failure is explicit — the controller never auto-replays speech that may already be playing.

Host setup (such as Brave's `--enable-speech-dispatcher` flag on Linux) belongs outside web code. Web code must not launch processes or reconfigure the host.


### Verdicts

Users can mark jokes as killed or bombed. Verdicts live in `localStorage` under `got-jokes:reactions` and are read by the weighted picker in `src/reactions.js`:

- Bombed jokes are skipped while alternatives exist, then served uniformly rather than never.
- Killed jokes are weighted higher so the bot repeats what the audience liked.

Rating a joke is visual-only feedback (icon swap plus a floating reaction emoji). The status line is reserved for offline, speech, and API messages — do not write verdict feedback into it. Screen-reader users get the same information from `#verdict-announcement`, a visually-hidden live region that `ui.announceVerdict()` writes to. Any animation added there must respect `prefers-reduced-motion` and stay decorative.

### Service worker

Fetches are **network-first**: navigations and assets always try the network, and the cache answers only when offline. This keeps deploys visible on the very next load.

If you add or rename a cached asset:

1. Add it to `APP_SHELL` in `sw.js`.
2. Increment `CACHE_VERSION` in `sw.js`.
3. Test that the app still works offline after a hard refresh.

## Testing

Run all checks before opening a pull request:

```bash
npm install
npm test
```

`npm test` runs:

- ESLint via `npm run lint`
- Node tests in `tests/`

### What to test

Add or update tests when you change:

- JokeAPI URL construction
- Joke response normalization
- Error handling
- Settings parsing or defaults
- Speech controller lifecycle (voices discovery, speak failures, retry, cancellation)

Speech tests use a fake browser host injected into `SpeechController`. Never patch browser prototypes or rely on wrapper-specific bypasses.

For UI changes, include manual verification steps in the pull request. Browser automation can be added later if the test surface grows.

### Manual speech verification

Before opening a pull request that touches speech:

1. Confirm voice panels stay hidden when Voice is off.
2. Confirm automatic narration and Play both speak after Voice is enabled.
3. Confirm Pause, Resume, Stop, and Replay behave correctly.
4. Confirm a speak failure shows a recoverable error and Retry recovers.
5. On Linux, confirm Brave launched with `--enable-speech-dispatcher` reports a non-empty voice list and produces audible output. By default this is espeak-ng (robotic); if Piper is installed per the README, select "Alba (Piper)" from the voice list and confirm clearer output.

## Pull requests

A good pull request includes:

- A short description of the change
- Why the change is needed
- How it was tested
- Screenshots or screen recordings for visible UI changes
- Any follow-up work or known limitations

Use an imperative, present-tense commit message, for example:

```text
Fix duplicate voice options
Add favorites to settings panel
Document service worker cache updates
```

Avoid bundling unrelated changes into one pull request.

## Reporting bugs

Use the bug report issue template and include:

- Browser and version
- Operating system
- Steps to reproduce
- Expected and actual behavior
- Console errors, if any
- Selected speech voice, if the issue involves audio

## Deployment

Merging to `main` runs CI and deploys the site through GitHub Actions. You do not need to deploy manually.

If a deployment fails, check the Actions tab for the `CI` and `Deploy to GitHub Pages` workflows.

## License

By contributing, you agree that your contribution will be licensed under the project's MIT License.
