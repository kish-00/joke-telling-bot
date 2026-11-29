export class UI {
  constructor(root = document) {
    this.elements = {
      joke: root.getElementById("joke"),
      status: root.getElementById("status"),
      newJoke: root.getElementById("new-joke"),
      speechToggle: root.getElementById("speech-toggle"),
      speechStop: root.getElementById("speech-stop"),
      speechReplay: root.getElementById("speech-replay"),
      category: root.getElementById("category"),
      safeMode: root.getElementById("safe-mode"),
      voice: root.getElementById("voice"),
      rate: root.getElementById("rate"),
      pitch: root.getElementById("pitch"),
      volume: root.getElementById("volume"),
      themeToggle: root.getElementById("theme-toggle")
    };
  }

  setJoke(joke) {
    if (!joke) {
      this.elements.joke.replaceChildren();
      return;
    }

    const fragment = document.createDocumentFragment();

    if (joke.type === "twopart") {
      const setup = document.createElement("p");
      setup.className = "setup";
      setup.textContent = joke.setup;

      const delivery = document.createElement("p");
      delivery.className = "delivery";
      delivery.textContent = joke.delivery;

      fragment.append(setup, delivery);
    } else {
      const text = document.createElement("p");
      text.className = "single";
      text.textContent = joke.text;
      fragment.append(text);
    }

    this.elements.joke.replaceChildren(fragment);
  }

  setStatus(message = "", variant = "info") {
    const status = this.elements.status;
    status.textContent = message;
    status.classList.remove("error", "success");

    if (variant === "error") {
      status.classList.add("error");
    }

    if (variant === "success") {
      status.classList.add("success");
    }
  }

  setBusy(isBusy) {
    const button = this.elements.newJoke;
    button.disabled = isBusy;
    button.textContent = isBusy ? "Thinking…" : "Tell me a joke";
  }

  setSpeechState(state) {
    const toggle = this.elements.speechToggle;

    if (state === "speaking") {
      toggle.textContent = "Pause";
      return;
    }

    if (state === "paused") {
      toggle.textContent = "Resume";
      return;
    }

    if (state === "error") {
      toggle.textContent = "Retry";
      return;
    }

    toggle.textContent = "Play";
  }

  setSpeechSupported(isSupported) {
    const { speechToggle, speechStop, speechReplay } = this.elements;

    [speechToggle, speechStop, speechReplay].forEach((button) => {
      button.disabled = !isSupported;
    });

    if (!isSupported) {
      speechToggle.textContent = "Speech unavailable";
    }
  }

  setSpeechControlsEnabled(isEnabled) {
    const { speechToggle, speechStop, speechReplay } = this.elements;

    [speechToggle, speechStop, speechReplay].forEach((button) => {
      button.disabled = !isEnabled;
    });
  }

  populateVoices(voices, selectedVoiceURI = "") {
    const select = this.elements.voice;
    select.replaceChildren();

    const defaultOption = document.createElement("option");
    defaultOption.value = "";
    defaultOption.textContent = "Browser default voice";
    select.append(defaultOption);

    const uniqueVoices = new Map();

    voices.forEach((voice) => {
      if (!uniqueVoices.has(voice.voiceURI)) {
        uniqueVoices.set(voice.voiceURI, voice);
      }
    });

    Array.from(uniqueVoices.values())
      .sort((a, b) => a.name.localeCompare(b.name))
      .forEach((voice) => {
        const option = document.createElement("option");
        option.value = voice.voiceURI;
        option.textContent = `${voice.name} (${voice.lang})`;
        select.append(option);
      });

    const hasSelectedVoice = uniqueVoices.has(selectedVoiceURI);
    select.value = hasSelectedVoice ? selectedVoiceURI : "";
  }

  setCategoryOptions(categories, selected = "Any") {
    const select = this.elements.category;
    select.replaceChildren();

    categories.forEach((category) => {
      const option = document.createElement("option");
      option.value = category;
      option.textContent = category;
      select.append(option);
    });

    select.value = categories.includes(selected) ? selected : "Any";
  }

  setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    this.elements.themeToggle.querySelector("span").textContent =
      theme === "light" ? "🌙" : "☀️";
    this.elements.themeToggle.setAttribute(
      "aria-label",
      theme === "light" ? "Toggle dark mode" : "Toggle light mode"
    );
  }

  getTheme() {
    return document.documentElement.dataset.theme === "light"
      ? "light"
      : "dark";
  }
}
