import test from "node:test";
import assert from "node:assert/strict";

import {
  SpeechController,
  VOICE_DISCOVERY_TIMEOUT_MS,
  isBenignSpeechError
} from "../src/speech.js";

class FakeUtterance {
  constructor(text) {
    this.text = text;
    this.rate = 1;
    this.pitch = 1;
    this.volume = 1;
  }
}

class FakeTimers {
  constructor() {
    this.nextId = 1;
    this.entries = new Map();
  }

  setTimeout(callback, delay) {
    const id = this.nextId;
    this.nextId += 1;
    this.entries.set(id, { callback, delay });
    return id;
  }

  clearTimeout(id) {
    this.entries.delete(id);
  }

  runAll() {
    const entries = [...this.entries.values()];
    this.entries.clear();
    entries.forEach((entry) => entry.callback());
  }
}

class FakeSpeechSynthesis {
  constructor({ voices = [], speakResult } = {}) {
    this.voices = voices;
    this.speakResult = speakResult;
    this.speakAction = null;
    this.speakCalls = [];
    this.cancelCount = 0;
    this.pauseCount = 0;
    this.resumeCount = 0;
    this.listeners = new Map();
  }

  getVoices() {
    return this.voices;
  }

  addEventListener(type, listener) {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set());
    }

    this.listeners.get(type).add(listener);
  }

  speak(utterance) {
    this.speakCalls.push(utterance);

    if (this.speakAction) {
      return this.speakAction(utterance);
    }

    return this.speakResult;
  }

  cancel() {
    this.cancelCount += 1;
  }

  pause() {
    this.pauseCount += 1;
  }

  resume() {
    this.resumeCount += 1;
  }

  emitVoicesChanged() {
    this.listeners.get("voiceschanged")?.forEach((listener) => listener());
  }
}

function createHost({ voices = [], speakResult } = {}) {
  const synth = new FakeSpeechSynthesis({ voices, speakResult });
  const timers = new FakeTimers();

  const host = {
    speechSynthesis: synth,
    SpeechSynthesisUtterance: FakeUtterance,
    setTimeout: (callback, delay) => timers.setTimeout(callback, delay),
    clearTimeout: (id) => timers.clearTimeout(id)
  };

  return { host, synth, timers };
}

const voice = {
  voiceURI: "voice-1",
  name: "Voice One",
  lang: "en-US"
};

function assertStatus(speech, capability, state, errorCode = null) {
  const status = speech.getStatus();

  assert.equal(status.capability, capability);
  assert.equal(status.state, state);
  assert.equal(status.error?.code ?? null, errorCode);
}

test("isBenignSpeechError treats interrupted/canceled as benign", () => {
  assert.equal(isBenignSpeechError({ error: "interrupted" }), true);
  assert.equal(isBenignSpeechError({ error: "canceled" }), true);
  assert.equal(isBenignSpeechError({ error: "not-allowed" }), false);
  assert.equal(isBenignSpeechError({ error: "synthesis-failed" }), false);
  assert.equal(isBenignSpeechError({ error: "aborted" }), false);
  assert.equal(isBenignSpeechError(null), false);
  assert.equal(isBenignSpeechError(undefined), false);
});

test("speech is unsupported when the API is missing", () => {
  const speech = new SpeechController();

  assert.equal(speech.supported, false);
  assertStatus(speech, "unsupported", "idle");
});

test("voice discovery waits for three seconds", () => {
  assert.equal(VOICE_DISCOVERY_TIMEOUT_MS, 3000);
});

test("available voices speak immediately", () => {
  const { host, synth } = createHost({ voices: [voice] });
  const speech = new SpeechController(host);

  assertStatus(speech, "ready", "idle");

  speech.speak(["hello"]);
  assertStatus(speech, "ready", "queued");
  assert.equal(synth.speakCalls.length, 1);
  assert.equal(synth.cancelCount, 0);

  synth.speakCalls[0].onstart();
  assertStatus(speech, "ready", "speaking");

  synth.speakCalls[0].onend();
  assertStatus(speech, "ready", "idle", null);
});

