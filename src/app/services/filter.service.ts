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

  get filteredMarkers(): google.maps.marker.AdvancedMarkerElement[] {
    return this._filteredMarkers;
  }
  set filteredMarkers(markers: google.maps.marker.AdvancedMarkerElement[]) {
    this._filteredMarkers = markers;
  }

  get searchQuery(): string {
    return this._searchQuery;
  }
  set searchQuery(value: string) {
    this._searchQuery = value;
  }

  get selectedCity(): string | null {
    return this._selectedCity;
  }
  set selectedCity(value: string | null) {
    this._selectedCity = value;
  }

  get selectedVakufType(): string | null {
    return this._selectedVakufType;
  }
  set selectedVakufType(value: string | null) {
    this._selectedVakufType = value;
  }

  get selectedVakufName(): string | null {
    return this._selectedVakufName;
  }
  set selectedVakufName(value: string | null) {
    this._selectedVakufName = value;
  }

  /**
   * Filters markers against active search query and dropdown selections,
   * updates map visibility, and smoothly frames matching markers.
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

  private matchesCity(data: Marker): boolean {
    return !this.selectedCity || data.city === this.selectedCity;
  }

  private matchesVakufType(data: Marker): boolean {
    return !this.selectedVakufType || data.vakufType === this.selectedVakufType;
  }

  private matchesVakufName(data: Marker, selectedNameTerm: string): boolean {
    if (!selectedNameTerm) {
      return true;
    }
    return this.normalizeSearchTerm(data.vakufName) === selectedNameTerm;
  }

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

  private normalizeSearchTerm(term: string | null | undefined): string {
    return term ? normalizeString(term.toLowerCase().trim()) : '';
  }

  private clearPendingZoomTimers(): void {
    clearTimeout(this.boundsTimeoutId);
    clearTimeout(this.resetTimeoutId);
    if (this.singleZoomIdleListener) {
      google.maps.event.removeListener(this.singleZoomIdleListener);
      this.singleZoomIdleListener = undefined;
    }
  }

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

  hasActiveFilters(): boolean {
    return Boolean(
      this.searchQuery.trim() ||
      this.selectedVakufType ||
      this.selectedCity ||
      this.selectedVakufName,
    );
  }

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
