const MOBILE_SCREEN_WIDTH_THRESHOLD = 600;
const ZOOM_LEVEL_MOBILE = 8.1;
const ZOOM_LEVEL_DEFAULT = 9;
const DEFAULT_POLYGON_MAX_ZOOM = 11;

/**
 * Determines the initial zoom level based on viewport width.
 * Uses a wider view on mobile screens so the entire Sandžak region fits comfortably.
 *
 * @returns The initial map zoom level for the current viewport.
 */
export function getInitialZoomLevel(): number {
  if (typeof window === 'undefined') {
    return ZOOM_LEVEL_DEFAULT;
  }

  return window.innerWidth < MOBILE_SCREEN_WIDTH_THRESHOLD
    ? ZOOM_LEVEL_MOBILE
    : ZOOM_LEVEL_DEFAULT;
}

/**
 * Automatically hides municipality polygons when zoomed in past `zoomThreshold`
 * so street details and waqf parcels stay uncluttered, and restores them when zooming out.
 * Returns a cleanup function to remove the Google Maps event listener.
 *
 * @param map The Google Maps instance whose zoom changes are monitored.
 * @param polygon The municipality polygon whose visibility is controlled.
 * @param zoomThreshold The maximum zoom level at which the polygon remains visible.
 * @returns A cleanup function that removes the zoom event listener.
 */
export function adjustPolygonVisibilityOnZoom(
  map: google.maps.Map,
  polygon: google.maps.Polygon,
  zoomThreshold: number = DEFAULT_POLYGON_MAX_ZOOM,
): () => void {
  let isPolygonVisible = polygon.getMap() !== null;

  const updateVisibility = (): void => {
    const currentZoom = map.getZoom();
    if (typeof currentZoom !== 'number') {
      return;
    }

    const shouldBeVisible = currentZoom <= zoomThreshold;
    if (shouldBeVisible && !isPolygonVisible) {
      polygon.setMap(map);
      isPolygonVisible = true;
    } else if (!shouldBeVisible && isPolygonVisible) {
      polygon.setMap(null);
      isPolygonVisible = false;
    }
  };

  // Sync immediately with initial map zoom
  updateVisibility();

  const listener = map.addListener('zoom_changed', updateVisibility);
  return () => google.maps.event.removeListener(listener);
}
