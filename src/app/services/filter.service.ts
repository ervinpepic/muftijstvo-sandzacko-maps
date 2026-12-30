import { Injectable, inject } from '@angular/core';
import { Marker } from '../interface/Marker';
import { closeActiveInfoWindow } from '../styles/marker/marker-events';
import { getInitialZoomLevel } from '../utils/dynamic-zoom';
import { normalizeString } from '../utils/input-validators';
import { MapService } from './map.service';
import { MarkerService } from './marker.service';

const INITIAL_CENTER: google.maps.LatLngLiteral = {
  lat: 42.99603931107363,
  lng: 19.863259815559704,
};

const MAX_SINGLE_MARKER_ZOOM = 16;

@Injectable({
  providedIn: 'root',
})
export class FilterService {
  private readonly mapService = inject(MapService);
  private readonly markerService = inject(MarkerService);

  private _searchQuery = '';
  private _selectedCity: string | null = null;
  private _selectedVakufType: string | null = null;
  private _selectedVakufName: string | null = null;
  private _filteredMarkers: google.maps.marker.AdvancedMarkerElement[] = [];

  private boundsTimeoutId?: ReturnType<typeof setTimeout>;
  private resetTimeoutId?: ReturnType<typeof setTimeout>;
  private singleZoomIdleListener?: google.maps.MapsEventListener;

  /** Gets the markers matching the active filters. */
  get filteredMarkers(): google.maps.marker.AdvancedMarkerElement[] {
    return this._filteredMarkers;
  }
  /** Sets the markers matching the active filters. */
  set filteredMarkers(markers: google.maps.marker.AdvancedMarkerElement[]) {
    this._filteredMarkers = markers;
  }

  /** Gets the current text search query. */
  get searchQuery(): string {
    return this._searchQuery;
  }
  /** Sets the text search query. */
  set searchQuery(value: string) {
    this._searchQuery = value;
  }

  /** Gets the currently selected city filter. */
  get selectedCity(): string | null {
    return this._selectedCity;
  }
  /** Sets the city filter. */
  set selectedCity(value: string | null) {
    this._selectedCity = value;
  }

  /** Gets the currently selected waqf type. */
  get selectedVakufType(): string | null {
    return this._selectedVakufType;
  }
  /** Sets the waqf type filter. */
  set selectedVakufType(value: string | null) {
    this._selectedVakufType = value;
  }

  /** Gets the currently selected waqf name. */
  get selectedVakufName(): string | null {
    return this._selectedVakufName;
  }
  /** Sets the waqf name filter. */
  set selectedVakufName(value: string | null) {
    this._selectedVakufName = value;
  }

  /**
   * Filters markers against active search query and dropdown selections,
   * updates map visibility, and smoothly frames matching markers.
   *
   * @param markers The advanced markers to evaluate.
   * @returns The markers that match all active filters.
   */
  filterMarkers(
    markers: google.maps.marker.AdvancedMarkerElement[],
  ): google.maps.marker.AdvancedMarkerElement[] {
    const normalizedSearchTerm = this.normalizeSearchTerm(this.searchQuery);
    const normalizedSelectedName = this.normalizeSearchTerm(
      this.selectedVakufName,
    );
    const bounds = new google.maps.LatLngBounds();
    const activeMap = this.mapService.map ?? null;

    const visibleMarkers = markers.filter((marker) => {
      const customData = this.markerService.markerDataMap.get(marker);
      const isVisible = Boolean(
        customData &&
        this.isVisibleMarker(
          customData,
          normalizedSearchTerm,
          normalizedSelectedName,
        ),
      );

      marker.map = isVisible ? activeMap : null;

      if (isVisible && marker.position) {
        bounds.extend(marker.position);
      }
      return isVisible;
    });

    if (visibleMarkers.length > 0) {
      this.fitBoundsAfterDelay(bounds, visibleMarkers.length === 1);
    } else {
      closeActiveInfoWindow();
    }

    this.filteredMarkers = visibleMarkers;
    return visibleMarkers;
  }

  /**
   * Determines whether marker data matches every active filter.
   *
   * @param data The marker data to evaluate.
   * @param searchTerm The normalized text search term.
   * @param selectedNameTerm The normalized selected waqf name.
   * @returns `true` when the marker matches all filters.
   */
  private isVisibleMarker(
    data: Marker,
    searchTerm: string,
    selectedNameTerm: string,
  ): boolean {
    return (
      this.matchesCity(data) &&
      this.matchesVakufType(data) &&
      this.matchesVakufName(data, selectedNameTerm) &&
      this.matchesSearchTerm(data, searchTerm)
    );
  }

