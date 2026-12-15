import { fetchJoke, supportedCategories } from "./api.js";
import { SpeechController } from "./speech.js";
import { loadSettings, saveSettings } from "./settings.js";
import { UI } from "./ui.js";
import {
  clearReaction,
  loadReactions,
  setReaction
} from "./reactions.js";
import { randomClassicsJoke } from "./fallbackJokes.js";

const ui = new UI();
const speech = new SpeechController();
let settings = loadSettings();
let currentJoke = null;
let reactions = loadReactions();

// Roughly one in five "Any" requests is served from the local classics
// collection so the category stays discoverable while online.
const CLASSICS_SHARE = 0.2;

const SPEECH_ERROR_MESSAGES = {
  "no-voices": "No system voices are available. Install one, then retry.",
  "voice-discovery-failed": "Speech voices could not be read from the browser. Try again.",
  "not-allowed": "Speech was blocked by the browser. Allow speech, then retry.",
  "synthesis-failed": "Speech synthesis failed. Try replaying the joke.",
  "synthesis-unavailable": "This browser has no speech engine. On Linux Brave, relaunch with --enable-speech-dispatcher.",
  "voice-unavailable": "The selected voice is unavailable. Choose another voice and retry.",
  "language-unavailable": "No installed voice supports this language. Choose another voice and retry.",
  "audio-busy": "The audio device is busy. Try again in a moment.",
  "audio-hardware": "The audio device could not be used. Check your sound output and retry.",
  "network": "The speech service could not be reached. Check your connection and retry.",
  "text-too-long": "This joke is too long for the speech engine. Try a shorter joke.",
  "cancel-failed": "Speech could not stop current playback. Try again.",
  "speak-failed": "Speech failed ({code}). Try replaying the joke."
};

let lastSpeechErrorMessage = "";

function speakCurrentJoke() {
  if (!currentJoke || !speech.supported || !settings.voiceEnabled) {
    return;
  }

  const parts =
    currentJoke.type === "twopart"
      ? [currentJoke.setup, currentJoke.delivery]
      : [currentJoke.text];

  speech.speak(parts, {
    voiceURI: settings.voiceURI,
    lang: currentJoke.lang || document.documentElement.lang,
    rate: settings.rate,
    pitch: settings.pitch,
    volume: settings.volume
  });
}

async function loadJoke() {
  ui.setBusy(true);
  ui.setStatus("");
  ui.setVerdictControlsEnabled(false);
  speech.stop();

  try {
    let joke;

    if (settings.category === "Any" && Math.random() < CLASSICS_SHARE) {
      joke = randomClassicsJoke(reactions);
    } else {
      joke = await fetchJoke({
        category: settings.category,
        safeMode: settings.safeMode,
        reactions
      });
    }

    currentJoke = joke;
    ui.setJoke(joke);
    // Restore the saved verdict without replaying the animation — it
    // should only play on an actual rating action.
    ui.setReactionState(reactions[joke.id], { animate: "none" });

    speakCurrentJoke();
  } catch (error) {
    ui.setVerdictControlsEnabled(Boolean(currentJoke));
    ui.setStatus(error.message, "error");
  } finally {
    ui.setBusy(false);
  }
}

function rateJoke(verdict) {
  if (!currentJoke) {
    return;
  }

  const previous = reactions[currentJoke.id];
  const isSameVerdict = Boolean(previous) && previous.verdict === verdict;

  if (isSameVerdict) {
    reactions = clearReaction(currentJoke.id);
    ui.setReactionState(reactions[currentJoke.id], { animate: "none" });
    ui.announceVerdict("Verdict cleared — it’s back in the rotation.");
    return;
  }

  reactions = setReaction(currentJoke.id, verdict);
  const isGood = verdict === "good";

  ui.setReactionState(reactions[currentJoke.id]);
  // The animated emoji is the feedback; the visible status line stays
  // reserved for real messages (offline, speech, and API errors).
  ui.spawnReaction(isGood ? "😂" : "💥");
  ui.announceVerdict(isGood ? "Marked as a keeper." : "Bombed.");
}

