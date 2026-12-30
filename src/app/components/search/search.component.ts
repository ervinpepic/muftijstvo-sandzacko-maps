import {
  CdkVirtualScrollViewport,
  ScrollingModule,
} from '@angular/cdk/scrolling';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { Marker } from '../../interface/Marker';
import { HighlightSearchTermPipe } from '../../pipes/highlight-search-term.pipe';
import { FilterService } from '../../services/filter.service';
import { MarkerService } from '../../services/marker.service';
import { handleSearchNavigationKeys } from '../../utils/arrow-key-handler';
import { generateSearchSuggestions } from '../../utils/generate-search-suggestions';
import { validateInputField } from '../../utils/input-validators';

@Component({
  selector: 'app-search',
  standalone: true,
  imports: [HighlightSearchTermPipe, FormsModule, ScrollingModule],
  templateUrl: './search.component.html',
  styleUrl: './search.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchComponent implements OnInit {
  private readonly markerService = inject(MarkerService);
  private readonly filterService = inject(FilterService);
  private readonly hostEl = inject(ElementRef<HTMLElement>);
  private readonly destroyRef = inject(DestroyRef);

  readonly viewport = viewChild(CdkVirtualScrollViewport);

  protected readonly searchSuggestionsList = signal<string[]>([]);
  protected readonly selectedSuggestionIndex = signal<number>(-1);
  protected readonly isSuggestionsVisible = signal<boolean>(false);
  protected readonly selectedNumberOfMarkers = signal<number | undefined>(
    undefined,
  );
  protected readonly hasInvalidEmptyResult = signal<boolean>(false);

  protected readonly dropdownHeightPx = computed(() => {
    const count = this.searchSuggestionsList().length;
    return Math.min(Math.max(count, 1) * 42, 220);
  });

  protected readonly searchQueryChanges = new Subject<string>();

  private readonly closeOnOutsideClickEffect = effect((onCleanup) => {
    if (!this.isSuggestionsVisible()) {
      return;
    }

    /**
     * Hides the suggestions dropdown when the click target is outside the component.
     *
     * @param event The document click event.
     */
    const handleDocumentClick = (event: MouseEvent) => {
      if (!this.hostEl.nativeElement.contains(event.target as Node)) {
        this.isSuggestionsVisible.set(false);
      }
    };

    document.addEventListener('click', handleDocumentClick);
    onCleanup(() => document.removeEventListener('click', handleDocumentClick));
  });

  /** Gets the shared text search query. */
  get searchQuery(): string {
    return this.filterService.searchQuery;
  }

  /** Updates the shared text search query. */
  set searchQuery(value: string) {
    this.filterService.searchQuery = value;
  }

  /** Determines whether the current search query has non-whitespace text. */
  protected get hasActiveQuery(): boolean {
    return this.searchQuery.trim().length > 0;
  }

  /**
   * Initializes immediate filtering and debounced suggestion subscriptions.
   */
  ngOnInit(): void {
    // Immediate map marker filtering on input change
    this.searchQueryChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((inputValue) => {
        if (inputValue.trim()) {
          this.filterMarkers();
        } else {
          this.selectedNumberOfMarkers.set(undefined);
          this.hasInvalidEmptyResult.set(false);
          if (this.filterService.hasActiveFilters()) {
            this.filterMarkers();
          } else {
            this.filterService.resetMapToInitialState();
          }
        }
      });

    // Debounced autocomplete suggestions generation
    this.searchQueryChanges
      .pipe(
        debounceTime(250),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((inputValue) => {
        if (validateInputField(inputValue)) {
          this.generateSuggestions(inputValue);
        } else if (!inputValue.trim()) {
          this.resetSuggestions();
        }
      });
  }

  /**
   * Shows the existing suggestions dropdown when the search input receives focus.
   */
  protected onInputFocus(): void {
    if (this.searchSuggestionsList().length > 0 && this.hasActiveQuery) {
      this.isSuggestionsVisible.set(true);
    }
  }

  /**
   * Clears the search query and restores or filters the map as appropriate.
   */
  protected clearSearch(): void {
    this.searchQuery = '';
    this.selectedNumberOfMarkers.set(undefined);
    this.resetSuggestions();

    if (this.filterService.hasActiveFilters()) {
      this.filterMarkers();
    } else {
      this.filterService.resetMapToInitialState();
    }
  }

  /**
   * Applies the active filters to map markers and updates the result count.
   */
  private filterMarkers(): void {
    try {
      const filteredMarkers = this.filterService.filterMarkers(
        this.markerService.markers,
      );
      this.selectedNumberOfMarkers.set(filteredMarkers.length);
    } catch (error) {
      console.error('Error filtering markers:', error);
    }
  }

  /**
   * Generates relevance-sorted suggestions from the currently filtered markers.
   *
   * @param inputValue The validated search text.
   */
  private generateSuggestions(inputValue: string): void {
    const filteredMarkerData = this.filterService.filteredMarkers
      .map((marker) => this.markerService.markerDataMap.get(marker))
      .filter((markerData): markerData is Marker =>
        Boolean(markerData?.vakufName),
      );

    const suggestions =
      generateSearchSuggestions(filteredMarkerData, inputValue) || [];

    this.searchSuggestionsList.set(suggestions);
    this.selectedSuggestionIndex.set(-1);
    this.hasInvalidEmptyResult.set(suggestions.length === 0);
    this.isSuggestionsVisible.set(true);
  }

  /**
   * Applies a selected autocomplete suggestion and refreshes the map.
   *
   * @param suggestion The selected suggestion label.
   */
  protected selectSearchSuggestion(suggestion: string): void {
    this.updateSearchQuery(suggestion);
    this.resetSuggestions();
    this.filterMarkers();
  }

  /**
   * Converts a suggestion label into the text search query.
   *
   * @param inputValue The selected suggestion label.
   */
  private updateSearchQuery(inputValue: string): void {
    const trimmed = inputValue.trim();
    if (!trimmed) {
      return;
    }
    const [parcelPart] = trimmed.split(' • ');
    this.filterService.searchQuery =
      trimmed.includes(' • ') && parcelPart ? parcelPart : trimmed;
  }

  /**
   * Clears autocomplete state and hides the suggestions dropdown.
   */
  private resetSuggestions(): void {
    this.searchSuggestionsList.set([]);
    this.selectedSuggestionIndex.set(-1);
    this.hasInvalidEmptyResult.set(false);
    this.isSuggestionsVisible.set(false);
  }

  /**
   * Handles keyboard navigation and selection within the suggestion dropdown.
   *
   * @param event The keyboard event from the search input.
   * @param index An optional explicit suggestion index.
   */
  protected handleSearchNavigationKeys(
    event: KeyboardEvent,
    index?: number,
  ): void {
    if (event.key === 'Escape') {
      this.isSuggestionsVisible.set(false);
      return;
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
    }

    const currentViewport = this.viewport();
    const suggestions = this.searchSuggestionsList();
    if (!currentViewport || suggestions.length === 0) {
      return;
    }

    try {
      const currentIndex = handleSearchNavigationKeys(
        event.key,
        index ?? this.selectedSuggestionIndex(),
        suggestions,
        (selectedIndex) =>
          this.selectSearchSuggestion(suggestions[selectedIndex]),
        currentViewport,
      );
      this.selectedSuggestionIndex.set(currentIndex);
    } catch (error) {
      console.error('Error handling navigation keys:', error);
    }
  }
}
