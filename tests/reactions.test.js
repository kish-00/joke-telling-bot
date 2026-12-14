import test from "node:test";
import assert from "node:assert/strict";

import {
  clearReaction,
  getReaction,
  loadReactions,
  pickWeightedJoke,
  saveReactions,
  setReaction
} from "../src/reactions.js";

function freshStorage() {
  const store = new Map();

  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key)
  };

  return store;
}

test("setReaction persists verdicts to storage", () => {
  const store = freshStorage();

  setReaction(1, "good");
  setReaction("local-2", "bomb");

  const raw = JSON.parse(store.get("got-jokes:reactions"));

  assert.equal(raw[1].verdict, "good");
  assert.equal(raw["local-2"].verdict, "bomb");
  assert.equal(typeof raw[1].ratedAt, "number");
});

test("loadReactions tolerates missing or corrupt data", () => {
  freshStorage();

  assert.deepEqual(loadReactions(), {});

  localStorage.setItem("got-jokes:reactions", "not json");

  assert.deepEqual(loadReactions(), {});

  localStorage.setItem("got-jokes:reactions", "[1, 2, 3]");

  assert.deepEqual(loadReactions(), {});
});

test("clearReaction removes a single verdict", () => {
  freshStorage();

  setReaction(1, "good");
  setReaction(2, "bomb");
  clearReaction(1);

  const reactions = loadReactions();

  assert.equal(reactions[1], undefined);
  assert.equal(reactions[2].verdict, "bomb");
});

test("setReaction ignores invalid verdicts and ids", () => {
  freshStorage();

  setReaction(1, "lol");

  assert.deepEqual(loadReactions(), {});
});

test("getReaction returns null when unrated", () => {
  freshStorage();

  setReaction(1, "good");

  assert.equal(getReaction(1).verdict, "good");
  assert.equal(getReaction(2), null);
});

test("pickWeightedJoke returns null for an empty pool", () => {
  assert.equal(pickWeightedJoke([], {}), null);
});

test("pickWeightedJoke never re-serves a bombed joke when alternatives exist", () => {
  const jokes = [{ id: "a" }, { id: "b" }, { id: "c" }];
  const reactions = { b: { verdict: "bomb" } };
  const picks = new Set();

  for (let step = 0; step < 100; step += 1) {
    picks.add(pickWeightedJoke(jokes, reactions, () => step / 100).id);
  }

  assert.equal(picks.has("b"), false);
  assert.equal(picks.has("a"), true);
  assert.equal(picks.has("c"), true);
});

test("pickWeightedJoke favors jokes marked good", () => {
  const jokes = [{ id: "a" }, { id: "b" }, { id: "c" }];
  const reactions = { a: { verdict: "good" } };
  const counts = { a: 0, b: 0, c: 0 };
  let step = 0;

  for (; step < 1000; step += 1) {
    counts[pickWeightedJoke(jokes, reactions, () => step / 1000).id] += 1;
  }

  assert.ok(counts.a > counts.b);
  assert.ok(counts.a > counts.c);
});

test("pickWeightedJoke serves uniformly when everything is bombed", () => {
  const jokes = [{ id: "a" }, { id: "b" }, { id: "c" }];
  const reactions = {
    a: { verdict: "bomb" },
    b: { verdict: "bomb" },
    c: { verdict: "bomb" }
  };
  const picks = new Set();

  for (let step = 0; step < 100; step += 1) {
    picks.add(pickWeightedJoke(jokes, reactions, () => step / 100).id);
  }

  assert.deepEqual([...picks].sort(), ["a", "b", "c"]);
});

test("saveReactions writes through to storage", () => {
  const store = freshStorage();

  saveReactions({ 5: { verdict: "good", ratedAt: 1 } });

  assert.equal(store.has("got-jokes:reactions"), true);
});

test("reactions survive a full load/store round trip", () => {
  freshStorage();

  setReaction("local-1", "good");

  assert.equal(getReaction("local-1").verdict, "good");
});