import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgSelectComponent, NgSelectModule } from '@ng-select/ng-select';
import { EllipsisPipe } from '../../pipes/ellipsis.pipe';
import { FilterService } from '../../services/filter.service';
import { MapService } from '../../services/map.service';
import { MarkerService } from '../../services/marker.service';

@Component({
  selector: 'app-select',
  standalone: true,
  imports: [NgSelectModule, FormsModule, EllipsisPipe],
  templateUrl: './select.component.html',
  styleUrl: './select.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SelectComponent implements OnInit {
  private readonly markerService = inject(MarkerService);
  private readonly filterService = inject(FilterService);
  private readonly mapService = inject(MapService);

  readonly openVakufNames = viewChild<NgSelectComponent>('openVakufNames');
  readonly openCities = viewChild<NgSelectComponent>('openCities');
  readonly openVakufTypes = viewChild<NgSelectComponent>('openVakufTypes');

  protected readonly filteredMarkersNames = signal<string[]>([]);
  protected readonly vakufObjectTypes = signal<string[]>([]);
  protected readonly vakufCities = signal<string[]>([]);

  private filteredMarkers: google.maps.marker.AdvancedMarkerElement[] = [];

  get selectedVakufType(): string | null {
    return this.filterService.selectedVakufType || null;
  }
  set selectedVakufType(value: string | null) {
    this.filterService.selectedVakufType = value ?? '';
  }

  get selectedCity(): string | null {
    return this.filterService.selectedCity || null;
  }
  set selectedCity(value: string | null) {
    this.filterService.selectedCity = value ?? '';
  }

  get selectedVakufName(): string | null {
    return this.filterService.selectedVakufName ?? null;
  }
  set selectedVakufName(value: string | null) {
    this.filterService.selectedVakufName = value;
  }

  protected get hasActiveFilters(): boolean {
    return Boolean(
      this.selectedVakufType || this.selectedCity || this.selectedVakufName,
    );
  }

  ngOnInit(): void {
    try {
      this.vakufCities.set(this.markerService.getVakufCities() ?? []);
      this.vakufObjectTypes.set(this.markerService.getVakufObjectTypes() ?? []);
    } catch (error) {
      console.error('Error fetching filter options:', error);
    }
  }

  protected filterMarkers(): void {
    try {
      this.filteredMarkers = this.filterService.filterMarkers(
        this.markerService.markers,
      );
    } catch (error) {
      console.warn('Error filtering markers:', error);
    }
  }

  protected filterMarkersNames(): void {
    this.filterMarkers();

    if (!this.hasActiveFilters) {
      this.filterService.resetMapToInitialState();
    }

    const names = this.filteredMarkers
      .map((marker) => this.markerService.markerDataMap.get(marker)?.vakufName ?? null)
      .filter((name): name is string => name !== null);

    this.filteredMarkersNames.set(names);
    this.updateMapMarkers();
  }

  protected updateMapMarkers(): void {
    try {
      const filteredSet = new Set(this.filteredMarkers);
      this.markerService.markers.forEach((marker) => {
        if (!filteredSet.has(marker)) {
          marker.map = null;
        }
      });

      this.filteredMarkers.forEach((marker) => {
        marker.map = this.mapService.map;
      });
    } catch (error) {
      console.warn('Error updating markers on map:', error);
    }
  }

  protected handleVakufTypeChange(value: string | null): void {
    this.closeAllDropdowns();
    if (value) {
      this.openCities()?.open();
    }
  }

  protected handleCityChange(value: string | null): void {
    this.closeAllDropdowns();
    if (value) {
      this.openVakufNames()?.open();
    }
  }

  protected handleMarkersNamesChange(): void {
    this.closeAllDropdowns();
  }

  protected resetAllFilters(): void {
    this.selectedVakufType = null;
    this.selectedCity = null;
    this.selectedVakufName = null;
    this.filteredMarkersNames.set([]);
    this.closeAllDropdowns();
    this.filterService.resetMapToInitialState();
  }

  private closeAllDropdowns(): void {
    const types = this.openVakufTypes();
    const cities = this.openCities();
    const names = this.openVakufNames();

    if (types?.isOpen) types.close();
    if (cities?.isOpen) cities.close();
    if (names?.isOpen) names.close();
  }
}
