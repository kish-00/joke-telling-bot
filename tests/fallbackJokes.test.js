import test from "node:test";
import assert from "node:assert/strict";

import {
  classicsPool,
  fallbackJokes,
  randomClassicsJoke,
  randomFallbackJoke
} from "../src/fallbackJokes.js";

test("only credited jokes carry an author", () => {
  const credited = fallbackJokes.filter((joke) => joke.author);

  assert.ok(credited.length >= 2);

  for (const joke of credited) {
    assert.equal(joke.author, "kish-00");
  }

  for (const joke of fallbackJokes.filter((joke) => !joke.author)) {
    assert.equal(joke.author, undefined);
  }
});

test("the Classics pool keeps provenance but no author", () => {
  const pool = classicsPool();

  assert.ok(pool.length >= 5);

  for (const joke of pool) {
    assert.equal(joke.category, "Classics");
    assert.equal(joke.author, undefined);
    assert.equal(typeof joke.origin, "string");
  }
});

test("the provider marker never clobbers joke provenance", () => {
  const origins = new Map(
    classicsPool().map((joke) => [joke.id, joke.origin])
  );

  for (let step = 0; step < 100; step += 1) {
    const joke = randomFallbackJoke("Classics", {});
    assert.equal(joke.source, "fallback");
    assert.equal(joke.origin, origins.get(joke.id));
  }
});

test("randomClassicsJoke always picks from the Classics pool", () => {
  for (let step = 0; step < 50; step += 1) {
    const joke = randomClassicsJoke({});
    assert.equal(joke.category, "Classics");
    assert.equal(joke.source, "fallback");
  }
});

test("randomFallbackJoke mixes classics into the Any pool", () => {
  const ids = new Set();

  for (let step = 0; step < 200; step += 1) {
    ids.add(randomFallbackJoke("Any", {}).id);
  }

  assert.equal(ids.has("classic-1"), true);
});

test("randomFallbackJoke keeps the requested category", () => {
  for (let step = 0; step < 50; step += 1) {
    assert.equal(randomFallbackJoke("Programming", {}).category, "Programming");
  }
});

test("an unknown category falls back to the full pool", () => {
  for (let step = 0; step < 50; step += 1) {
    const joke = randomFallbackJoke("Nonsense", {});
    assert.ok(fallbackJokes.some((candidate) => candidate.id === joke.id));
    assert.equal(joke.source, "fallback");
  }
});

test("bombed classics are skipped while one survivor remains", () => {
  const pool = classicsPool();
  const lastId = pool[pool.length - 1].id;
  const reactions = {};

  for (const joke of pool.slice(0, -1)) {
    reactions[joke.id] = { verdict: "bomb" };
  }

  for (let step = 0; step < 50; step += 1) {
    assert.equal(randomClassicsJoke(reactions).id, lastId);
  }
});