test("utterance options pass through to the spoken utterance", () => {
  const { host, synth } = createHost({ voices: [voice] });
  const speech = new SpeechController(host);

  speech.speak(["hello"], {
    voiceURI: "voice-1",
    lang: "en-GB",
    rate: 1.2,
    pitch: 0.8,
    volume: 0.7
  });

  const utterance = synth.speakCalls[0];

  assert.deepEqual(utterance.voice, voice);
  assert.equal(utterance.lang, "en-GB");
  assert.equal(utterance.rate, 1.2);
  assert.equal(utterance.pitch, 0.8);
  assert.equal(utterance.volume, 0.7);
});

test("two-part jokes speak sequentially", () => {
  const { host, synth } = createHost({ voices: [voice] });
  const speech = new SpeechController(host);

  speech.speak(["setup", "delivery"]);

  assert.equal(synth.speakCalls.length, 1);
  assert.equal(synth.speakCalls[0].text, "setup");

  synth.speakCalls[0].onend();
  assert.equal(synth.speakCalls.length, 2);
  assert.equal(synth.speakCalls[1].text, "delivery");
  assertStatus(speech, "ready", "queued");

  synth.speakCalls[1].onstart();
  assertStatus(speech, "ready", "speaking");

  synth.speakCalls[1].onend();
  assertStatus(speech, "ready", "idle");
});

test("late voiceschanged starts a queued request", () => {
  const { host, synth } = createHost();
  const speech = new SpeechController(host);

  assertStatus(speech, "loading", "idle");

  speech.speak(["hello"]);
  assertStatus(speech, "loading", "queued");
  assert.equal(synth.speakCalls.length, 0);

  synth.voices = [voice];
  synth.emitVoicesChanged();

  assertStatus(speech, "ready", "queued");
  assert.equal(synth.speakCalls.length, 1);

  synth.speakCalls[0].onstart();
  assertStatus(speech, "ready", "speaking");
});

test("empty voices at the deadline become a recoverable error", () => {
  const { host, synth, timers } = createHost();
  const speech = new SpeechController(host);

  speech.speak(["hello"]);
  assertStatus(speech, "loading", "queued");

  timers.runAll();

  assertStatus(speech, "no-voices", "error", "no-voices");
  assert.equal(synth.speakCalls.length, 0);
});

test("retry starts a fresh discovery window and recovers", () => {
  const { host, synth, timers } = createHost();
  const speech = new SpeechController(host);

  speech.speak(["hello"]);
  timers.runAll();
  assertStatus(speech, "no-voices", "error", "no-voices");

  synth.voices = [voice];
  speech.replay();

  assertStatus(speech, "ready", "queued");
  assert.equal(synth.speakCalls.length, 1);
});

test("deadline re-read reports no-voices without a voiceschanged event", () => {
  const { host, synth, timers } = createHost();
  const speech = new SpeechController(host);

  speech.speak(["hello"]);
  assertStatus(speech, "loading", "queued");
  assert.equal(synth.speakCalls.length, 0);

  // No voiceschanged is emitted; only the deadline fires.
  timers.runAll();

  assertStatus(speech, "no-voices", "error", "no-voices");
  assert.equal(synth.speakCalls.length, 0);
});

test("retry schedules a fresh discovery timer and starts speaking after voices", () => {
  const { host, synth, timers } = createHost();
  const speech = new SpeechController(host);

  speech.speak(["hello"]);
  timers.runAll();
  assertStatus(speech, "no-voices", "error", "no-voices");

  // Retry without adding voices yet: a fresh discovery window starts.
  speech.replay();
  assertStatus(speech, "loading", "queued");
  assert.equal(synth.speakCalls.length, 0);
  assert.equal(timers.entries.size, 1);

  // Voices appear after the fresh window opens.
  synth.voices = [voice];
  synth.emitVoicesChanged();

  assertStatus(speech, "ready", "queued");
  assert.equal(synth.speakCalls.length, 1);
  assert.equal(timers.entries.size, 0);
});

test("a synchronous speak throw becomes a recoverable error", () => {
  const { host, synth } = createHost({ voices: [voice] });
  const speech = new SpeechController(host);

  synth.speakAction = () => {
    throw new Error("EventTarget issue");
  };

  speech.speak(["hello"]);

  assertStatus(speech, "ready", "error", "speak-failed");
  assert.equal(synth.cancelCount, 1);
});

