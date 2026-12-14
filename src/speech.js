export class SpeechController {
  constructor() {
    this.voices = [];
    this.voiceListeners = new Set();
    this.stateListeners = new Set();
    this.state = "idle";
    this.lastParts = null;
    this.lastOptions = null;

    if (typeof window === "undefined") {
      this.supported = false;
      return;
    }

    this.synth = window.speechSynthesis;
    this.utteranceSupported =
      typeof window.SpeechSynthesisUtterance === "function";

    this.supported = Boolean(this.synth && this.utteranceSupported);

    if (!this.supported) {
      return;
    }

    this.updateVoices = () => {
      const nextVoices = this.synth.getVoices();

      const changed =
        nextVoices.length !== this.voices.length ||
        nextVoices.some(
          (voice, index) => voice.voiceURI !== this.voices[index]?.voiceURI
        );

      if (changed) {
        this.voices = nextVoices;
        this.voiceListeners.forEach((listener) => listener(this.voices));
      }
    };

    this.updateVoices();
    this.synth.addEventListener("voiceschanged", this.updateVoices);
  }

  getVoices() {
    return this.voices;
  }

  onVoicesChanged(listener) {
    this.voiceListeners.add(listener);
    return () => this.voiceListeners.delete(listener);
  }

  onStateChange(listener) {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  }

  setState(nextState) {
    if (this.state === nextState) {
      return;
    }

    this.state = nextState;
    this.stateListeners.forEach((listener) => listener(nextState));
  }

  speak(parts, options = {}) {
    if (!this.supported || !Array.isArray(parts) || parts.length === 0) {
      return;
    }

    this.stop();

    this.lastParts = parts;
    this.lastOptions = options;

    const selectedVoice = this.voices.find(
      (voice) => voice.voiceURI === options.voiceURI
    );

    const utterances = parts.map((text, index) => {
      const utterance = new SpeechSynthesisUtterance(text);

      if (selectedVoice) {
        utterance.voice = selectedVoice;
      }

      if (options.lang) {
        utterance.lang = options.lang;
      }

      if (typeof options.rate === "number") {
        utterance.rate = options.rate;
      }

      if (typeof options.pitch === "number") {
        utterance.pitch = options.pitch;
      }

      if (typeof options.volume === "number") {
        utterance.volume = options.volume;
      }

      utterance.onstart = () => this.setState("speaking");

      if (index === parts.length - 1) {
        utterance.onend = () => this.setState("idle");
      }

      utterance.onerror = (event) => {
        // Interrupted/canceled events come from our own synth.cancel() when a new
        // joke interrupts narration — they are not failures.
        if (isBenignSpeechError(event)) {
          return;
        }

        this.setState("error");
      };

      return utterance;
    });

    utterances.forEach((utterance) => this.synth.speak(utterance));
    this.setState("speaking");
  }

  pause() {
    if (!this.supported) {
      return;
    }

    this.synth.pause();
    this.setState("paused");
  }

  resume() {
    if (!this.supported) {
      return;
    }

    this.synth.resume();
    this.setState("speaking");
  }

  stop() {
    if (!this.supported) {
      return;
    }

    this.synth.cancel();
    this.setState("idle");
  }

  replay() {
    if (!this.lastParts) {
      return;
    }

    this.speak(this.lastParts, this.lastOptions);
  }

  toggle() {
    if (!this.supported) {
      return;
    }

    if (this.synth.paused) {
      this.resume();
      return;
    }

    if (this.synth.speaking) {
      this.pause();
      return;
    }

    this.replay();
  }
}

// Interrupted/canceled events come from our own synth.cancel() when a new
// joke interrupts narration — they are not failures.
export function isBenignSpeechError(event) {
  return event?.error === "interrupted" || event?.error === "canceled";
}
