import test from "node:test";
import assert from "node:assert/strict";

import { buildJokeUrl, normalizeJoke } from "../src/api.js";

test("buildJokeUrl uses safe mode by default", () => {
  const url = new URL(buildJokeUrl({ category: "Programming", safeMode: true }));

  assert.equal(url.pathname, "/joke/Programming");
  assert.equal(url.searchParams.has("safe-mode"), true);
  assert.equal(
    url.searchParams.get("blacklistFlags"),
    "nsfw,religious,political,racist,sexist,explicit"
  );
});

test("buildJokeUrl omits safe mode when disabled", () => {
  const url = new URL(buildJokeUrl({ category: "Any", safeMode: false }));

  assert.equal(url.pathname, "/joke/Any");
  assert.equal(url.searchParams.has("safe-mode"), false);
});

test("normalizeJoke handles single jokes", () => {
  const joke = normalizeJoke({
    id: 1,
    type: "single",
    category: "Programming",
    joke: "Why do programmers prefer dark mode?",
    safe: true,
    lang: "en"
  });

  assert.equal(joke.type, "single");
  assert.equal(joke.text, "Why do programmers prefer dark mode?");
  assert.equal(joke.source, "jokeapi");
});

test("normalizeJoke handles twopart jokes", () => {
  const joke = normalizeJoke({
    id: 2,
    type: "twopart",
    category: "Programming",
    setup: "Why do programmers prefer dark mode?",
    delivery: "Because light attracts bugs.",
    safe: true,
    lang: "en"
  });

  assert.equal(joke.type, "twopart");
  assert.equal(joke.setup, "Why do programmers prefer dark mode?");
  assert.equal(joke.delivery, "Because light attracts bugs.");
});

test("normalizeJoke rejects API error responses", () => {
  assert.throws(
    () => normalizeJoke({ error: true, message: "No matching joke found" }),
    /No matching joke found/
  );
});

test("normalizeJoke rejects unsupported joke shapes", () => {
  assert.throws(() => normalizeJoke({ id: 3, type: "weird" }), /unsupported joke format/i);
});
