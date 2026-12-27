export const loadFromStorage = <T>(key: string, parse: (value: unknown) => T, fallback: T): T => {
  try {
    const value = window.localStorage.getItem(key);
    return value ? parse(JSON.parse(value)) : fallback;
  } catch {
    return fallback;
  }
};

export const removeFromStorage = (key: string): void => {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Browser privacy settings can deny local storage.
  }
};

/** Returns false when the browser denies storage or it is full. The value then lives in memory only. */
export const saveToStorage = <T>(key: string, value: T): boolean => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};
