export const VOICE_DISCOVERY_TIMEOUT_MS = 3000;

function isPromiseLike(value) {
  return (
    value !== null &&
    (typeof value === "object" || typeof value === "function") &&
    typeof value.then === "function"
  );
}

export class SpeechController {
  constructor(host = globalThis.window) {
    this.host = host ?? {};
    this.voices = [];
    this.voiceListeners = new Set();
    this.statusListeners = new Set();
    this.capability = "unsupported";
    this.state = "idle";
    this.lastError = null;
    this.lastParts = null;
    this.lastOptions = null;
    this.request = null;
    this.activeUtterance = null;
    this.requestSequence = 0;
    this.discoveryTimer = null;

    this.synth = this.host.speechSynthesis;
    this.utteranceCtor = this.host.SpeechSynthesisUtterance;
    this.supported = Boolean(
      this.synth && typeof this.utteranceCtor === "function"
    );

    if (!this.supported) {
      return;
    }

    this.schedule = typeof this.host.setTimeout === "function"
      ? this.host.setTimeout.bind(this.host)
      : globalThis.setTimeout.bind(globalThis);
    this.cancelScheduledCall = typeof this.host.clearTimeout === "function"
      ? this.host.clearTimeout.bind(this.host)
      : globalThis.clearTimeout.bind(globalThis);

    this.updateVoices = () => {
      this.refreshVoices();
    };

    this.synth.addEventListener("voiceschanged", this.updateVoices);
    this.startVoiceDiscovery();
  }

  getVoices() {
    return this.voices;
  }

  getStatus() {
    return {
      capability: this.capability,
      state: this.state,
      error: this.lastError
    };
  }

  onVoicesChanged(listener) {
    this.voiceListeners.add(listener);
    return () => this.voiceListeners.delete(listener);
  }

