const STORAGE_KEY = "got-jokes:reactions";

const VERDICTS = new Set(["good", "bomb"]);

const VERDICT_WEIGHTS = {
  bomb: 0,
  good: 3
};

function getStorage() {
  return typeof globalThis.localStorage === "undefined" ? null : globalThis.localStorage;
}

export function loadReactions() {
  const storage = getStorage();

  if (!storage) {
    return {};
  }

  try {
    const raw = storage.getItem(STORAGE_KEY);

    if (!raw) {
      return {};
    }

    const parsed = JSON.parse(raw);

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }

    return parsed;
  } catch {
    return {};
  }
}

export function saveReactions(reactions) {
  const storage = getStorage();

  if (!storage) {
    return;
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(reactions));
  } catch {
    // Ignore private-mode or storage failures.
  }
}

export function setReaction(jokeId, verdict) {
  if (!jokeId || !VERDICTS.has(verdict)) {
    return loadReactions();
  }

  const reactions = loadReactions();
  reactions[jokeId] = { verdict, ratedAt: Date.now() };

  saveReactions(reactions);

  return reactions;
}

export function clearReaction(jokeId) {
  if (!jokeId) {
    return loadReactions();
  }

  const reactions = loadReactions();
  delete reactions[jokeId];

  saveReactions(reactions);

  return reactions;
}

export function getReaction(jokeId, reactions = loadReactions()) {
  return reactions[jokeId] || null;
}

export function pickWeightedJoke(jokes, reactions = {}, rng = Math.random) {
  if (!Array.isArray(jokes) || jokes.length === 0) {
    return null;
  }

  const weights = jokes.map((joke) => {
    const reaction = reactions[joke.id];
    return (reaction && VERDICT_WEIGHTS[reaction.verdict]) ?? 1;
  });

  const total = weights.reduce((sum, weight) => sum + weight, 0);

  // Everything got bombed — serve uniformly so the bot still works.
  if (total <= 0) {
    const index = Math.min(jokes.length - 1, Math.floor(rng() * jokes.length));
    return jokes[index];
  }

  let roll = rng() * total;

  for (let index = 0; index < jokes.length; index += 1) {
    roll -= weights[index];

    if (roll < 0) {
      return jokes[index];
    }
  }

  return jokes[jokes.length - 1];
}