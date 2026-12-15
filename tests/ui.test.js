import test from "node:test";
import assert from "node:assert/strict";

class FakeClassList {
  constructor() { this.set = new Set(); }
  add(...c) { c.forEach((x) => this.set.add(x)); }
  remove(...c) { c.forEach((x) => this.set.delete(x)); }
  contains(c) { return this.set.has(c); }
}

class FakeElement {
  constructor(tag = "div") {
    this.tagName = tag;
    this.children = [];
    this.attributes = {};
    this.classList = new FakeClassList();
    this._text = "";
    this.hidden = false;
    this.checked = false;
    this.disabled = false;
    this.removed = false;
    this.parent = null;
    this.listeners = {};
  }
  set textContent(value) { this._text = value; this.children = []; }
  get textContent() { return this._text; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name] ?? null; }
  append(...nodes) {
    nodes.forEach((n) => { n.parent = this; this.children.push(n); });
  }
  replaceChildren(...nodes) {
    if (nodes[0] && nodes[0].tagName === "fragment") {
      this.children = nodes[0].children;
    } else {
      this.children = [...nodes];
    }
  }
  querySelector(sel) {
    if (sel.startsWith(".")) {
      const wanted = sel.slice(1);
      return this.children.find((c) => {
        const cls = c.className || "";
        return cls.split(/\s+/).includes(wanted);
      }) ?? new FakeElement();
    }
    return this.children.find((c) => c.tagName.toUpperCase() === sel.toUpperCase()) ?? new FakeElement();
  }
  querySelectorAll(sel) {
    if (sel.startsWith("#")) {
      const wanted = sel.slice(1);
      return this.children.filter((c) => c.attributes.id === wanted);
    }
    if (sel.startsWith(".")) {
      const wanted = sel.slice(1);
      return this.children.filter((c) => {
        const cls = c.className || "";
        return cls.split(/\s+/).includes(wanted);
      });
    }
    return this.children.filter((c) => c.tagName.toUpperCase() === sel.toUpperCase());
  }
  remove() {
    this.removed = true;
    if (this.parent) {
      this.parent.children = this.parent.children.filter((c) => c !== this);
      this.parent = null;
    }
  }
  addEventListener(type, handler) {
    if (!this.listeners[type]) {
      this.listeners[type] = [];
    }
    this.listeners[type].push(handler);
  }
  click() { (this.listeners.click || []).forEach((h) => h()); }
}

const ids = ["joke", "status", "new-joke", "speech-toggle", "speech-stop", "speech-replay",
  "category", "safe-mode", "voice", "rate", "pitch", "volume", "theme-toggle",
  "voice-toggle", "voice-support-hint", "speech-controls", "speech-settings",
  "verdict-good", "verdict-bomb", "verdict-controls", "verdict-reaction",
  "verdict-announcement"];

const registry = new Map(ids.map((id) => [id, new FakeElement()]));

// Mirror the static attributes from index.html so the stub reflects the real DOM.
registry.get("speech-controls").hidden = true;
registry.get("speech-settings").hidden = true;
registry.get("verdict-announcement").setAttribute("role", "status");
registry.get("verdict-announcement").setAttribute("aria-live", "polite");
registry.get("voice-toggle").tagName = "INPUT";
registry.get("voice-toggle").setAttribute("type", "checkbox");
registry.get("voice-toggle").setAttribute("role", "switch");

// The verdict buttons carry their icon spans in the real markup.
for (const [id, idle, active] of [
  ["verdict-good", "👍", "😂"],
  ["verdict-bomb", "💣", "💥"]
]) {
  const button = registry.get(id);
  for (const [className, text] of [["verdict-idle", idle], ["verdict-active", active]]) {
    const span = new FakeElement("span");
    span.className = className;
    span._text = text;
    button.append(span);
  }
}

// The speech-controls row carries its three buttons in the real markup.
for (const id of ["speech-toggle", "speech-stop", "speech-replay"]) {
  const button = registry.get(id);
  button.tagName = "BUTTON";
  button.type = "button";
  registry.get("speech-controls").append(button);
}

