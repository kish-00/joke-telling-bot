import { pickWeightedJoke } from "./reactions.js";

// Conventions for this collection:
// - `author` is a named human credit ("kish-00"). Only credited jokes show
//   the credit line under the joke. Anonymous folk jokes carry no `author`.
// - `origin` is provenance kept for the record; it is not displayed without
//   an author.
// - `source` is the provider marker set by the picker ("jokeapi"/"fallback")
//   and is never part of the joke's data here.

export const fallbackJokes = [
  {
    id: "local-1",
    type: "single",
    category: "Any",
    text: "Why did the scarecrow win an award? Because he was outstanding in his field."
  },
  {
    id: "local-2",
    type: "single",
    category: "Pun",
    text: "I used to be a banker, but I lost interest."
  },
  {
    id: "local-3",
    type: "twopart",
    category: "Programming",
    setup: "Why do programmers prefer dark mode?",
    delivery: "Because light attracts bugs."
  },
  {
    id: "local-4",
    type: "twopart",
    category: "Programming",
    setup: "How many programmers does it take to change a light bulb?",
    delivery: "None. That’s a hardware problem."
  },
  {
    id: "local-5",
    type: "single",
    category: "Misc",
    text: "I told my suitcase there would be no vacation this year. Now I’m dealing with emotional baggage."
  },
  {
    id: "local-6",
    type: "single",
    category: "Pun",
    text: "I’m reading a book about anti-gravity. It’s impossible to put down."
  },
  {
    id: "local-7",
    type: "twopart",
    category: "Spooky",
    setup: "Why don’t skeletons fight each other?",
    delivery: "They don’t have the guts."
  },
  {
    id: "local-8",
    type: "twopart",
    category: "Christmas",
    setup: "What do you call Santa when he takes a break?",
    delivery: "Santa Pause."
  },
  {
    id: "local-9",
    type: "single",
    category: "Misc",
    text: "I ordered a chicken and an egg online. I’ll let you know which comes first."
  },
  {
    id: "local-10",
    type: "single",
    category: "Pun",
    text: "I’ve just written a song about tortillas. Actually, it’s more of a wrap."
  },
  {
    id: "local-11",
    type: "twopart",
    category: "Programming",
    setup: "Why did the developer go broke?",
    delivery: "Because he used up all his cache."
  },
  {
    id: "local-12",
    type: "single",
    category: "Misc",
    text: "My wife told me to stop impersonating a flamingo. I had to put my foot down."
  },
  {
    id: "local-13",
    type: "single",
    category: "Pun",
    author: "kish-00",
    url: "https://github.com/kish-00",
    text: "I’d tell you a chemistry joke, but I know I wouldn’t get a reaction."
  },
  {
    id: "local-14",
    type: "twopart",
    category: "Programming",
    author: "kish-00",
    url: "https://github.com/kish-00",
    setup: "Why did the function go to therapy?",
    delivery: "It had too many return issues."
  },
  {
    id: "classic-1",
    type: "single",
    category: "Classics",
    origin: "Folk joke in print since the 1800s",
    text: "Why did the chicken cross the road? To get to the other side."
  },
  {
    id: "classic-2",
    type: "twopart",
    category: "Classics",
    origin: "Vaudeville-era joke riddle, early 1900s",
    setup: "What’s black and white and red all over?",
    delivery: "A newspaper."
  },
  {
    id: "classic-3",
    type: "twopart",
    category: "Classics",
    origin: "Vaudeville-era joke riddle, early 1900s",
    setup: "What did the big chimney say to the little chimney?",
    delivery: "You’re too young to smoke."
  },
  {
    id: "classic-4",
    type: "twopart",
    category: "Classics",
    origin: "Folk joke collected before 1930",
    setup: "What did one wall say to the other wall?",
    delivery: "I’ll meet you at the corner."
  },
  {
    id: "classic-5",
    type: "twopart",
    category: "Classics",
    origin: "Folk joke collected before 1930",
    setup: "What’s brown and sticky?",
    delivery: "A stick."
  },
  {
    id: "classic-6",
    type: "twopart",
    category: "Classics",
    origin: "Vaudeville-era joke riddle, early 1900s",
    setup: "Why do firemen wear red suspenders?",
    delivery: "To keep their pants up."
  },
  {
    id: "classic-7",
    type: "twopart",
    category: "Classics",
    origin: "Folk wordplay collected before 1930",
    setup: "How do you catch a unique rabbit?",
    delivery: "Unique up on it."
  }
];

function poolFor(category = "Any") {
  if (category === "Any") {
    return fallbackJokes;
  }

  const pool = fallbackJokes.filter((joke) => joke.category === category);

  return pool.length > 0 ? pool : fallbackJokes;
}

export function classicsPool() {
  return fallbackJokes.filter((joke) => joke.category === "Classics");
}

export function randomFallbackJoke(category = "Any", reactions = {}) {
  const joke = pickWeightedJoke(poolFor(category), reactions);

  return { ...joke, source: "fallback" };
}

export function randomClassicsJoke(reactions = {}) {
  const joke = pickWeightedJoke(classicsPool(), reactions);

  return { ...joke, source: "fallback" };
}