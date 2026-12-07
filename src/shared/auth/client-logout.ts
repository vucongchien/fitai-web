const FITAI_STORAGE_PREFIXES = ["fitai_", "fitai-", "fitai:"] as const;

export function clearClientSessionStorage() {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.sessionStorage.clear();
  } catch {
    // Ignore storage access errors in restricted browsing modes.
  }

  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && FITAI_STORAGE_PREFIXES.some((prefix) => key.startsWith(prefix))) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors in restricted browsing modes.
  }
}
