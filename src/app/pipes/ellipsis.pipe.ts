import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'ellipsis',
  standalone: true,
})
export class EllipsisPipe implements PipeTransform {
  /**
   * Truncates a string and appends a suffix when it exceeds `maxLength`.
   * Optionally avoids cutting mid-word and trims trailing spaces/punctuation.
   *
   * @param value The text to truncate.
   * @param maxLength The maximum length of the returned truncated text.
   * @param suffix The text appended after truncation.
   * @param preserveWords Whether truncation should avoid cutting a word.
   * @returns The trimmed original text or a truncated text with the suffix.
   */
  transform(
    value: string | null | undefined,
    maxLength: number,
    suffix: string = '...',
    preserveWords: boolean = false,
  ): string {
    if (!value || typeof value !== 'string' || maxLength <= 0) {
      return '';
    }

    const normalized = value.trim();
    if (normalized.length <= maxLength) {
      return normalized;
    }

    const sliceLimit =
      maxLength > suffix.length ? maxLength - suffix.length : maxLength;
    let truncated = normalized.slice(0, sliceLimit);

    if (preserveWords) {
      const lastSpaceIndex = truncated.lastIndexOf(' ');
      if (lastSpaceIndex > 0) {
        truncated = truncated.slice(0, lastSpaceIndex);
      }
    }

    return truncated.replace(/[\s,.-]+$/, '') + suffix;
  }
}
