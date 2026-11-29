const fallbackJokes = [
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
  }
];

export function randomFallbackJoke(category = "Any") {
  const pool =
    category === "Any"
      ? fallbackJokes
      : fallbackJokes.filter((joke) => joke.category === category);

  const jokes = pool.length > 0 ? pool : fallbackJokes;
  return { ...jokes[Math.floor(Math.random() * jokes.length)], source: "fallback" };
}
