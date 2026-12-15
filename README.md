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
- Voice, rate, pitch, and volume settings — voice is off by default; reveal it with the slide switch in Settings to speak jokes
- 👍/💣 verdicts — mark a joke as a keeper or a bomb and the bot re-serves accordingly
- A "Classics" category of public-domain folk jokes
- Joke credits shown under every joke — credited authors link to their page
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
│   ├── reactions.js            Verdict storage and weighted joke picking
│   ├── ui.js                   DOM rendering helpers
│   └── fallbackJokes.js        Offline, classics, and community joke set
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

## Verdicts and how the bot learns

Every joke gets a **Killed** (👍) or **Bombed** (💣) verdict once one is on screen. Verdicts are stored per browser in `localStorage` under `got-jokes:reactions` — there is no backend, so ratings are personal to each visitor.

When the bot picks a joke from its local collections (`src/fallbackJokes.js`), `pickWeightedJoke` in `src/reactions.js` skews the choice:

- Bombed jokes are skipped while any unrated or liked alternatives remain. If every joke in the pool is bombed, the bot serves uniformly instead of refusing.
- Jokes you killed are three times as likely to come back.
- Unrated jokes are unchanged.

### The reaction animation

Rating a joke is all motion, no chatter — the status line stays reserved for offline and error messages.

- **Like** morphs the button from 👍 to 😂 and floats a large 😂 up over the joke card, shrinking and fading out. **Bomb** morphs 💣 to 💥 and floats 💥 with the same motion, and the button shakes instead of popping.
- The floating emoji uses three randomized distance/duration variants, so consecutive reactions never look identical. The motion, timing, and variant pattern are modeled on YouTube's reaction animation.
- Screen readers still get told: verdicts are announced through a visually-hidden live region, so the animation is decorative, never load-bearing.
- Under `prefers-reduced-motion`, the emoji appears in place without traveling and the pop/shake are skipped.

## Jokes and credits

Fallback jokes live in `src/fallbackJokes.js`. A credit line appears under a joke only when a **named human** is credited — community submissions carry an `author` field (your handle) and the bot renders it as "By {handle}". Anonymous folk jokes deliberately carry no `author`, so they show no credit line at all rather than a placeholder. Their history lives in an `origin` field kept for the record.

Jokes from JokeAPI arrive without any author, so they show no credit line either.

Only original, folk-tradition, and community-submitted jokes ship. Verbatim routines from comedians are not included, even with credit.

## PWA and offline support

The service worker caches the app shell so the site can load offline. If JokeAPI cannot be reached, the app serves a joke from the bundled fallback list and shows an offline status message.

Fetches are **network-first**: navigations and assets always try the network, and the cache answers only when you are offline. That keeps deploys visible on the very next load — an earlier cache-first asset strategy once pinned a stale stylesheet for the length of a session.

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

Voice is off by default. Reveal the speech controls with the Voice slide switch in Settings; enabling it speaks the joke currently on screen.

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

#### Linux: Brave and Chromium require speech-dispatcher

On Linux, Chromium-based browsers (including Brave) only expose Web Speech voices when launched with `--enable-speech-dispatcher` and a working `speech-dispatcher` socket. If `speechSynthesis.getVoices()` returns an empty list:

1. Make sure `speech-dispatcher` is installed and running:

   ```bash
   sudo apt install speech-dispatcher speech-dispatcher-espeak-ng
   systemctl --user enable --now speech-dispatcher.socket
   ```

2. Launch Brave with the required flag:

   ```bash
   brave-browser-stable --enable-speech-dispatcher
   ```

3. To make the flag persistent, copy the desktop entry and add it to every `Exec=` line:

   ```bash
   cp /usr/share/applications/brave-browser.desktop ~/.local/share/applications/
   sed -i '/^Exec=/{/--enable-speech-dispatcher/!s#brave-browser-stable#brave-browser-stable --enable-speech-dispatcher#;}' \
     ~/.local/share/applications/brave-browser.desktop
   desktop-file-validate ~/.local/share/applications/brave-browser.desktop
   update-desktop-database ~/.local/share/applications
   ```

   Do the same for `com.brave.Browser.desktop` if you use that entry.

4. Verify speech-dispatcher works end to end:

   ```bash
   spd-say -w "Testing speech dispatcher"
   ```

5. Fully close all Brave windows, then relaunch Brave and check `speechSynthesis.getVoices()` in the browser console. The list should be non-empty.

Some browsers load voices asynchronously or only expose them after a short delay. The app listens for `voiceschanged`, but you may need to reload the page once in browsers that populate voices late. On Linux, an empty voice list often means Brave was launched without `--enable-speech-dispatcher`.

### Speech fails with "No system voices are available"

This means the browser supports Web Speech but found no installed system voices. Install a voice package such as `espeak-ng` through `speech-dispatcher-espeak-ng`, then reload the page and retry.

### Speech fails with "Speech was blocked by the browser"

Browsers may block speech until the user interacts with the page. Click "Tell me a joke" or enable Voice first, then retry speech.

### Voice sounds robotic (Linux)

