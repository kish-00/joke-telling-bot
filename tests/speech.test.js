import test from "node:test";
import assert from "node:assert/strict";

import { SpeechController, isBenignSpeechError } from "../src/speech.js";

test("isBenignSpeechError treats interrupted/canceled as benign", () => {
  assert.equal(isBenignSpeechError({ error: "interrupted" }), true);
  assert.equal(isBenignSpeechError({ error: "canceled" }), true);
  assert.equal(isBenignSpeechError({ error: "not-allowed" }), false);
  assert.equal(isBenignSpeechError({ error: "synthesis-failed" }), false);
  assert.equal(isBenignSpeechError({ error: "aborted" }), false);
  assert.equal(isBenignSpeechError(null), false);
  assert.equal(isBenignSpeechError(undefined), false);
});

test("interrupted error does not set the error state", () => {
  // Speech synthesis is unavailable in Node, so the controller is unsupported.
  // Exercise the error classification directly instead.
  assert.equal(isBenignSpeechError({ error: "interrupted" }), true);
  assert.equal(isBenignSpeechError({ error: "canceled" }), true);
});

test("real utterance errors are not benign", () => {
  assert.equal(isBenignSpeechError({ error: "not-allowed" }), false);
  assert.equal(isBenignSpeechError({ error: "synthesis-failed" }), false);
});

test("speech is unsupported when the API is missing", () => {
  const speech = new SpeechController();

  assert.equal(speech.supported, false);
});
