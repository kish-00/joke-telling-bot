# Got Jokes

A tiny browser-based joke-telling bot with speech synthesis, safe-mode jokes, category filters, and offline support.

Live demo: https://kish-00.github.io/JokeTellingBot/

## Features

- Fetches jokes from [JokeAPI v2](https://v2.jokeapi.dev/)
- Supports single and two-part jokes
- Category filtering
- Safe-mode filtering by default
- Browser text-to-speech controls
- Voice, rate, pitch, and volume settings
- Light/dark theme
- Offline joke fallback
- Installable as a PWA
- Accessible, responsive UI
- No backend and no runtime dependencies

## Local development

Because the app uses ES modules and a service worker, serve it over HTTP rather than opening `index.html` directly.

```bash
npm start
```

Then open http://localhost:5173.

Alternatively:

```bash
python3 -m http.server 5173
```

## Testing

```bash
npm install
npm test
```

## API

The app uses [JokeAPI v2](https://v2.jokeapi.dev/). Safe mode is enabled by default and potentially sensitive flags are blacklisted.

## License

MIT. See [LICENSE](./LICENSE).
