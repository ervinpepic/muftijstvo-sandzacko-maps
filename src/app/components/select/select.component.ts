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

  readonly openVakufNames = viewChild<NgSelectComponent>('openVakufNames');
  readonly openCities = viewChild<NgSelectComponent>('openCities');
  readonly openVakufTypes = viewChild<NgSelectComponent>('openVakufTypes');

  protected readonly filteredMarkersNames = signal<string[]>([]);
  protected readonly vakufObjectTypes = signal<string[]>([]);
  protected readonly vakufCities = signal<string[]>([]);

  get selectedVakufType(): string | null {
    return this.filterService.selectedVakufType;
  }
  set selectedVakufType(value: string | null) {
    this.filterService.selectedVakufType = value ?? null;
  }

  get selectedCity(): string | null {
    return this.filterService.selectedCity;
  }
  set selectedCity(value: string | null) {
    this.filterService.selectedCity = value ?? null;
  }

  get selectedVakufName(): string | null {
    return this.filterService.selectedVakufName;
  }
  set selectedVakufName(value: string | null) {
    this.filterService.selectedVakufName = value ?? null;
  }

  protected get hasActiveFilters(): boolean {
    return Boolean(
      this.selectedVakufType || this.selectedCity || this.selectedVakufName,
    );
  }

  private get isDesktop(): boolean {
    return typeof window !== 'undefined' && window.innerWidth >= 1024;
  }

  ngOnInit(): void {
    try {
      this.vakufCities.set(this.markerService.getVakufCities() ?? []);
      this.vakufObjectTypes.set(this.markerService.getVakufObjectTypes() ?? []);
    } catch (error) {
      console.error('Error fetching filter options:', error);
    }
  }

  protected filterMarkersNames(): void {
    try {
      this.filterService.filterMarkers(this.markerService.markers);
    } catch (error) {
      console.warn('Error filtering markers:', error);
    }

    if (!this.filterService.hasActiveFilters()) {
      this.filterService.resetMapToInitialState();
    }

    this.refreshAvailableVakufNames();
  }

  /**
   * Ensures the "Naziv vakufa" dropdown is populated even if clicked directly
   * before choosing a type or city.
   */
  protected ensureVakufNamesPopulated(): void {
    if (this.filteredMarkersNames().length === 0) {
      this.refreshAvailableVakufNames();
    }
  }

  private refreshAvailableVakufNames(): void {
    const availableNames = new Set<string>();

    for (const marker of this.markerService.markers) {
      const data = this.markerService.markerDataMap.get(marker);
      if (!data?.vakufName) continue;

      const cityMatches = !this.selectedCity || data.city === this.selectedCity;
      const typeMatches =
        !this.selectedVakufType || data.vakufType === this.selectedVakufType;

      if (cityMatches && typeMatches) {
        availableNames.add(data.vakufName);
      }
    }

    this.filteredMarkersNames.set(
      Array.from(availableNames).sort((a, b) => a.localeCompare(b, 'bs')),
    );
  }

  protected handleVakufTypeChange(value: string | null): void {
    this.closeAllDropdowns();
    if (value && this.isDesktop) {
      this.openCities()?.open();
    }
  }

  protected handleCityChange(value: string | null): void {
    this.closeAllDropdowns();
    if (value && this.isDesktop) {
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
