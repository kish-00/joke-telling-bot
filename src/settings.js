const STORAGE_KEY = "got-jokes:settings";

export const defaultSettings = {
  category: "Any",
  safeMode: true,
  voiceEnabled: false,
  voiceURI: "",
  rate: 1,
  pitch: 1,
  volume: 1,
  theme: "dark"
};

export function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);

    if (!raw) {
      return { ...defaultSettings };
    }

    const parsed = JSON.parse(raw);

    return {
      ...defaultSettings,
      ...parsed
    };
  } catch {
    return { ...defaultSettings };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore private-mode or storage failures.
  }
}
