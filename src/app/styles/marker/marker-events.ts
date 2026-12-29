import { Marker } from '../../interface/Marker';
import { infoWindowStyle } from './info-window-style';

const MAIN_ICON_PATH = 'assets/icons/marker_main.svg';
const HOVER_ICON_PATH = 'assets/icons/marker_hover.svg';

let sharedInfoWindow: google.maps.InfoWindow | undefined;
const boundMaps = new WeakSet<google.maps.Map>();
let lastMarkerOpenTimestamp = 0;
let hoverIconAvailable = true;
let activePanIdleListener: google.maps.MapsEventListener | undefined;

if (typeof Image !== 'undefined') {
  const preloadHover = new Image();
  preloadHover.onerror = () => {
    hoverIconAvailable = false;
  };
  preloadHover.src = HOVER_ICON_PATH;
}

export function markerHoverEffect(
  marker: google.maps.marker.AdvancedMarkerElement,
  svgImageElement: HTMLImageElement,
): void {
  const target = marker.content as HTMLElement | null;
  if (!target) {
    return;
  }

  svgImageElement.onerror = () => {
    if (svgImageElement.src.includes(HOVER_ICON_PATH)) {
      hoverIconAvailable = false;
      svgImageElement.src = MAIN_ICON_PATH;
    }
  };

  svgImageElement.style.transition =
    'transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1)';
  svgImageElement.style.cursor = 'pointer';

  target.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'touch') return;
    if (hoverIconAvailable) {
      svgImageElement.src = HOVER_ICON_PATH;
    }
    svgImageElement.style.transform = 'scale(1.5)';
  });

  target.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'touch') return;
    svgImageElement.src = MAIN_ICON_PATH;
    svgImageElement.style.transform = 'scale(1)';
  });
}

function centerInfoWindowInViewport(
  map: google.maps.Map,
  position: google.maps.LatLng | google.maps.LatLngLiteral,
  offsetY: number,
): void {
  if (activePanIdleListener) {
    google.maps.event.removeListener(activePanIdleListener);
    activePanIdleListener = undefined;
  }

  map.panTo(position);

  activePanIdleListener = google.maps.event.addListenerOnce(map, 'idle', () => {
    activePanIdleListener = undefined;
    map.panBy(0, offsetY);
  });
}

export function markerClickListener(
  marker: google.maps.marker.AdvancedMarkerElement,
  map: google.maps.Map,
  markerData: Marker,
): void {
  marker.gmpClickable = true;

  if (!boundMaps.has(map)) {
    map.addListener('click', () => {
      if (Date.now() - lastMarkerOpenTimestamp < 300) {
        return;
      }
      sharedInfoWindow?.close();
    });
    boundMaps.add(map);
  }

  marker.addEventListener('gmp-click', (event: Event) => {
    event.stopPropagation();
    lastMarkerOpenTimestamp = Date.now();

    const viewportWidth =
      typeof window !== 'undefined' ? window.innerWidth : 1024;
    const isMobile = viewportWidth < 768;
    const dynamicMaxWidth = isMobile ? Math.max(260, viewportWidth - 32) : 600;

    if (!sharedInfoWindow) {
      sharedInfoWindow = new google.maps.InfoWindow({
        maxWidth: dynamicMaxWidth,
        disableAutoPan: true,
      });
    } else {
      sharedInfoWindow.setOptions({
        maxWidth: dynamicMaxWidth,
        disableAutoPan: true,
      });
    }

    sharedInfoWindow.setContent(infoWindowStyle(markerData, isMobile));
    sharedInfoWindow.open({
      anchor: marker,
      map,
    });

    if (marker.position) {
      // -260px na mobilnom spušta marker u donju trećinu ekrana, ostavljajući pun prostor za InfoWindow gore
      centerInfoWindowInViewport(map, marker.position, isMobile ? -260 : -160);

      if (isMobile) {
        google.maps.event.addListenerOnce(sharedInfoWindow, 'domready', () => {
          const detailsEl = document.querySelector('.gm-style-iw details');
          detailsEl?.addEventListener('toggle', (e) => {
            if ((e.target as HTMLDetailsElement).open) {
              setTimeout(() => map.panBy(0, -130), 50);
            }
          });
        });
      }
    }
  });
}

export function closeActiveInfoWindow(): void {
  if (activePanIdleListener) {
    google.maps.event.removeListener(activePanIdleListener);
    activePanIdleListener = undefined;
  }
  sharedInfoWindow?.close();
}
