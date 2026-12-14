import { randomFallbackJoke } from "./fallbackJokes.js";

const API_BASE = "https://v2.jokeapi.dev/joke";
const BLACKLIST_FLAGS = [
  "nsfw",
  "religious",
  "political",
  "racist",
  "sexist",
  "explicit"
];

export const supportedCategories = [
  "Any",
  "Programming",
  "Misc",
  "Pun",
  "Spooky",
  "Christmas",
  "Classics"
];

export function buildJokeUrl({
  category = "Any",
  safeMode = true
} = {}) {
  const params = new URLSearchParams();

  if (safeMode) {
    params.append("safe-mode", "");
  }

  params.append("blacklistFlags", BLACKLIST_FLAGS.join(","));

  return `${API_BASE}/${encodeURIComponent(category)}?${params.toString()}`;
}

export function normalizeJoke(data) {
  if (!data || typeof data !== "object") {
    throw new Error("The joke API returned an unexpected response.");
  }

  if (data.error === true) {
    throw new Error(data.message || "The joke API returned an error.");
  }

  const base = {
    id: data.id,
    category: data.category || "Any",
    safe: Boolean(data.safe),
    lang: data.lang || "en",
    source: "jokeapi"
  };

  if (data.type === "single" && typeof data.joke === "string") {
    return {
      ...base,
      type: "single",
      text: data.joke
    };
  }

  if (
    data.type === "twopart" &&
    typeof data.setup === "string" &&
    typeof data.delivery === "string"
  ) {
    return {
      ...base,
      type: "twopart",
      setup: data.setup,
      delivery: data.delivery
    };
  }

  throw new Error("The joke API returned an unsupported joke format.");
}

async function fetchWithTimeout(url, timeout = 8000) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: "application/json"
      }
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function fetchJoke({
  category = "Any",
  safeMode = true,
  reactions = {}
} = {}) {
  try {
    const response = await fetchWithTimeout(buildJokeUrl({ category, safeMode }));

    if (!response.ok) {
      throw new Error(
        `The joke API is temporarily unavailable (${response.status}).`
      );
    }

    const data = await response.json();

    return normalizeJoke(data);
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error("The joke request timed out.");
    }

    return randomFallbackJoke(category, reactions);
  }
}
