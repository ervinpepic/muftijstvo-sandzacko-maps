import { Pipe, PipeTransform } from '@angular/core';
import * as Utils from '../utils/input-validators';

@Pipe({
  name: 'highlightSearchTerm',
  standalone: true,
})
export class HighlightSearchTermPipe implements PipeTransform {
  /**
   * Highlights matching search terms (including Bosnian diacritic variants)
   * safely after escaping HTML entities.
   *
   * @param value The text in which matching terms should be highlighted.
   * @param searchTerm The term to find within the text.
   * @returns Escaped HTML containing marked search matches.
   */
  transform(
    value: string | null | undefined,
    searchTerm: string | null | undefined,
  ): string {
    if (!value) {
      return '';
    }

    const trimmedTerm = searchTerm?.trim();
    if (!trimmedTerm) {
      return this.escapeHtml(value);
    }

    const escapedValue = this.escapeHtml(value);

    try {
      const escapedSearchTerm = Utils.escapeRegExp(trimmedTerm);
      const normalizedSearchTerm = Utils.substituteChars(
        escapedSearchTerm,
        Utils.searchCharMap,
      );

      if (!normalizedSearchTerm) {
        return escapedValue;
      }

      const regex = new RegExp(`(${normalizedSearchTerm})`, 'gi');
      return escapedValue.replace(
        regex,
        '<mark class="search-highlight">$1</mark>',
      );
    } catch {
      return escapedValue;
    }
  }

  /**
   * Escapes HTML-special characters in a text value.
   *
   * @param str The text to escape.
   * @returns The text with HTML-special characters encoded.
   */
  private escapeHtml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}
