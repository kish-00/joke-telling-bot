import { fetchJoke, supportedCategories } from "./api.js";
import { SpeechController } from "./speech.js";
import { loadSettings, saveSettings } from "./settings.js";
import { UI } from "./ui.js";

const ui = new UI();
const speech = new SpeechController();
let settings = loadSettings();
let currentJoke = null;

function speakCurrentJoke() {
  if (!currentJoke || !speech.supported) {
    return;
  }

  const parts =
    currentJoke.type === "twopart"
      ? [currentJoke.setup, currentJoke.delivery]
      : [currentJoke.text];

  speech.speak(parts, {
    voiceURI: settings.voiceURI,
    rate: settings.rate,
    pitch: settings.pitch,
    volume: settings.volume
  });
}

async function loadJoke() {
  ui.setBusy(true);
  ui.setStatus("");
  speech.stop();

  try {
    const joke = await fetchJoke({
      category: settings.category,
      safeMode: settings.safeMode
    });

    currentJoke = joke;
    ui.setJoke(joke);

    if (joke.source === "fallback") {
      ui.setStatus("Showing an offline joke.", "success");
    } else {
      ui.setStatus("");
    }

    speakCurrentJoke();
  } catch (error) {
    ui.setStatus(error.message, "error");
  } finally {
    ui.setBusy(false);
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

  ui.elements.category.addEventListener("change", (event) => {
    settings.category = event.target.value;
    persistSettings();
  });

  ui.elements.safeMode.addEventListener("change", (event) => {
    settings.safeMode = event.target.checked;
    persistSettings();
  });
}

function initSpeech() {
  ui.setSpeechSupported(speech.supported);

  if (!speech.supported) {
    ui.setStatus("Speech synthesis isn’t supported in this browser.", "error");
    return;
  }

  const updateVoices = (voices) => {
    ui.populateVoices(voices, settings.voiceURI);
  };

  updateVoices(speech.getVoices());
  speech.onVoicesChanged(updateVoices);
  speech.onStateChange((state) => {
    ui.setSpeechState(state);

    if (state === "error") {
      ui.setStatus("Speech failed. Try replaying the joke.", "error");
    }
  });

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
}

function init() {
  initTheme();
  initJokeControls();
  initSettingsForm();
  initSpeech();
  registerServiceWorker();
}

init();