function toggleVoice(isEnabled) {
  settings.voiceEnabled = isEnabled;
  persistSettings();

  ui.setVoiceEnabled(isEnabled);

  if (isEnabled) {
    speakCurrentJoke();
  } else {
    speech.stop();
  }
}

function persistSettings() {
  saveSettings(settings);
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    return;
  }

  if (!location.protocol.startsWith("http")) {
    return;
  }

  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      // The app still works without offline support.
    });
  });
}

function initTheme() {
  ui.setTheme(settings.theme);

  ui.elements.themeToggle.addEventListener("click", () => {
    const nextTheme = ui.getTheme() === "light" ? "dark" : "light";
    settings.theme = nextTheme;
    ui.setTheme(nextTheme);
    persistSettings();
  });
}

function initJokeControls() {
  ui.elements.newJoke.addEventListener("click", loadJoke);

  ui.elements.verdictGood.addEventListener("click", () => rateJoke("good"));
  ui.elements.verdictBomb.addEventListener("click", () => rateJoke("bomb"));

  ui.elements.category.addEventListener("change", (event) => {
    settings.category = event.target.value;
    persistSettings();
  });

  ui.elements.safeMode.addEventListener("change", (event) => {
    settings.safeMode = event.target.checked;
    persistSettings();
  });

  ui.elements.voiceToggle.addEventListener("change", (event) => {
    toggleVoice(event.target.checked);
  });
}

function handleSpeechStatus(status) {
  ui.setSpeechStatus(status);

  if (status.error) {
    const message = (
      SPEECH_ERROR_MESSAGES[status.error.code] ||
      SPEECH_ERROR_MESSAGES["speak-failed"]
    ).replace("{code}", status.error.code);

    ui.setStatus(message, "error");
    lastSpeechErrorMessage = message;
    return;
  }

  if (lastSpeechErrorMessage) {
    ui.setStatus("");
    lastSpeechErrorMessage = "";
  }
}

function initSpeech() {
  ui.setSpeechStatus(speech.getStatus());

  // Re-apply voice state now that capability is known so the disabled switch,
  // support hint, and controls reflect the real browser state.
  ui.setVoiceEnabled(settings.voiceEnabled);

  const updateVoices = (voices) => {
    ui.populateVoices(voices, settings.voiceURI);
  };

  updateVoices(speech.getVoices());
  speech.onVoicesChanged(updateVoices);
  speech.onStatusChange(handleSpeechStatus);

  ui.elements.speechToggle.addEventListener("click", () => {
    speech.toggle();
  });

  ui.elements.speechStop.addEventListener("click", () => {
    speech.stop();
  });

  ui.elements.speechReplay.addEventListener("click", () => {
    speech.replay();
  });

  ui.elements.voice.addEventListener("change", (event) => {
    settings.voiceURI = event.target.value;
    persistSettings();
  });

  ui.elements.rate.addEventListener("input", (event) => {
    settings.rate = Number(event.target.value);
    persistSettings();
  });

  ui.elements.pitch.addEventListener("input", (event) => {
    settings.pitch = Number(event.target.value);
    persistSettings();
  });

  ui.elements.volume.addEventListener("input", (event) => {
    settings.volume = Number(event.target.value);
    persistSettings();
  });
}

function initSettingsForm() {
  ui.setCategoryOptions(supportedCategories, settings.category);
  ui.elements.rate.value = settings.rate;
  ui.elements.pitch.value = settings.pitch;
  ui.elements.volume.value = settings.volume;
  ui.elements.safeMode.checked = settings.safeMode;
  ui.setVoiceEnabled(settings.voiceEnabled);
}

function init() {
  initTheme();
  initJokeControls();
  initSettingsForm();
  initSpeech();
  registerServiceWorker();
}

init();
