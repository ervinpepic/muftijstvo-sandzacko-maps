import { Injectable, inject, signal } from '@angular/core';
import { Firestore, collection, getDocs } from '@angular/fire/firestore';
import { SandzakCity } from '../database/sandzak-cities';
import { VakufObjectType } from '../database/vakuf-types';
import { Marker } from '../interface/Marker';
import {
  markerClickListener,
  markerHoverEffect,
} from '../styles/marker/marker-events';
import { StorageUtil } from '../utils/local-storage-util';

const CACHE_KEY = 'cachedMarkerData';
const MARKER_ICON_PATH = 'assets/icons/marker_main.svg';

@Injectable({
  providedIn: 'root',
})
export class MarkerService {
  private readonly firestore = inject(Firestore);

  public map?: google.maps.Map;
  public markers: google.maps.marker.AdvancedMarkerElement[] = [];
  public readonly markerDataMap = new Map<
    google.maps.marker.AdvancedMarkerElement,
    Marker
  >();

  /** Reactive signals for UI loading state and total marker count */
  readonly markersCount = signal<number>(0);
  readonly isLoading = signal<boolean>(false);

  /** Gets the current number of available markers. */
  get markersNumber(): number {
    return this.markersCount();
  }

  /**
   * Gets the available waqf object type labels.
   *
   * @returns The waqf object type values.
   */
  getVakufObjectTypes(): string[] {
    return Object.values(VakufObjectType);
  }

  /**
   * Gets the available Sandzak city labels.
   *
   * @returns The Sandzak city values.
   */
  getVakufCities(): string[] {
    return Object.values(SandzakCity);
  }

  /**
   * Saves waqf marker data to the local storage cache.
   *
   * @param markerData The marker data to cache.
   */
  private saveMarkerDataToLocalStorage(markerData: Marker[]): void {
    if (markerData.length > 0) {
      StorageUtil.saveToLocalStorage(CACHE_KEY, markerData);
    }
  }

  /**
   * Retrieves waqf marker data from the local storage cache.
   *
   * @returns The cached marker data, or `null` when unavailable.
   */
  private getMarkerDataFromLocalStorage(): Marker[] | null {
    return StorageUtil.getFromLocalStorage<Marker[]>(CACHE_KEY);
  }

  /**
   * Fetches marker data from localStorage cache or Firestore.
   *
   * @returns The cached or fetched marker data, or an empty array on failure.
   */
  async getMarkers(): Promise<Marker[]> {
    const cachedData = this.getMarkerDataFromLocalStorage();
    if (cachedData && cachedData.length > 0) {
      this.markersCount.set(cachedData.length);
      return cachedData;
    }

    try {
      const markersCollection = collection(this.firestore, 'markers');
      const querySnapshot = await getDocs(markersCollection);
      const fetchedMarkersData: Marker[] = querySnapshot.docs.map(
        (doc) => doc.data() as Marker,
      );

      this.saveMarkerDataToLocalStorage(fetchedMarkersData);
      this.markersCount.set(fetchedMarkersData.length);
      return fetchedMarkersData;
    } catch (error) {
      console.error('Error while fetching markers:', error);
      this.markersCount.set(0);
      return [];
    }
  }

  /**
   * Clears existing markers and renders all waqf markers on the map.
   *
   * @param map The Google Map on which markers are created.
   * @returns A promise that resolves after marker creation completes.
   */
  async createMarkers(map: google.maps.Map): Promise<void> {
    this.clearMarkers();
    this.isLoading.set(true);

    try {
      const [markerAdditionalData, markerLibrary] = await Promise.all([
        this.getMarkers(),
        google.maps.importLibrary(
          'marker',
        ) as Promise<google.maps.MarkerLibrary>,
      ]);

      const { AdvancedMarkerElement } = markerLibrary;

      for (const markerData of markerAdditionalData) {
        if (!markerData?.position) {
          continue;
        }
        const marker = this.buildMarker(AdvancedMarkerElement, markerData, map);
        this.markers.push(marker);
        this.markerDataMap.set(marker, markerData);
      }
    } catch (error) {
      console.warn('Error while creating markers:', error);
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Creates an advanced marker element and registers its interactions.
   *
   * @param AdvancedMarkerElement The advanced marker constructor.
   * @param markerData The data represented by the marker.
   * @param map The Google Map that contains the marker.
   * @returns The configured advanced marker element.
   */
  private buildMarker(
    AdvancedMarkerElement: typeof google.maps.marker.AdvancedMarkerElement,
    markerData: Marker,
    map: google.maps.Map,
  ): google.maps.marker.AdvancedMarkerElement {
    const iconEl = document.createElement('img');
    iconEl.src = MARKER_ICON_PATH;
    iconEl.alt = markerData.vakufName;
    iconEl.width = 44;
    iconEl.height = 44;
    iconEl.style.transform = 'scale(1)';
    iconEl.title = markerData.vakufName;
    const marker = new AdvancedMarkerElement({
      position: markerData.position,
      map,
      content: iconEl,
      title: markerData.vakufName,
      collisionBehavior:
        google.maps.CollisionBehavior.OPTIONAL_AND_HIDES_LOWER_PRIORITY,
      gmpClickable: true,
    });

    markerHoverEffect(marker, iconEl);
    markerClickListener(marker, map, markerData);

    return marker;
  }

  /**
   * Removes all rendered markers and clears their associated data.
   */
  clearMarkers(): void {
    this.markers.forEach((marker) => {
      google.maps.event.clearInstanceListeners(marker);
      marker.map = null;
    });
    this.markers = [];
    this.markerDataMap.clear();
  }
}