  /**
   * Checks whether marker data matches the selected city.
   *
   * @param data The marker data to evaluate.
   * @returns `true` when the city filter matches or is inactive.
   */
  private matchesCity(data: Marker): boolean {
    return !this.selectedCity || data.city === this.selectedCity;
  }

  /**
   * Checks whether marker data matches the selected waqf type.
   *
   * @param data The marker data to evaluate.
   * @returns `true` when the waqf type filter matches or is inactive.
   */
  private matchesVakufType(data: Marker): boolean {
    return !this.selectedVakufType || data.vakufType === this.selectedVakufType;
  }

  /**
   * Checks whether marker data matches the selected waqf name.
   *
   * @param data The marker data to evaluate.
   * @param selectedNameTerm The normalized selected waqf name.
   * @returns `true` when the name filter matches or is inactive.
   */
  private matchesVakufName(data: Marker, selectedNameTerm: string): boolean {
    if (!selectedNameTerm) {
      return true;
    }
    return this.normalizeSearchTerm(data.vakufName) === selectedNameTerm;
  }

  /**
   * Checks whether marker name or parcel number contains the search term.
   *
   * @param data The marker data to evaluate.
   * @param searchTerm The normalized text search term.
   * @returns `true` when the marker matches the text search.
   */
  private matchesSearchTerm(data: Marker, searchTerm: string): boolean {
    if (!searchTerm) {
      return true;
    }
    const normalizedVakufName = this.normalizeSearchTerm(data.vakufName);
    const normalizedParcel = this.normalizeSearchTerm(
      data.cadastralParcelNumber,
    );

    return (
      normalizedVakufName.includes(searchTerm) ||
      normalizedParcel.includes(searchTerm)
    );
  }

  /**
   * Normalizes and trims a filter term for comparison.
   *
   * @param term The filter term to normalize.
   * @returns The normalized term, or an empty string when missing.
   */
  private normalizeSearchTerm(term: string | null | undefined): string {
    return term ? normalizeString(term.toLowerCase().trim()) : '';
  }

  /**
   * Cancels pending map zoom timers and idle listeners.
   */
  private clearPendingZoomTimers(): void {
    clearTimeout(this.boundsTimeoutId);
    clearTimeout(this.resetTimeoutId);
    if (this.singleZoomIdleListener) {
      google.maps.event.removeListener(this.singleZoomIdleListener);
      this.singleZoomIdleListener = undefined;
    }
  }

  /**
   * Fits the map to matching marker bounds after a short delay.
   *
   * @param bounds The geographic bounds to fit.
   * @param isSingleMarker Whether the bounds contain only one marker.
   */
  private fitBoundsAfterDelay(
    bounds: google.maps.LatLngBounds,
    isSingleMarker: boolean,
  ): void {
    this.clearPendingZoomTimers();

    this.boundsTimeoutId = setTimeout(() => {
      const map = this.mapService.map;
      if (!map) {
        return;
      }

      map.fitBounds(bounds);

      // Prevent Google Maps from zooming to level 21 when only 1 marker matches
      if (isSingleMarker) {
        this.singleZoomIdleListener = google.maps.event.addListenerOnce(
          map,
          'idle',
          () => {
            this.singleZoomIdleListener = undefined;
            const currentZoom = map.getZoom();
            if (
              currentZoom !== undefined &&
              currentZoom > MAX_SINGLE_MARKER_ZOOM
            ) {
              map.setZoom(MAX_SINGLE_MARKER_ZOOM);
            }
          },
        );
      }
    }, 250);
  }

  /**
   * Determines whether at least one filter is currently active.
   *
   * @returns `true` when any text or dropdown filter is active.
   */
  hasActiveFilters(): boolean {
    return Boolean(
      this.searchQuery.trim() ||
      this.selectedVakufType ||
      this.selectedCity ||
      this.selectedVakufName,
    );
  }

  /**
   * Restores all markers and the default Sandzak map view.
   */
  resetMapToInitialState(): void {
    if (this.hasActiveFilters()) {
      return;
    }

    this.clearPendingZoomTimers();
    closeActiveInfoWindow();

    const map = this.mapService.map ?? null;
    this.markerService.markers.forEach((marker) => {
      marker.map = map;
    });

    this.filteredMarkers = this.markerService.markers;

    if (map) {
      this.resetTimeoutId = setTimeout(() => {
        map.setZoom(getInitialZoomLevel());
        map.setCenter(INITIAL_CENTER);
      }, 250);
    }
  }
}