test("a rejected speak promise becomes a recoverable error", async () => {
  const { host, synth } = createHost({
    voices: [voice],
    speakResult: Promise.reject(new Error("speech rejected"))
  });
  const speech = new SpeechController(host);

  speech.speak(["hello"]);
  await Promise.resolve();

  assertStatus(speech, "ready", "error", "speak-failed");
  assert.equal(synth.cancelCount, 1);
});

test("a retry after a speak failure speaks again", () => {
  const { host, synth } = createHost({ voices: [voice] });
  const speech = new SpeechController(host);

  synth.speakAction = () => {
    throw new Error("temporary wrapper failure");
  };
  speech.speak(["hello"]);
  assertStatus(speech, "ready", "error", "speak-failed");

  synth.speakAction = null;
  speech.replay();

  assertStatus(speech, "ready", "queued");
  assert.equal(synth.speakCalls.length, 2);

  synth.speakCalls[1].onstart();
  assertStatus(speech, "ready", "speaking");
});

test("benign interruption returns to idle without an error", () => {
  const { host, synth } = createHost({ voices: [voice] });
  const speech = new SpeechController(host);

  speech.speak(["hello"]);
  synth.speakCalls[0].onstart();
  synth.speakCalls[0].onerror({ error: "interrupted" });

  assertStatus(speech, "ready", "idle", null);
});

test("fatal utterance errors expose their native code", () => {
  const { host, synth } = createHost({ voices: [voice] });
  const speech = new SpeechController(host);

  speech.speak(["hello"]);
  synth.speakCalls[0].onstart();
  synth.speakCalls[0].onerror({ error: "synthesis-failed" });

  assertStatus(speech, "ready", "error", "synthesis-failed");
});

test("replacing active speech cancels once and defers the next speak", () => {
  const { host, synth, timers } = createHost({ voices: [voice] });
  const speech = new SpeechController(host);

  speech.speak(["first"]);
  synth.speakCalls[0].onstart();

  speech.speak(["second"]);
  assert.equal(synth.cancelCount, 1);
  assert.equal(synth.speakCalls.length, 1);
  assertStatus(speech, "ready", "queued");

  timers.runAll();
  assert.equal(synth.speakCalls.length, 2);
  assert.equal(synth.speakCalls[1].text, "second");

  synth.speakCalls[1].onstart();
  assertStatus(speech, "ready", "speaking");
});

test("callbacks from a replaced utterance cannot corrupt the new request", () => {
  const { host, synth, timers } = createHost({ voices: [voice] });
  const speech = new SpeechController(host);

  speech.speak(["first"]);
  const first = synth.speakCalls[0];
  first.onstart();

  speech.speak(["second"]);
  timers.runAll();
  synth.speakCalls[1].onstart();

  first.onend();
  first.onerror({ error: "synthesis-failed" });

  assert.equal(synth.speakCalls.length, 2);
  assertStatus(speech, "ready", "speaking");
});

test("stop invalidates callbacks and clears playback", () => {
  const { host, synth } = createHost({ voices: [voice] });
  const speech = new SpeechController(host);

  speech.speak(["hello"]);
  const utterance = synth.speakCalls[0];
  utterance.onstart();

  speech.stop();
  assertStatus(speech, "ready", "idle", null);

  utterance.onend();
  utterance.onerror({ error: "synthesis-failed" });

  assertStatus(speech, "ready", "idle", null);
  assert.equal(synth.speakCalls.length, 1);
});

test("pause and resume follow the controller state", () => {
  const { host, synth } = createHost({ voices: [voice] });
  const speech = new SpeechController(host);

  speech.speak(["hello"]);
  synth.speakCalls[0].onstart();
  speech.pause();
  assertStatus(speech, "ready", "paused");
  assert.equal(synth.pauseCount, 1);

  speech.resume();
  assertStatus(speech, "ready", "speaking");
  assert.equal(synth.resumeCount, 1);
});

test("voice listeners receive discovered voices", () => {
  const { host, synth } = createHost();
  const speech = new SpeechController(host);
  const received = [];

  speech.onVoicesChanged((voices) => received.push(voices));
  synth.voices = [voice];
  synth.emitVoicesChanged();

  assert.deepEqual(received, [[voice]]);
  assert.deepEqual(speech.getVoices(), [voice]);
});
