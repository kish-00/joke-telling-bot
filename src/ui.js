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
      themeToggle: root.getElementById("theme-toggle"),
      voiceToggle: root.getElementById("voice-toggle"),
      voiceSupportHint: root.getElementById("voice-support-hint"),
      speechControls: root.getElementById("speech-controls"),
      speechSettings: root.getElementById("speech-settings"),
      verdictGood: root.getElementById("verdict-good"),
      verdictBomb: root.getElementById("verdict-bomb"),
      verdictControls: root.getElementById("verdict-controls"),
      verdictReaction: root.getElementById("verdict-reaction"),
      verdictAnnouncement: root.getElementById("verdict-announcement")
    };

    // Capability, playback state, and the current request's error are set
    // atomically by setSpeechStatus(). Visibility remains owned by
    // setVoiceEnabled().
    this.speechStatus = {
      capability: "unsupported",
      state: "idle",
      error: null
    };
    this.voiceEnabled = false;
  }

  setJoke(joke) {
    if (!joke) {
      this.elements.joke.replaceChildren();
      this.elements.verdictControls.hidden = true;
      this.setVerdictControlsEnabled(false);
      this.setReactionState(null);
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

    if (joke.author) {
      const credit = document.createElement("p");
      credit.className = "joke-credit";

      const author = document.createElement(joke.url ? "a" : "span");
      author.textContent = joke.author;
      if (joke.url) {
        author.setAttribute("href", joke.url);
        author.setAttribute("target", "_blank");
        author.setAttribute("rel", "noopener noreferrer");
      }

      credit.append(document.createTextNode("— By "));
      credit.append(author);

      if (joke.origin) {
        credit.append(document.createTextNode(` · ${joke.origin}`));
      }

      fragment.append(credit);
    }

    this.elements.joke.replaceChildren(fragment);
    this.elements.verdictControls.hidden = false;
    this.setVerdictControlsEnabled(true);
    this.setReactionState(null);
  }

  setReactionState(reaction, { animate = "pop" } = {}) {
    const verdict = reaction && reaction.verdict;

    [
      {
        button: this.elements.verdictGood,
        matches: verdict === "good",
        effect: "is-popping"
      },
      {
        button: this.elements.verdictBomb,
        matches: verdict === "bomb",
        effect: "is-shaking"
      }
    ].forEach(({ button, matches, effect }) => {
      button.setAttribute("aria-pressed", String(matches));
      button.classList.remove("is-popping", "is-shaking");

      if (!matches || animate === "none") {
        return;
      }

      // Replay the effect on every verdict application so keyboard
      // activation animates the same way a mouse click does.
      void button.offsetWidth;
      button.classList.add(effect);
      button.addEventListener(
        "animationend",
        () => button.classList.remove(effect),
        { once: true }
      );
    });
  }

  // Floating reaction emoji, styled after the YouTube reaction fountain:
  // rise, shrink, and fade on linear timing with randomized distance and
  // duration so consecutive reactions never look identical.
  spawnReaction(emoji) {
    const layer = this.elements.verdictReaction;

    if (!emoji || !layer) {
      return;
    }

    const variants = ["near", "mid", "far"];
    const variant = variants[Math.floor(Math.random() * variants.length)];

    const anchor = document.createElement("span");
    anchor.className = "verdict-reaction-anchor";

    const bubble = document.createElement("span");
    bubble.className = `verdict-reaction-emoji verdict-reaction-emoji--${variant}`;
    bubble.textContent = emoji;

    anchor.append(bubble);
    layer.append(anchor);

    let done = false;

    const remove = () => {
      if (done) {
        return;
      }

      done = true;
      anchor.remove();
    };

    bubble.addEventListener("animationend", remove, { once: true });
    // Belt and braces: also clear by timer so a skipped animation
    // (reduced motion) never leaves an emoji behind.
    setTimeout(remove, 1400);
  }

  announceVerdict(message) {
    if (!message) {
      return;
    }

    const region = this.elements.verdictAnnouncement;

    if (region) {
      // Clear first so repeated identical verdicts re-announce — live
      // regions only fire when their text changes.
      region.textContent = "";
      void region.offsetWidth;
      region.textContent = message;
    }
  }

  setVoiceEnabled(isEnabled) {
    const { speechControls, speechSettings, voiceToggle } = this.elements;

    this.voiceEnabled = isEnabled;

    [speechControls, speechSettings].forEach((panel) => {
      if (panel) {
        panel.hidden = !isEnabled;
      }
    });

    if (voiceToggle) {
      voiceToggle.checked = isEnabled;
    }

    this.updateVoiceSupportHint();

    if (speechControls && isEnabled) {
      this.updateSpeechControls();
    }
  }

  setVerdictControlsEnabled(isEnabled) {
    const { verdictGood, verdictBomb } = this.elements;

    [verdictGood, verdictBomb].forEach((button) => {
      button.disabled = !isEnabled;
    });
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

  setSpeechStatus(status = {}) {
    const { voiceToggle } = this.elements;

    this.speechStatus = {
      capability: status.capability || "unsupported",
      state: status.state || "idle",
      error: status.error || null
    };

    const { capability } = this.speechStatus;

    if (voiceToggle) {
      voiceToggle.disabled = capability === "unsupported";
    }

    this.updateVoiceSupportHint();

    if (this.voiceEnabled) {
      this.updateSpeechControls();
    }
  }

  updateVoiceSupportHint() {
    const { voiceSupportHint } = this.elements;

    if (!voiceSupportHint) {
      return;
    }

    const { capability } = this.speechStatus;

    if (capability === "ready") {
      voiceSupportHint.hidden = true;
      return;
    }

    voiceSupportHint.hidden = false;
    voiceSupportHint.textContent =
      capability === "loading"
        ? "Looking for system voices…"
        : capability === "no-voices"
          ? "No system voices are available. Install one, then retry."
          : "Speech synthesis isn’t supported in this browser.";
  }

  updateSpeechControls() {
    const { speechToggle, speechStop, speechReplay } = this.elements;
    const { capability, state } = this.speechStatus;
    const canUseSpeech = capability !== "unsupported";
    const waitingForVoices = capability === "loading" || state === "queued";

    speechToggle.textContent = this.getSpeechToggleLabel();
    speechToggle.disabled = !canUseSpeech || waitingForVoices;
    speechStop.disabled = !["queued", "speaking", "paused"].includes(state);
    speechReplay.disabled = !canUseSpeech;
  }

  getSpeechToggleLabel() {
    const { capability, state } = this.speechStatus;

    if (capability === "unsupported") {
      return "Speech unavailable";
    }

    if (state === "speaking") {
      return "Pause";
    }

    if (state === "paused") {
      return "Resume";
    }

    if (state === "queued") {
      return capability === "loading" ? "Waiting for voices…" : "Starting…";
    }

    if (state === "error" || capability === "no-voices") {
      return "Retry";
    }

    return "Play";
  }

  populateVoices(voices, selectedVoiceURI = "") {
    const select = this.elements.voice;
    select.replaceChildren();

    const defaultOption = document.createElement("option");
    defaultOption.value = "";
    defaultOption.textContent = voices.length
      ? "Browser default voice"
      : "No system voices found";
    select.append(defaultOption);
    select.disabled = voices.length === 0;

    const uniqueVoices = new Map();

    voices.forEach((voice) => {
      if (!uniqueVoices.has(voice.voiceURI)) {
        uniqueVoices.set(voice.voiceURI, voice);
      }
    });

    // Preserve the browser-provided voice-list order, not alphabetical order.
    Array.from(uniqueVoices.values()).forEach((voice) => {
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