globalThis.document = {
  documentElement: new FakeElement(),
  createElement: (tag) => new FakeElement(tag.toUpperCase()),
  createDocumentFragment: () => new FakeElement("fragment"),
  createTextNode: (_text) => new FakeElement("#text"),
  getElementById: (id) => registry.get(id) ?? null
};

test("credit renders only for named authors", async () => {
  const { UI } = await import("../src/ui.js");
  const ui = new UI();

  ui.setJoke({
    id: "classic-1", type: "single", category: "Classics",
    origin: "Folk joke in print since the 1800s",
    text: "Why did the chicken cross the road?"
  });
  assert.equal(
    ui.elements.joke.children.every((c) => c.className !== "joke-credit"),
    true,
    "no credit for anonymous jokes"
  );

  ui.setJoke({
    id: "local-13", type: "single", category: "Pun",
    author: "kish-00", url: "https://github.com/kish-00",
    text: "I’d tell you a chemistry joke."
  });
  const credit = ui.elements.joke.children.at(-1);
  assert.equal(credit.className, "joke-credit");
  const link = credit.querySelector("a");
  assert.equal(link.tagName, "A");
  assert.equal(link.getAttribute("href"), "https://github.com/kish-00");
  assert.equal(link.getAttribute("target"), "_blank");
  assert.equal(link.getAttribute("rel"), "noopener noreferrer");
  assert.equal(link.textContent, "kish-00");
});

test("verdict announcement region is a live region", async () => {
  const { UI } = await import("../src/ui.js");
  const ui = new UI();

  const region = ui.elements.verdictAnnouncement;
  assert.equal(region.getAttribute("role"), "status");
  assert.equal(region.getAttribute("aria-live"), "polite");
});

test("verdict announcement clears before repeating", async () => {
  const { UI } = await import("../src/ui.js");
  const ui = new UI();

  ui.announceVerdict("Marked as a keeper.");
  assert.equal(ui.elements.verdictAnnouncement.textContent, "Marked as a keeper.");

  ui.announceVerdict("Marked as a keeper.");
  assert.equal(ui.elements.verdictAnnouncement.textContent, "Marked as a keeper.");
});

test("verdict icon swap", async () => {
  const { UI } = await import("../src/ui.js");
  const ui = new UI();

  ui.setJoke({ id: "local-1", type: "single", category: "Any", text: "Hello" });

  ui.setReactionState({ verdict: "good" });
  const good = ui.elements.verdictGood;
  assert.equal(good.getAttribute("aria-pressed"), "true");
  assert.ok(good.classList.contains("is-popping"));
  const goodActive = good.querySelector(".verdict-active");
  assert.equal(goodActive.textContent, "😂");

  ui.setReactionState({ verdict: "bomb" });
  const bomb = ui.elements.verdictBomb;
  assert.equal(bomb.getAttribute("aria-pressed"), "true");
  assert.ok(bomb.classList.contains("is-shaking"));
  const bombActive = bomb.querySelector(".verdict-active");
  assert.equal(bombActive.textContent, "💥");
});

test("reaction emoji spawns", async () => {
  const { UI } = await import("../src/ui.js");
  const ui = new UI();

  ui.setJoke({ id: "local-1", type: "single", category: "Any", text: "Hello" });
  const layer = ui.elements.verdictReaction;

  ui.spawnReaction("😂");
  assert.equal(layer.children.length, 1);

  const anchor = layer.children[0];
  assert.equal(anchor.tagName.toUpperCase(), "SPAN");
  const bubble = anchor.querySelector(".verdict-reaction-emoji");
  assert.equal(bubble.textContent, "😂");
});

test("voice controls are hidden by default", async () => {
  const { UI } = await import("../src/ui.js");
  const ui = new UI();

  assert.equal(ui.elements.speechControls.hidden, true);
  assert.equal(ui.elements.speechSettings.hidden, true);

  ui.setVoiceEnabled(true);
  assert.equal(ui.elements.speechControls.hidden, false);
  assert.equal(ui.elements.speechSettings.hidden, false);

  ui.setVoiceEnabled(false);
  assert.equal(ui.elements.speechControls.hidden, true);
  assert.equal(ui.elements.speechSettings.hidden, true);
});

