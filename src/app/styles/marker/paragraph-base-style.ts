import { Marker } from '../../interface/Marker';

export interface ParagraphDetail {
  icon: string;
  title: string;
  content: string;
  isHtml?: boolean;
}

/**
 * Escapes HTML-special characters in a value to prevent unsafe HTML output.
 *
 * @param value The text or numeric value to escape.
 * @returns The escaped string, or an empty string for nullish values.
 */
function escapeHtml(value: string | number | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Formats a text value as escaped HTML or supplies a fallback label.
 *
 * @param value The text or numeric value to format.
 * @returns The escaped value or "Nema podatka" when empty.
 */
function formatText(value: string | number | null | undefined): string {
  const str = value !== null && value !== undefined ? String(value).trim() : '';
  return str ? escapeHtml(str) : 'Nema podatka';
}

/**
 * Formats a waqf founding year with a fallback label.
 *
 * @param year The founding year or other founding date value.
 * @returns The escaped year with a Bosnian-year suffix, or "Nema datum".
 */
function formatYearFounded(year: string | number | null | undefined): string {
  const str = year !== null && year !== undefined ? String(year).trim() : '';
  if (!str) {
    return 'Nema datum';
  }
  const cleanYear = str.replace(/\.+$/, '');
  return `${escapeHtml(cleanYear)}. god.`;
}

/**
 * Formats an area value with square-meter markup.
 *
 * @param area The area size to format.
 * @returns The formatted area content and whether it contains HTML.
 */
function formatAreaSize(area: string | number | null | undefined): {
  content: string;
  isHtml: boolean;
} {
  const str = area !== null && area !== undefined ? String(area).trim() : '';
  if (!str) {
    return { content: 'Nema podatka', isHtml: false };
  }
  return {
    content: `${escapeHtml(str)} m<sup>2</sup>`,
    isHtml: true,
  };
}

/**
 * Generates a clean, scannable metadata row with an icon badge, label, and value.
 *
 * @param icon The Material Symbols icon name.
 * @param title The metadata label.
 * @param content The formatted metadata value.
 * @param _isHtml Reserved content-format flag.
 * @returns An HTML string for a styled metadata row.
 */
export const createParagraphHTML = (
  icon: string,
  title: string,
  content: string,
  _isHtml: boolean = false,
): string => {
  const cleanTitle = escapeHtml(title.replace(/:\s*$/, ''));

  return `
    <div
      title="Prikazuje ${cleanTitle.toLowerCase()} vakufa"
      style="
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 6px 0;
        border-bottom: 1px solid #f3f4f6;
      "
    >
      <span
        class="material-symbols-outlined"
        aria-hidden="true"
        style="
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 28px;
          height: 28px;
          border-radius: 8px;
          background: #f3f4f6;
          color: #367847;
          font-size: 17px;
          flex-shrink: 0;
        "
      >
        ${escapeHtml(icon)}
      </span>

      <div style="min-width: 0; flex: 1; line-height: 1.25;">
        <div style="
          font-size: 11px;
          font-weight: 500;
          color: #6b7280;
          margin-bottom: 1px;
        ">
          ${cleanTitle}
        </div>
        <div style="
          font-size: 13px;
          font-weight: 600;
          color: #111827;
          word-break: break-word;
        ">
          ${content}
        </div>
      </div>
    </div>
  `;
};

/**
 * Constructs metadata detail items for a given waqf marker.
 *
 * @param marker The marker whose metadata details are generated.
 * @returns The formatted paragraph detail items.
 */
export const getParagraphDetails = (marker: Marker): ParagraphDetail[] => {
  const area = formatAreaSize(marker.areaSize);

  return [
    {
      icon: 'calendar_month',
      title: marker.vakufType === 'Džamija' ? 'Izgrađena' : 'Uvakufljeno',
      content: formatYearFounded(marker.yearFounded),
    },
    {
      icon: 'map',
      title: 'Katastarska parcela',
      content: formatText(marker.cadastralParcelNumber),
    },
    {
      icon: 'contract',
      title: 'List nepokretnosti',
      content: formatText(marker.realEstateNumber),
    },
    {
      icon: 'area_chart',
      title: 'Površina parcele',
      content: area.content,
      isHtml: area.isHtml,
    },
    {
      icon: 'location_city',
      title: 'Katastarska opština',
      content: formatText(marker.cadastralMunicipality),
    },
    {
      icon: 'signpost',
      title: 'Ulica | Potes',
      content: formatText(marker.streetName),
    },
  ];
};
