const CHAR_REPLACEMENTS: Record<string, string> = {
  dj: 'd',
  đ: 'd',
  q: 'k',
  x: 'ks',
  w: 'v',
};

const CHAR_REPLACEMENT_REGEX = new RegExp(
  Object.keys(CHAR_REPLACEMENTS).join('|'),
  'g',
);

/**
 * Maps ASCII / Latin characters to regex patterns matching Bosnian diacritic variants
 * for HighlightSearchTermPipe.
 */
export const searchCharMap: Record<string, string> = {
  s: '[sš]',
  š: '[sš]',
  dj: '(?:đ|dj)',
  đ: '(?:đ|dj)',
  c: '[cćč]',
  ć: '[cćč]',
  č: '[cćč]',
  z: '[zž]',
  ž: '[zž]',
  w: '[wv]',
  q: '[qk]',
  x: '(?:ks|x)',
};

const SEARCH_CHAR_REGEX = new RegExp(
  Object.keys(searchCharMap).join('|'),
  'gi',
);

/**
 * Replaces characters in the input string based on the provided character map.
 *
 * @param input The text whose characters should be replaced.
 * @param charMap The character or character-sequence replacements to apply.
 * @returns The text with matching characters replaced.
 */
export function substituteChars(
  input: string,
  charMap: Record<string, string>,
): string {
  if (!input) {
    return '';
  }
  const regex =
    charMap === searchCharMap
      ? SEARCH_CHAR_REGEX
      : new RegExp(Object.keys(charMap).join('|'), 'gi');

  return input.replace(regex, (match) => charMap[match.toLowerCase()] ?? match);
}

/**
 * Escapes special regular expression characters in a string.
 *
 * @param value The text to escape for use in a regular expression.
 * @returns The escaped text.
 */
export function escapeRegExp(value: string): string {
  if (!value) {
    return '';
  }
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Checks if the input string is strictly numeric or a cadastral parcel fraction (e.g. "124" or "124/2").
 *
 * @param input The text to validate.
 * @returns `true` when the input contains only digits or a digit fraction.
 */
export function isNumericInput(input: string): boolean {
  const trimmed = input?.trim();
  if (!trimmed) {
    return false;
  }
  return /^\d+(?:\/\d+)?$/.test(trimmed);
}

/**
 * Validates whether the search input contains allowed characters:
 * Latin letters (including č, ć, ž, š, đ), numbers, spaces, dots, hyphens, and parcel slashes.
 *
 * @param inputField The search text to validate.
 * @returns `true` when the input contains only allowed characters.
 */
export function validateInputField(inputField: string): boolean {
  const trimmed = inputField?.trim();
  if (!trimmed) {
    return false;
  }
  return /^[A-Za-z0-9\u00C0-\u017F(][A-Za-z0-9\u00C0-\u017F\s./()-]*$/.test(
    trimmed,
  );
}

/**
 * Normalizes a string to lowercase ASCII-friendly form for accent- and digraph-insensitive search.
 *
 * @param inputValue The text to normalize.
 * @returns The normalized lowercase text.
 */
export function normalizeString(inputValue: string): string {
  if (!inputValue) {
    return '';
  }

  return inputValue
    .toLowerCase()
    .replace(
      CHAR_REPLACEMENT_REGEX,
      (match) => CHAR_REPLACEMENTS[match] ?? match,
    )
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}