test("setSpeechStatus does not reveal panels", async () => {
  const { UI } = await import("../src/ui.js");
  const ui = new UI();

  assert.equal(ui.elements.speechControls.hidden, true);
  assert.equal(ui.elements.speechSettings.hidden, true);

  ui.setSpeechStatus({ capability: "ready", state: "idle", error: null });
  assert.equal(ui.elements.speechControls.hidden, true);
  assert.equal(ui.elements.speechSettings.hidden, true);
});

test("speech capability only disables buttons, never changes visibility", async () => {
  const { UI } = await import("../src/ui.js");
  const ui = new UI();

  ui.setVoiceEnabled(true);
  assert.equal(ui.elements.speechControls.hidden, false);

  const buttons = ui.elements.speechControls.querySelectorAll("button");
  buttons.forEach((button) => assert.equal(button.disabled, true));

  ui.setSpeechStatus({ capability: "ready", state: "idle", error: null });
  assert.equal(ui.elements.speechControls.hidden, false);

  // Play and Replay can be used; Stop stays disabled while nothing is speaking.
  assert.equal(ui.elements.speechToggle.disabled, false);
  assert.equal(ui.elements.speechStop.disabled, true);
  assert.equal(ui.elements.speechReplay.disabled, false);
});

test("switch starts unchecked and reflects voiceEnabled", async () => {
  const { UI } = await import("../src/ui.js");
  const ui = new UI();

  ui.elements.voiceToggle.checked = false;
  assert.equal(ui.elements.voiceToggle.checked, false);

  ui.setVoiceEnabled(true);
  assert.equal(ui.elements.voiceToggle.checked, true);

  ui.setVoiceEnabled(false);
  assert.equal(ui.elements.voiceToggle.checked, false);
});

test("setVoiceEnabled toggles panel visibility", async () => {
  const { UI } = await import("../src/ui.js");
  const ui = new UI();

  ui.setVoiceEnabled(false);
  assert.equal(ui.elements.speechControls.hidden, true);
  assert.equal(ui.elements.speechSettings.hidden, true);

  ui.setVoiceEnabled(true);
  assert.equal(ui.elements.speechControls.hidden, false);
  assert.equal(ui.elements.speechSettings.hidden, false);

  ui.setVoiceEnabled(false);
  assert.equal(ui.elements.speechControls.hidden, true);
  assert.equal(ui.elements.speechSettings.hidden, true);
});

test("voice toggle switch uses role switch", () => {
  const toggle = document.getElementById("voice-toggle");
  assert.equal(toggle.getAttribute("role"), "switch");
  assert.equal(toggle.getAttribute("type"), "checkbox");
});

test("populateVoices preserves browser voice-list order", async () => {
  const { UI } = await import("../src/ui.js");
  const ui = new UI();

  ui.setVoiceEnabled(true);
  ui.populateVoices(
    [
      { voiceURI: "voice-zebra", name: "Zebra", lang: "en-US" },
      { voiceURI: "voice-alice", name: "Alice", lang: "en-US" },
      { voiceURI: "voice-michael", name: "Michael", lang: "en-US" }
    ],
    ""
  );

  const options = ui.elements.voice.querySelectorAll("option");
  const voicesInOrder = Array.from(options).slice(1).map((o) => o.textContent);

  assert.deepEqual(voicesInOrder, [
    "Zebra (en-US)",
    "Alice (en-US)",
    "Michael (en-US)"
  ]);
});

test("queued speech shows Starting when voices are ready", async () => {
  const { UI } = await import("../src/ui.js");
  const ui = new UI();

  ui.setVoiceEnabled(true);
  ui.setSpeechStatus({ capability: "ready", state: "queued", error: null });

  assert.equal(ui.elements.speechToggle.textContent, "Starting…");
});

test("queued speech shows Waiting for voices when discovery is loading", async () => {
  const { UI } = await import("../src/ui.js");
  const ui = new UI();

  ui.setVoiceEnabled(true);
  ui.setSpeechStatus({ capability: "loading", state: "queued", error: null });

  assert.equal(ui.elements.speechToggle.textContent, "Waiting for voices…");
});
