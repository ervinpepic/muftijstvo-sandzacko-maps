const DEFAULT_CACHE_VALIDITY = 1000 * 60 * 60 * 24 * 30; // 30 days

interface CachedPayload<T> {
  timestamp: number;
  data: T;
  validityPeriod?: number;
}

function isStorageAvailable(): boolean {
  return (
    typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
  );
}

export const StorageUtil = {
  /**
   * Saves serializable data to localStorage with a timestamp and optional TTL.
   */
  saveToLocalStorage<T>(key: string, data: T, validityPeriod?: number): void {
    if (!isStorageAvailable()) {
      return;
    }

    try {
      const payload: CachedPayload<T> = {
        timestamp: Date.now(),
        data,
        ...(validityPeriod !== undefined ? { validityPeriod } : {}),
      };
      window.localStorage.setItem(key, JSON.stringify(payload));
    } catch (error) {
      console.warn(`Unable to save "${key}" to localStorage:`, error);
    }
  },

  /**
   * Retrieves and validates cached data from localStorage, automatically purging expired or corrupted entries.
   */
  getFromLocalStorage<T>(
    key: string,
    validityPeriod: number = DEFAULT_CACHE_VALIDITY,
  ): T | null {
    if (!isStorageAvailable()) {
      return null;
    }

    try {
      const rawItem = window.localStorage.getItem(key);
      if (!rawItem) {
        return null;
      }

      const parsed = JSON.parse(rawItem) as Partial<CachedPayload<T>>;
      const effectiveValidity = parsed.validityPeriod ?? validityPeriod;

      if (
        typeof parsed.timestamp !== 'number' ||
        parsed.data === undefined ||
        parsed.data === null ||
        !this.isCacheValid(parsed.timestamp, effectiveValidity)
      ) {
        this.removeFromLocalStorage(key);
        return null;
      }

      return parsed.data;
    } catch (error) {
      console.error(`Error reading "${key}" from localStorage:`, error);
      this.removeFromLocalStorage(key);
      return null;
    }
  },

  removeFromLocalStorage(key: string): void {
    if (!isStorageAvailable()) {
      return;
    }
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore storage access errors
    }
  },

  clearAll(): void {
    if (!isStorageAvailable()) {
      return;
    }
    try {
      window.localStorage.clear();
    } catch {
      // Ignore storage access errors
    }
  },

  isCacheValid(
    timestamp: number,
    validityPeriod: number = DEFAULT_CACHE_VALIDITY,
  ): boolean {
    return Date.now() - timestamp < validityPeriod;
  },
};
