import { ElementRef, Injectable, inject, signal } from '@angular/core';
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import { BehaviorSubject, Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { PolygonsBoundaries } from '../polygons/map-polygons';
import { getInitialZoomLevel } from '../utils/dynamic-zoom';
import { MarkerService } from './marker.service';

const INITIAL_CENTER: google.maps.LatLngLiteral = {
  lat: 42.99603931107363,
  lng: 19.863259815559704,
};

@Injectable({
  providedIn: 'root',
})
export class MapService {
  private readonly markerService = inject(MarkerService);

  private _map: google.maps.Map | undefined;
  private readonly _map$ = new BehaviorSubject<google.maps.Map | undefined>(
    undefined,
  );

  /** Reactive signal mirror of the active Google Map instance */
  readonly mapSignal = signal<google.maps.Map | undefined>(undefined);

  private polygons?: PolygonsBoundaries;
  private apiLoadPromise?: Promise<void>;

  get map(): google.maps.Map | undefined {
    return this._map;
  }

  set map(value: google.maps.Map | undefined) {
    this._map = value;
    this.mapSignal.set(value);
    this._map$.next(value);
  }

  get map$(): Observable<google.maps.Map | undefined> {
    return this._map$.asObservable();
  }

  /**
   * Loads the Google Maps & Advanced Marker libraries once.
   */
  private loadGoogleMapsAPI(): Promise<void> {
    if (!this.apiLoadPromise) {
      setOptions({
        key: environment.googleApi.GOOGLEAPIKEY,
        v: 'weekly',
        language: 'bs',
      });

      this.apiLoadPromise = Promise.all([
        importLibrary('maps'),
        importLibrary('marker'),
      ]).then(() => undefined);
    }

    return this.apiLoadPromise;
  }

  /**
   * Initializes the Google Map instance, markers, and municipality boundaries.
   */
  async initializeMap(mapContainer: ElementRef<HTMLElement>): Promise<void> {
    try {
      await this.loadGoogleMapsAPI();
      await this.createMap(mapContainer);
    } catch (error) {
      this.apiLoadPromise = undefined;
      console.error('Error while loading Google Maps API:', error);
    }
  }

  private async createMap(
    mapContainer: ElementRef<HTMLElement>,
  ): Promise<void> {
    const mapOptions: google.maps.MapOptions = {
      center: INITIAL_CENTER,
      zoom: getInitialZoomLevel(),
      mapId: environment.googleApi.GOOGLEMAPS_ID,
      gestureHandling: 'greedy',
      mapTypeControl: true,
      mapTypeControlOptions: {
        position: google.maps.ControlPosition.TOP_LEFT,
      },
      streetViewControl: false,
      fullscreenControl: false,
      zoomControl: true,
      zoomControlOptions: {
        position: google.maps.ControlPosition.RIGHT_BOTTOM,
      },
    };

    const mapInstance = new google.maps.Map(
      mapContainer.nativeElement,
      mapOptions,
    );
    this.map = mapInstance;
    this.markerService.map = mapInstance;

   await Promise.all([
      this.initializePolygons(),
      this.initializeMarkers(),
    ]);
  }

  private async initializeMarkers(): Promise<void> {
    if (this.map) {
      await this.markerService.createMarkers(this.map);
    }
  }

  private async initializePolygons(): Promise<void> {
    if (this.map) {
      this.polygons?.clearPolygons();
      this.polygons = new PolygonsBoundaries(this.map);
      await this.polygons.drawPolygons();
    }
  }

  getPolygons(): PolygonsBoundaries | undefined {
    return this.polygons;
  }

  addMarker(marker: google.maps.marker.AdvancedMarkerElement): void {
    marker.map = this.map ?? null;
  }

  removeMarker(marker: google.maps.marker.AdvancedMarkerElement): void {
    marker.map = null;
  }

  destroyMap(): void {
    this.polygons?.clearPolygons();
    this.polygons = undefined;
    this.markerService.clearMarkers();
    this.markerService.map = undefined;

    if (this._map) {
      google.maps.event.clearInstanceListeners(this._map);
    }
    this.map = undefined;
  }
}
