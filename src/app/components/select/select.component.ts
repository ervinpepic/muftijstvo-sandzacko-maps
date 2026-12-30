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

  /** Gets the selected waqf type filter. */
  get selectedVakufType(): string | null {
    return this.filterService.selectedVakufType;
  }
  /** Sets the selected waqf type filter. */
  set selectedVakufType(value: string | null) {
    this.filterService.selectedVakufType = value ?? null;
  }

  /** Gets the selected city filter. */
  get selectedCity(): string | null {
    return this.filterService.selectedCity;
  }
  /** Sets the selected city filter. */
  set selectedCity(value: string | null) {
    this.filterService.selectedCity = value ?? null;
  }

  /** Gets the selected waqf name filter. */
  get selectedVakufName(): string | null {
    return this.filterService.selectedVakufName;
  }
  /** Sets the selected waqf name filter. */
  set selectedVakufName(value: string | null) {
    this.filterService.selectedVakufName = value ?? null;
  }

  /** Determines whether any dropdown filter is active. */
  protected get hasActiveFilters(): boolean {
    return Boolean(
      this.selectedVakufType || this.selectedCity || this.selectedVakufName,
    );
  }

  /** Determines whether the current viewport uses desktop dropdown behavior. */
  private get isDesktop(): boolean {
    return typeof window !== 'undefined' && window.innerWidth >= 1024;
  }

  /**
   * Loads the available city and waqf type options.
   */
  ngOnInit(): void {
    try {
      this.vakufCities.set(this.markerService.getVakufCities() ?? []);
      this.vakufObjectTypes.set(this.markerService.getVakufObjectTypes() ?? []);
    } catch (error) {
      console.error('Error fetching filter options:', error);
    }
  }

  /**
   * Applies active filters and refreshes the available waqf name options.
   */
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
   *
   * @remarks Refreshes names only when the current options list is empty.
   */
  protected ensureVakufNamesPopulated(): void {
    if (this.filteredMarkersNames().length === 0) {
      this.refreshAvailableVakufNames();
    }
  }

  /**
   * Refreshes waqf names based on the active city and type selections.
   */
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

  /**
   * Handles a waqf type selection and opens the city dropdown on desktop.
   *
   * @param value The selected waqf type, or `null` when cleared.
   */
  protected handleVakufTypeChange(value: string | null): void {
    this.closeAllDropdowns();
    if (value && this.isDesktop) {
      this.openCities()?.open();
    }
  }

  /**
   * Handles a city selection and opens the waqf name dropdown on desktop.
   *
   * @param value The selected city, or `null` when cleared.
   */
  protected handleCityChange(value: string | null): void {
    this.closeAllDropdowns();
    if (value && this.isDesktop) {
      this.openVakufNames()?.open();
    }
  }

  /**
   * Closes all dropdowns after a waqf name selection changes.
   */
  protected handleMarkersNamesChange(): void {
    this.closeAllDropdowns();
  }

  /**
   * Clears every dropdown filter and restores the initial map view.
   */
  protected resetAllFilters(): void {
    this.selectedVakufType = null;
    this.selectedCity = null;
    this.selectedVakufName = null;
    this.filteredMarkersNames.set([]);
    this.closeAllDropdowns();
    this.filterService.resetMapToInitialState();
  }

  /**
   * Closes every open filter dropdown.
   */
  private closeAllDropdowns(): void {
    const types = this.openVakufTypes();
    const cities = this.openCities();
    const names = this.openVakufNames();

    if (types?.isOpen) types.close();
    if (cities?.isOpen) cities.close();
    if (names?.isOpen) names.close();
  }
}
