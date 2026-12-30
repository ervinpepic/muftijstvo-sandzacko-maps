const DEFAULT_CACHE_VALIDITY = 1000 * 60 * 60 * 24 * 30; // 30 days

interface CachedPayload<T> {
  timestamp: number;
  data: T;
  validityPeriod?: number;
}

/**
 * Determines whether browser local storage is available.
 *
 * @returns `true` when local storage can be accessed in the current environment.
 */
function isStorageAvailable(): boolean {
  return (
    typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
  );
}

export const StorageUtil = {
  /**
   * Saves serializable data to localStorage with a timestamp and optional TTL.
   *
   * @param key The storage key used to identify the cached value.
   * @param data The serializable value to cache.
   * @param validityPeriod Optional cache lifetime in milliseconds.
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
   *
   * @param key The storage key used to identify the cached value.
   * @param validityPeriod The cache lifetime to use when no payload-specific lifetime exists.
   * @returns The cached value, or `null` when it is missing or invalid.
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

  /**
   * Removes a single cached value from localStorage.
   *
   * @param key The storage key to remove.
   */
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

  /**
   * Removes all values stored by the application in localStorage.
   */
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

  /**
   * Checks whether a cached timestamp is still within its validity period.
   *
   * @param timestamp The cache creation timestamp in milliseconds.
   * @param validityPeriod The cache lifetime in milliseconds.
   * @returns `true` when the cache is still valid.
   */
  isCacheValid(
    timestamp: number,
    validityPeriod: number = DEFAULT_CACHE_VALIDITY,
  ): boolean {
    return Date.now() - timestamp < validityPeriod;
  },
};
