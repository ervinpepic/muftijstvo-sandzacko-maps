import { collection, getDocs, getFirestore } from 'firebase/firestore';
import { MapPolygonGMP } from '../interface/Polygon';
import { adjustPolygonVisibilityOnZoom } from '../utils/dynamic-zoom';

const POLYGON_STYLE: google.maps.PolygonOptions = {
  geodesic: true,
  clickable: false,
  strokeColor: '#0f2b30',
  strokeOpacity: 0.85,
  strokeWeight: 2,
  fillColor: '#194248',
  fillOpacity: 0.25,
};

const CACHE_KEY = 'vakuf_sandzak_polygons_v1';
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 dana

interface CachedPolygons {
  timestamp: number;
  data: MapPolygonGMP[];
}

export class PolygonsBoundaries {
  private readonly polygons = new Map<string, google.maps.Polygon>();
  private readonly zoomCleanupFns: Array<() => void> = [];
  private isDestroyed = false;

  /**
   * Creates a polygon-boundary manager for the supplied Google Map.
   * @param map The Google Map on which the municipality polygons are displayed.
   */
  constructor(private readonly map: google.maps.Map) {}

  /**
   * Fetches municipality polygons (from cache or Firestore) and draws them on the map.
   * @returns A promise that resolves after the polygons are drawn or restored.
   */
  async drawPolygons(): Promise<void> {
    if (this.polygons.size > 0) {
      this.setAllVisible(true);
      return;
    }

    const polygonData = await this.loadPolygonsData();

    // Ako je mapa uništena dok su se podaci učitavali, prekini
    if (this.isDestroyed) {
      return;
    }

    for (const item of polygonData) {
      const polygon = this.createPolygon(item.delimiter);
      polygon.setMap(this.map);
      const cleanupZoom = adjustPolygonVisibilityOnZoom(this.map, polygon);
      this.zoomCleanupFns.push(cleanupZoom);
      this.polygons.set(item.name, polygon);
    }
  }

  /**
   * Loads polygons from localStorage cache if fresh, otherwise fetches from Firestore.
   * @returns The cached or fetched municipality polygon data, or an empty array on failure.
   */
  private async loadPolygonsData(): Promise<MapPolygonGMP[]> {
    try {
      const cachedRaw = localStorage.getItem(CACHE_KEY);
      if (cachedRaw) {
        const parsed: CachedPolygons = JSON.parse(cachedRaw);
        if (
          Array.isArray(parsed.data) &&
          parsed.data.length > 0 &&
          Date.now() - parsed.timestamp < CACHE_TTL_MS
        ) {
          return parsed.data;
        }
      }
    } catch {
      // Ignoriši greške sa localStorage (npr. private browsing ili pun keš)
    }

    try {
      const db = getFirestore();
      const snapshot = await getDocs(collection(db, 'polygons'));
      const fetched: MapPolygonGMP[] = [];

      snapshot.forEach((docSnap) => {
        const docData = docSnap.data();
        if (docData?.['name'] && Array.isArray(docData?.['paths'])) {
          fetched.push({
            name: docData['name'],
            delimiter: docData['paths'],
          });
        }
      });

      if (fetched.length > 0) {
        try {
          const cachePayload: CachedPolygons = {
            timestamp: Date.now(),
            data: fetched,
          };
          localStorage.setItem(CACHE_KEY, JSON.stringify(cachePayload));
        } catch {
          // Ako localStorage premaši kvotu (5MB), samo nastavi bez keširanja
        }
      }

      return fetched;
    } catch (error) {
      console.error('Greška pri učitavanju poligona iz Firestore-a:', error);
      return [];
    }
  }

  /**
   * Retrieves a specific polygon instance by name (e.g. 'rozajePolygon').
   * @param name The municipality polygon name to retrieve.
   * @returns The matching Google Maps polygon, or undefined when it is not loaded.
   */
  getPolygon(name: string): google.maps.Polygon | undefined {
    return this.polygons.get(name);
  }

  /**
   * Toggles visibility of all municipality polygons on the map.
   * @param visible True to show all polygons; false to hide them.
   * @returns Nothing.
   */
  setAllVisible(visible: boolean): void {
    const targetMap = visible ? this.map : null;
    this.polygons.forEach((polygon) => polygon.setMap(targetMap));
  }

  /**
   * Removes all polygons and cleans up their event listeners.
   * @returns Nothing.
   */
  clearPolygons(): void {
    this.isDestroyed = true;
    this.zoomCleanupFns.forEach((cleanup) => cleanup());
    this.zoomCleanupFns.length = 0;

    this.polygons.forEach((polygon) => {
      google.maps.event.clearInstanceListeners(polygon);
      polygon.setMap(null);
    });
    this.polygons.clear();
  }

  /**
   * Creates a Google Maps polygon from a set of geographic paths.
   * @param paths The latitude and longitude coordinates that form the polygon boundary.
   * @returns A configured Google Maps polygon instance.
   */
  private createPolygon(
    paths: google.maps.LatLngLiteral[],
  ): google.maps.Polygon {
    return new google.maps.Polygon({
      ...POLYGON_STYLE,
      paths,
    });
  }
}