The only system voice installed by default is espeak-ng, a formant synthesizer that sounds robotic. For a clearer, more natural voice, install [Piper](https://github.com/rhasspy/piper) (neural TTS) and expose it through speech-dispatcher:

```bash
# 1. Install Piper
pipx install piper-tts

# 2. Download the en_GB-alan-medium model (male Great Britain / London-area English)
mkdir -p ~/.local/share/piper
curl -fsSL -o ~/.local/share/piper/en_GB-alan-medium.onnx \
  https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_GB/alan/medium/en_GB-alan-medium.onnx
curl -fsSL -o ~/.local/share/piper/en_GB-alan-medium.onnx.json \
  https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_GB/alan/medium/en_GB-alan-medium.onnx.json

# 3. Wrapper: synthesises with Piper, plays via PipeWire (Stop kills playback)
install -m 0755 /dev/stdin ~/.local/bin/piper-speak <<'EOF'
#!/bin/bash
set -u
MODEL="$HOME/.local/share/piper/en_GB-alan-medium.onnx"
CONFIG="$HOME/.local/share/piper/en_GB-alan-medium.onnx.json"
PIPER="$HOME/.local/bin/piper"
rate=""
parts=()
while [ $# -gt 0 ]; do
  case "$1" in
    --rate) rate="${2:-}"; shift 2 ;;
    --rate=*) rate="${1#--rate=}"; shift ;;
    --) shift; while [ $# -gt 0 ]; do parts+=("$1"); shift; done; break ;;
    *) parts+=("$1"); shift ;;
  esac
done
[ "${#parts[@]}" -eq 0 ] && exit 0
text=$(printf '%s ' "${parts[@]}"); text="${text% }"
length_scale=1.0
if [ -n "$rate" ] && [ "$rate" -eq "$rate" ] 2>/dev/null; then
  length_scale=$(awk -v r="$rate" 'BEGIN { v = exp(-r * log(3) / 100); if (v < 0.5) v = 0.5; if (v > 2.0) v = 2.0; printf "%.3f", v }')
fi
tmp_wav="$(mktemp /tmp/piper-speak.XXXXXX.wav)"
trap 'rm -f "$tmp_wav"' EXIT
if ! printf '%s' "$text" | "$PIPER" -m "$MODEL" -c "$CONFIG" --length-scale "$length_scale" -f "$tmp_wav" 2>/dev/null; then
  exit 1
fi
exec {wav_fd}<"$tmp_wav"
rm -f "$tmp_wav"
exec pw-play "/proc/self/fd/$wav_fd" 2>/dev/null
EOF

# 4. speech-dispatcher generic module config
mkdir -p ~/.config/speech-dispatcher/modules
cat > ~/.config/speech-dispatcher/modules/piper.conf <<'EOF'
# Piper neural TTS output module for speech-dispatcher.
Debug 0
GenericExecuteSynth \
"exec __HOME__/.local/bin/piper-speak --rate $RATE \"$DATA\""
GenericCmdDependency "__HOME__/.local/bin/piper-speak"
GenericSoundIconFolder "/usr/share/sounds/sound-icons/"
GenericPunctNone ""
GenericPunctSome "--punct=\"()[]{};:\""
GenericPunctMost "--punct=\"()[]{};:\""
GenericPunctAll "--punct"
GenericStripPunctChars "\"`\\$"
GenericLanguage "en" "en_GB" "utf-8"
GenericLanguage "en" "en_US" "utf-8"
GenericDefaultCharset "utf-8"
AddVoice "en_GB" "MALE1" "Alan (Piper)"
DefaultVoice "Alan (Piper)"
EOF

# 5. Register piper (and keep espeak-ng) in user speech-dispatcher config
# --update=none preserves any existing user configuration.
cp --update=none /etc/speech-dispatcher/speechd.conf ~/.config/speech-dispatcher/speechd.conf
sed -i 's/^# DefaultModule espeak-ng/DefaultModule piper/' ~/.config/speech-dispatcher/speechd.conf
grep -q 'AddModule "piper"' ~/.config/speech-dispatcher/speechd.conf || \
  sed -i '/^#AddModule "voxin"/a AddModule "piper"                     "sd_generic"   "__HOME__\/.config\/speech-dispatcher\/modules\/piper.conf"' \
  ~/.config/speech-dispatcher/speechd.conf
grep -q 'AddModule "espeak-ng"' ~/.config/speech-dispatcher/speechd.conf || \
  sed -i '/AddModule "piper"/a AddModule "espeak-ng"                "sd_espeak-ng" "espeak-ng.conf"' \
  ~/.config/speech-dispatcher/speechd.conf

# Resolve absolute paths for the current user. This is required because the
# systemd user service may not include ~/.local/bin in PATH.
sed -i "s|__HOME__|$HOME|g" \
  ~/.config/speech-dispatcher/modules/piper.conf \
  ~/.config/speech-dispatcher/speechd.conf

# 6. Restart speech-dispatcher so the new module loads
systemctl --user restart speech-dispatcher.service
```

After restarting, verify `spd-say -L | grep -i piper` lists `Alan (Piper)`. Fully close and relaunch Brave (with `--enable-speech-dispatcher`), enable Voice, and choose **Alan (Piper)** from the voice list — the choice persists in `localStorage`.

To go back to espeak-ng, remove the Piper module, restore the default module, restart speech-dispatcher, and relaunch Brave:

```bash
rm -f ~/.config/speech-dispatcher/modules/piper.conf
sed -i '/^AddModule "piper" /d; s/^DefaultModule piper$/# DefaultModule espeak-ng/' \
  ~/.config/speech-dispatcher/speechd.conf
systemctl --user restart speech-dispatcher.service
```

### An offline joke appears

This means JokeAPI could not be reached. The app falls back to a bundled joke so it remains usable offline.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for development workflow, code style, testing expectations, and pull request guidelines.

Bug reports and feature requests are welcome through the issue templates.

## License

MIT. See [LICENSE](./LICENSE).
