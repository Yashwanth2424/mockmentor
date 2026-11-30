// Some browsers (for example in private mode) block localStorage, so we fall back to memory.
const memory = new Map();

export function readSetting(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return memory.get(key) ?? null;
  }
}

export function saveSetting(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    memory.set(key, value);
  }
}
