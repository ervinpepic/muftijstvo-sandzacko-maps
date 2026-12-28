import {
  CdkVirtualScrollViewport,
  ScrollingModule,
} from '@angular/cdk/scrolling';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  OnInit,
  computed,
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
import {
  isNumericInput,
  validateInputField,
} from '../../utils/input-validators';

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

  get searchQuery(): string {
    return this.filterService.searchQuery;
  }

  set searchQuery(value: string) {
    this.filterService.searchQuery = value;
  }

  protected get hasActiveQuery(): boolean {
    return this.searchQuery.trim().length > 0;
  }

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
          this.filterService.resetMapToInitialState();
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

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    if (!this.hostEl.nativeElement.contains(event.target as Node)) {
      this.isSuggestionsVisible.set(false);
    }
  }

  protected onInputFocus(): void {
    if (this.searchSuggestionsList().length > 0 && this.hasActiveQuery) {
      this.isSuggestionsVisible.set(true);
    }
  }

  protected clearSearch(): void {
    this.searchQuery = '';
    this.selectedNumberOfMarkers.set(undefined);
    this.resetSuggestions();
    this.filterService.resetMapToInitialState();
  }

  private filterMarkers(): void {
    try {
      const filteredMarkers = this.filterService.filterMarkers(
        this.markerService.markers,
      );
      filteredMarkers.forEach((marker) => {
        marker.map = this.markerService.map;
      });
      this.selectedNumberOfMarkers.set(filteredMarkers.length);
    } catch (error) {
      console.error('Error filtering markers:', error);
    }
  }

  private generateSuggestions(inputValue: string): void {
    const filteredMarkerData = this.filterService.filteredMarkers
      .map((marker) => this.markerService.markerDataMap.get(marker))
      .filter((markerData): markerData is Marker => Boolean(markerData?.vakufName));

    const suggestions =
      generateSearchSuggestions(filteredMarkerData, inputValue) || [];

    this.searchSuggestionsList.set(suggestions);
    this.selectedSuggestionIndex.set(-1);
    this.hasInvalidEmptyResult.set(suggestions.length === 0);
    this.isSuggestionsVisible.set(true);
  }

  protected selectSearchSuggestion(suggestion: string): void {
    this.updateSearchQuery(suggestion);
    this.resetSuggestions();
    this.filterMarkers();
  }

  private updateSearchQuery(inputValue: string): void {
    if (!inputValue.trim()) {
      return;
    }
    const [numberPart] = inputValue.split(' ');
    this.filterService.searchQuery = isNumericInput(numberPart)
      ? numberPart
      : inputValue;
  }

  private resetSuggestions(): void {
    this.searchSuggestionsList.set([]);
    this.selectedSuggestionIndex.set(-1);
    this.hasInvalidEmptyResult.set(false);
    this.isSuggestionsVisible.set(false);
  }

  protected handleSearchNavigationKeys(
    event: KeyboardEvent,
    index?: number,
  ): void {
    if (event.key === 'Escape') {
      this.isSuggestionsVisible.set(false);
      return;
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
