import { Marker } from '../../interface/Marker';
import {
  createParagraphHTML,
  getParagraphDetails,
} from './paragraph-base-style';

/**
 * Escapes HTML-special characters in a string value.
 *
 * @param value The text to escape.
 * @returns The escaped string, or an empty string for missing values.
 */
function escapeHtml(value: string | null | undefined): string {
  if (!value) {
    return '';
  }
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Builds a Google Maps directions URL for a marker position.
 *
 * @param position The latitude and longitude of the destination.
 * @returns A Google Maps directions URL, or an empty string for invalid positions.
 */
function buildDirectionsUrl(
  position?: google.maps.LatLngLiteral | google.maps.LatLng | null,
): string {
  if (!position) {
    return '';
  }

  const lat =
    typeof position.lat === 'function' ? position.lat() : position.lat;
  const lng =
    typeof position.lng === 'function' ? position.lng() : position.lng;

  if (typeof lat !== 'number' || typeof lng !== 'number') {
    return '';
  }

  const params = new URLSearchParams({
    api: '1',
    destination: `${lat},${lng}`,
  });

  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/**
 * Builds an email link for submitting a better waqf photograph.
 *
 * @param vakufName The name included in the email subject.
 * @returns A mailto URL with an encoded subject.
 */
function buildMailtoUrl(vakufName?: string): string {
  const subject = encodeURIComponent(`Fotografija vakufa: ${vakufName ?? ''}`);
  return `mailto:dev.ervinpepic@gmail.com?subject=${subject}`;
}

/**
 * Generates the HTML content for a marker information window.
 *
 * @param marker The waqf marker whose details are rendered.
 * @param isMobile Whether the window should use mobile-optimized dimensions.
 * @returns An HTML string for the marker information window.
 */
export function infoWindowStyle(marker: Marker, isMobile = false): string {
  const isMosque = marker.vakufType === 'Džamija';
  const safeName = escapeHtml(marker.vakufName);
  const safeType = escapeHtml(marker.vakufType || 'Vakuf');
  const safeImage = escapeHtml(marker.vakufImage);

  const photoToggleLabel = isMosque
    ? 'Prikaži fotografiju džamije'
    : 'Prikaži fotografiju vakufa';

  const paragraphDetails = getParagraphDetails(marker);
  const paragraphsHtml = paragraphDetails
    .map(({ icon, title, content, isHtml }) =>
      createParagraphHTML(icon, title, content, isHtml),
    )
    .join('');

  const mapsDirectionsUrl = buildDirectionsUrl(marker.position);
  const mailtoUrl = buildMailtoUrl(marker.vakufName);

  const gridColumns =
    !isMobile && safeImage
      ? 'minmax(0, 1.15fr) minmax(0, 1fr)'
      : 'minmax(0, 1fr)';

  return `
    <div style="
      width: 100%;
      max-width: ${isMobile ? 'calc(100vw - 56px)' : '580px'};
      box-sizing: border-box;
      padding: 4px 2px 2px;
      font-family: inherit;
      color: #1f2937;
    ">
      <div style="
        display: grid;
        grid-template-columns: ${gridColumns};
        gap: ${isMobile ? '10px' : '14px'};
        align-items: start;
      ">
        <!-- Lijeva kolona: Naslov i detalji -->
        <div style="min-width: 0;">
          <div style="display: flex; align-items: flex-start; gap: 10px; margin-bottom: 10px;">
            <div style="
              display: inline-flex;
              align-items: center;
              justify-content: center;
              width: 38px;
              height: 38px;
              border-radius: 10px;
              background: rgba(54, 120, 71, 0.12);
              color: #194248;
              flex-shrink: 0;
            ">
              <span
                class="material-symbols-outlined"
                title="${isMosque ? 'Simbolički grafički prikaz džamije' : 'Simbolički grafički prikaz parcele'}"
                style="font-size: 22px;"
              >
                ${isMosque ? 'mosque' : 'file_map'}
              </span>
            </div>

            <div style="min-width: 0; flex: 1;">
              <span style="
                display: inline-block;
                padding: 2px 8px;
                margin-bottom: 4px;
                border-radius: 999px;
                background: #194248;
                color: #b6a37c;
                font-size: 11px;
                font-weight: 600;
              ">
                ${safeType}
              </span>
              <h5
                title="Naziv vakufa"
                style="
                  margin: 0;
                  font-size: 15px;
                  font-weight: 700;
                  line-height: 1.3;
                  color: #111827;
                  word-break: break-word;
                "
              >
                ${safeName}
              </h5>
            </div>
          </div>

          <hr style="margin: 8px 0 6px; border: 0; border-top: 1px solid #e5e7eb;" />

          <div>
            ${paragraphsHtml}
          </div>
        </div>

        <!-- Desna kolona (Desktop) / Donja sekcija (Mobilni): Fotografija -->
        ${
          safeImage
            ? `
          <div style="min-width: 0;">
            <details ${isMobile ? '' : 'open'} onclick="event.stopPropagation();" style="
              border: 1px solid #e5e7eb;
              border-radius: 12px;
              background: #f9fafb;
              overflow: hidden;
            ">
              <summary style="
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
                padding: 8px 10px;
                font-size: 12.5px;
                font-weight: 600;
                color: #194248;
                cursor: pointer;
                list-style: none;
                user-select: none;
              ">
                <span style="display: inline-flex; align-items: center; gap: 6px;">
                  <span class="material-symbols-outlined" style="font-size: 18px; color: #367847;">imagesmode</span>
                  <span>${photoToggleLabel}</span>
                </span>
                <span class="material-symbols-outlined" style="font-size: 18px; color: #6b7280;">expand_more</span>
              </summary>

              <div style="padding: 8px 10px 10px; border-top: 1px solid #e5e7eb; background: #ffffff;">
                <img
                  src="${safeImage}"
                  alt="Fotografija vakufa: ${safeName}"
                  title="Fotografija vakufa"
                  loading="lazy"
                  onerror="this.style.display='none'; this.nextElementSibling.style.display='block';"
                  style="
                    display: block;
                    width: 100%;
                    max-height: ${isMobile ? '170px' : '210px'};
                    object-fit: cover;
                    border-radius: 8px;
                    border: 1px solid #e5e7eb;
                  "
                />
                <p style="
                  display: none;
                  margin: 0;
                  padding: 16px 8px;
                  text-align: center;
                  font-size: 12px;
                  color: #6b7280;
                  background: #f3f4f6;
                  border-radius: 8px;
                ">
                  Fotografija trenutno nije dostupna.
                </p>
              </div>
            </details>
          </div>
        `
            : ''
        }
      </div>

      <!-- Footer Akcije -->
      <div style="
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-top: 10px;
        padding-top: 8px;
        border-top: 1px solid #e5e7eb;
        font-size: 12px;
      ">
        ${
          mapsDirectionsUrl
            ? `
          <a
            href="${mapsDirectionsUrl}"
            target="_blank"
            rel="noopener noreferrer"
            onclick="event.stopPropagation();"
            style="
              display: inline-flex;
              align-items: center;
              gap: 4px;
              padding: 6px 12px;
              border-radius: 8px;
              background: #194248;
              color: #ffffff;
              font-weight: 600;
              text-decoration: none;
              cursor: pointer;
            "
          >
            <span class="material-symbols-outlined" style="font-size: 16px;">directions</span>
            Navigacija
          </a>
        `
            : '<span></span>'
        }

        <a
          href="${mailtoUrl}"
          onclick="event.stopPropagation();"
          title="Pošaljite bolju fotografiju vakufa"
          style="
            display: inline-flex;
            align-items: center;
            gap: 4px;
            color: #367847;
            font-weight: 600;
            text-decoration: none;
            cursor: pointer;
          "
        >
          <span class="material-symbols-outlined" style="font-size: 16px;">add_a_photo</span>
          Pošalji sliku
        </a>
      </div>
    </div>
  `;
}
