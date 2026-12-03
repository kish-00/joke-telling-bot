# Got Jokes

[![CI](https://github.com/kish-00/joke-telling-bot/actions/workflows/ci.yml/badge.svg)](https://github.com/kish-00/joke-telling-bot/actions/workflows/ci.yml)
[![Deploy to GitHub Pages](https://github.com/kish-00/joke-telling-bot/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/kish-00/joke-telling-bot/actions/workflows/deploy-pages.yml)

A tiny browser-based joke-telling bot with speech synthesis, safe-mode jokes, category filters, and offline support.

Live demo: https://kish-00.github.io/joke-telling-bot/

## Features

- Fetches jokes from [JokeAPI v2](https://v2.jokeapi.dev/)
- Supports single and two-part jokes
- Category filtering
- Safe-mode filtering by default
- Browser text-to-speech controls
- Voice, rate, pitch, and volume settings
- Light and dark themes
- Offline joke fallback
- Installable as a PWA
- Accessible, responsive UI
- No backend and no runtime dependencies

## Quick start

Requirements: Node.js 22 or newer.

```bash
git clone https://github.com/kish-00/joke-telling-bot.git
cd joke-telling-bot
npm install
npm start
```

Open http://localhost:5173.

The app uses ES modules and a service worker, so it must be served over HTTP. Opening `index.html` directly from disk will not work correctly.

If you prefer not to use `npm start`:

```bash
python3 -m http.server 5173
```

## Testing

```bash
npm test
```

This runs ESLint and the Node test suite. All checks must pass before a pull request is merged.

## Project structure

```text
.
├── index.html                  Semantic page shell
├── styles/main.css             Design tokens, themes, and layout
├── src/
│   ├── main.js                 App wiring and event handlers
│   ├── api.js                  JokeAPI client and normalization
│   ├── speech.js               Web Speech API wrapper
│   ├── settings.js             localStorage-backed preferences
│   ├── ui.js                   DOM rendering helpers
│   └── fallbackJokes.js        Small offline joke set
├── assets/                     Robot image in WebP and GIF formats
├── tests/                      Node tests
├── sw.js                       Offline app shell cache
├── manifest.webmanifest        PWA manifest
├── favicon.svg                 Favicon
└── .github/workflows/          CI and Pages deployment
```

## How it works

```text
Tell me a joke
      │
      ▼
fetchJoke()
      │
      ├── JokeAPI v2 ──► normalizeJoke()
      │
      └── unavailable ─► randomFallbackJoke()
      │
      ▼
ui.setJoke()
      │
      ▼
speech.speak()
```

Safe mode is enabled by default. Potentially sensitive flags are blacklisted so the default experience stays family-friendly.

## PWA and offline support

The service worker caches the app shell so the site can load offline. If JokeAPI cannot be reached, the app serves a joke from the bundled fallback list and shows an offline status message.

When adding or renaming cached assets:

1. Add the file to `APP_SHELL` in `sw.js`.
2. Increment `CACHE_VERSION` in `sw.js`.

## Deployment

Merging to `main` runs CI and deploys the site automatically through GitHub Actions.

- `ci.yml` runs linting and tests on pushes and pull requests.
- `deploy-pages.yml` publishes the static site to GitHub Pages on pushes to `main`.

Manual deployment is also available with the `Deploy to GitHub Pages` workflow dispatch.

## Browser support

The app works in modern versions of Chrome, Edge, Firefox, and Safari.

Text-to-speech availability depends on the browser and installed system voices. If the Web Speech API is unavailable, the app still displays jokes and disables speech controls.

Service workers require HTTPS or `localhost`.

## Troubleshooting

### No voices appear in the voice list

Some browsers load voices asynchronously or only expose them after a short delay. The app listens for `voiceschanged`, but you may need to reload the page once in browsers that populate voices late.

### Speech does not play

Check that:

- Speech is not muted on your device.
- Your browser supports the Web Speech API.
- A system voice is installed.
- The browser has not blocked audio playback.

### An offline joke appears

This means JokeAPI could not be reached. The app falls back to a bundled joke so it remains usable offline.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for development workflow, code style, testing expectations, and pull request guidelines.

Bug reports and feature requests are welcome through the issue templates.

## License

MIT. See [LICENSE](./LICENSE).
