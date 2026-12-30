import { Marker } from '../interface/Marker';
import { normalizeString } from './input-validators';

interface ScoredSuggestion {
  label: string;
  normalized: string;
  matchIndex: number;
  isWordBoundary: boolean;
}

/**
 * Generates unique, relevance-sorted autocomplete suggestions from filtered markers
 * by matching normalized waqf names and cadastral parcel numbers.
 *
 * @param filteredMarkers The markers to derive suggestions from.
 * @param searchQuery The normalized search text entered by the user.
 * @returns Unique suggestion labels sorted by relevance.
 */
export function generateSearchSuggestions(
  filteredMarkers: readonly Marker[],
  searchQuery: string,
): string[] {
  const trimmedQuery = searchQuery?.trim();
  if (!trimmedQuery || !filteredMarkers?.length) {
    return [];
  }

  try {
    const normalizedQuery = normalizeString(trimmedQuery);
    if (!normalizedQuery) {
      return [];
    }

    const candidatesMap = new Map<string, ScoredSuggestion>();

    for (const marker of filteredMarkers) {
      const vakufName = marker.vakufName?.trim() ?? '';
      const parcelNumber = marker.cadastralParcelNumber?.trim() ?? '';

      const normalizedName = vakufName ? normalizeString(vakufName) : '';
      const normalizedParcel = parcelNumber
        ? normalizeString(parcelNumber)
        : '';

      const nameMatches =
        normalizedName.length > 0 && normalizedName.includes(normalizedQuery);
      const parcelMatches =
        normalizedParcel.length > 0 &&
        normalizedParcel.includes(normalizedQuery);

      if (!nameMatches && !parcelMatches) {
        continue;
      }

      // Prefer plain vakuf name if it matches directly; otherwise prefix with parcel number
      // (Note: SearchComponent splits on the first space when parcelMatches is used)
      const label =
        parcelMatches && !nameMatches
          ? `${parcelNumber} • ${vakufName}`
          : vakufName;

      if (!candidatesMap.has(label)) {
        const normalizedLabel = normalizeString(label);
        const matchIndex = normalizedLabel.indexOf(normalizedQuery);
        const isWordBoundary =
          matchIndex === 0 ||
          (matchIndex > 0 && /[\s\-•/]/.test(normalizedLabel[matchIndex - 1]));

        candidatesMap.set(label, {
          label,
          normalized: normalizedLabel,
          matchIndex,
          isWordBoundary,
        });
      }
    }

    return Array.from(candidatesMap.values())
      .sort((a, b) => compareSuggestions(a, b, normalizedQuery))
      .map((item) => item.label);
  } catch (error) {
    console.error('Error generating search suggestions:', error);
    return [];
  }
}

/**
 * Compares two scored suggestions to determine their relevance order.
 *
 * @param a The first suggestion to compare.
 * @param b The second suggestion to compare.
 * @param normalizedQuery The normalized search query.
 * @returns A negative value when `a` should precede `b`, or a positive value when `b` should precede `a`.
 */
function compareSuggestions(
  a: ScoredSuggestion,
  b: ScoredSuggestion,
  normalizedQuery: string,
): number {
  // 1. Exact match first
  if (a.normalized === normalizedQuery) return -1;
  if (b.normalized === normalizedQuery) return 1;

  // 2. Prefix match (starts with query)
  const aStarts = a.matchIndex === 0;
  const bStarts = b.matchIndex === 0;
  if (aStarts !== bStarts) {
    return aStarts ? -1 : 1;
  }

  // 3. Word-boundary match over mid-word match
  if (a.isWordBoundary !== b.isWordBoundary) {
    return a.isWordBoundary ? -1 : 1;
  }

  // 4. Earlier match position
  if (a.matchIndex !== b.matchIndex) {
    return a.matchIndex - b.matchIndex;
  }

  // 5. Bosnian alphabetical fallback
  return a.normalized.localeCompare(b.normalized, 'bs');
}