  onStatusChange(listener) {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  speak(parts, options = {}) {
    if (!this.supported || !Array.isArray(parts) || parts.length === 0) {
      return;
    }

    const request = {
      id: ++this.requestSequence,
      parts,
      options,
      index: 0
    };

    this.lastParts = parts;
    this.lastOptions = options;
    this.request = request;
    this.setError(null);

    if (this.capability === "loading" || this.capability === "no-voices") {
      this.setState("queued");

      if (this.capability === "no-voices") {
        this.startVoiceDiscovery();
      }

      return;
    }

    this.startRequest(request);
  }

  pause() {
    if (!this.supported || this.state !== "speaking") {
      return;
    }

    try {
      this.synth.pause();
      this.setState("paused");
    } catch {
      this.failRequest(this.request, "speak-failed");
    }
  }

  resume() {
    if (!this.supported || this.state !== "paused") {
      return;
    }

    try {
      this.synth.resume();
      this.setState("speaking");
    } catch {
      this.failRequest(this.request, "speak-failed");
    }
  }

  stop() {
    if (!this.supported) {
      return;
    }

    if (this.activeUtterance) {
      this.activeUtterance.stale = true;
      this.activeUtterance = null;
    }

    this.request = null;

    try {
      this.synth.cancel();
      this.setError(null);
      this.setState("idle");
    } catch {
      this.setError({ code: "cancel-failed" });
      this.setState("error");
    }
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

    if (this.state === "speaking") {
      this.pause();
      return;
    }

    if (this.state === "paused") {
      this.resume();
      return;
    }

    if (this.state === "queued") {
      return;
    }

    if (this.state === "error" || this.state === "idle") {
      this.replay();
    }
  }

  startVoiceDiscovery() {
    this.clearDiscoveryTimer();
    this.setCapability("loading");
    this.refreshVoices({ scheduleTimeout: true });
  }

  refreshVoices({ scheduleTimeout = false, atDeadline = false } = {}) {
    let nextVoices = [];
    let discoveryFailed = false;

    try {
      nextVoices = this.synth.getVoices() ?? [];
    } catch {
      discoveryFailed = true;
    }

    const changed =
      nextVoices.length !== this.voices.length ||
      nextVoices.some(
        (voice, index) => voice.voiceURI !== this.voices[index]?.voiceURI
      );

    if (changed) {
      this.voices = nextVoices;
      this.voiceListeners.forEach((listener) => listener(this.voices));
    }

    if (discoveryFailed) {
      this.clearDiscoveryTimer();
      this.setCapability("no-voices");

      if (this.request) {
        this.failRequest(this.request, "voice-discovery-failed");
      }

      return;
    }

    if (nextVoices.length > 0) {
      this.clearDiscoveryTimer();
      this.setCapability("ready");

      if (this.request && this.state === "queued") {
        this.startRequest(this.request);
      }

      return;
    }

    if (atDeadline || this.capability === "ready") {
      this.clearDiscoveryTimer();
      this.setCapability("no-voices");

      if (this.request) {
        this.failRequest(this.request, "no-voices");
      }

      return;
    }

    if (scheduleTimeout) {
      this.scheduleDiscoveryDeadline();
    }
  }

  scheduleDiscoveryDeadline() {
    this.clearDiscoveryTimer();

    this.discoveryTimer = this.schedule(() => {
      this.discoveryTimer = null;
      this.refreshVoices({ atDeadline: true });
    }, VOICE_DISCOVERY_TIMEOUT_MS);
  }

  clearDiscoveryTimer() {
    if (this.discoveryTimer === null) {
      return;
    }

    this.cancelScheduledCall(this.discoveryTimer);
    this.discoveryTimer = null;
  }

  startRequest(request) {
    if (!this.isCurrentRequest(request) || this.capability !== "ready") {
      return;
    }

    this.setState("queued");

    if (this.activeUtterance) {
      if (!this.cancelActiveUtterance(request)) {
        return;
      }

      this.schedule(() => {
        if (this.isCurrentRequest(request)) {
          this.speakCurrentUtterance(request);
        }
      }, 0);

      return;
    }

    this.speakCurrentUtterance(request);
  }

  cancelActiveUtterance(nextRequest) {
    const active = this.activeUtterance;

    if (!active) {
      return true;
    }

    active.stale = true;
    this.activeUtterance = null;

    try {
      this.synth.cancel();
      return true;
    } catch {
      this.failRequest(nextRequest, "cancel-failed");
      return false;
    }
  }

  speakCurrentUtterance(request) {
    if (!this.isCurrentRequest(request) || this.capability !== "ready") {
      return;
    }

    const text = request.parts[request.index];
    const selectedVoice = this.voices.find(
      (voice) => voice.voiceURI === request.options.voiceURI
    );

    let utterance;

    try {
      utterance = new this.utteranceCtor(text);
    } catch {
      this.failRequest(request, "speak-failed");
      return;
    }

    if (selectedVoice) {
      utterance.voice = selectedVoice;
    }

    if (request.options.lang) {
      utterance.lang = request.options.lang;
    }

    if (typeof request.options.rate === "number") {
      utterance.rate = request.options.rate;
    }

    if (typeof request.options.pitch === "number") {
      utterance.pitch = request.options.pitch;
    }

    if (typeof request.options.volume === "number") {
      utterance.volume = request.options.volume;
    }

    const entry = {
      requestId: request.id,
      index: request.index,
      utterance,
      stale: false,
      settled: false
    };

    this.activeUtterance = entry;

    utterance.onstart = () => {
      if (this.isActiveEntry(entry)) {
        this.setState("speaking");
      }
    };

    utterance.onend = () => {
      if (!this.isActiveEntry(entry) || entry.settled) {
        return;
      }

      entry.settled = true;
      this.activeUtterance = null;

      if (request.index === request.parts.length - 1) {
        this.request = null;
        this.setError(null);
        this.setState("idle");
        return;
      }

      request.index += 1;
      this.speakCurrentUtterance(request);
    };

    utterance.onerror = (event) => {
      if (!this.isActiveEntry(entry) || entry.settled) {
        return;
      }

      entry.settled = true;
      this.activeUtterance = null;

      // Interrupted/canceled events come from our own synth.cancel() when a new
      // joke interrupts narration — they are not failures.
      if (isBenignSpeechError(event)) {
        this.request = null;
        this.setError(null);
        this.setState("idle");
        return;
      }

      this.failRequest(request, event?.error || "synthesis-failed");
    };

    this.submitUtterance(entry, request);
  }

  submitUtterance(entry, request) {
    let result;
    let resultIsPromise = false;

    try {
      result = this.synth.speak(entry.utterance);

      if (result !== null && result !== undefined) {
        resultIsPromise = isPromiseLike(result);
      }
    } catch {
      this.failRequest(request, "speak-failed");
      return;
    }

    if (!resultIsPromise) {
      return;
    }

    try {
      Promise.resolve(result).catch(() => {
        if (!entry.settled && this.isCurrentRequest(request)) {
          this.failRequest(request, "speak-failed");
        }
      });
    } catch {
      this.failRequest(request, "speak-failed");
    }
  }

  failRequest(request, code) {
    if (!this.isCurrentRequest(request)) {
      return;
    }

    if (
      this.activeUtterance &&
      this.activeUtterance.requestId === request.id
    ) {
      this.activeUtterance.stale = true;
      this.activeUtterance = null;
    }

    this.request = null;

    let errorCode = code;

    try {
      this.synth.cancel();
    } catch {
      errorCode = "cancel-failed";
    }

    this.setError({ code: errorCode });
    this.setState("error");
  }

  isCurrentRequest(request) {
    return Boolean(request && this.request?.id === request.id);
  }

  isActiveEntry(entry) {
    return (
      !entry.stale &&
      this.activeUtterance === entry &&
      this.request?.id === entry.requestId
    );
  }

  setCapability(nextCapability) {
    if (this.capability === nextCapability) {
      return;
    }

    this.capability = nextCapability;
    this.notifyStatus();
  }

  setState(nextState) {
    if (this.state === nextState) {
      return;
    }

    this.state = nextState;
    this.notifyStatus();
  }

  setError(error) {
    const code = error?.code || error;

    this.lastError =
      error === null || error === undefined
        ? null
        : { code };

    this.notifyStatus();
  }

  notifyStatus() {
    const status = this.getStatus();

    this.statusListeners.forEach((listener) => listener(status));
  }
}

// Interrupted/canceled events come from our own synth.cancel() when a new
// joke interrupts narration — they are not failures.
export function isBenignSpeechError(event) {
  return event?.error === "interrupted" || event?.error === "canceled";
}
