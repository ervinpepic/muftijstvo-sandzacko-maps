import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NavbarComponent } from './components/navbar/navbar.component';
import { FilterService } from './services/filter.service';
import { MapService } from './services/map.service';
import { MarkerService } from './services/marker.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [NavbarComponent],
  templateUrl: './app.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent implements OnInit, OnDestroy {
  private readonly mapService = inject(MapService);
  protected readonly markerService = inject(MarkerService);
  private readonly filterService = inject(FilterService);

  readonly mapContainer =
    viewChild.required<ElementRef<HTMLElement>>('mapContainer');
  readonly infoWrapper = viewChild<ElementRef<HTMLElement>>('infoWrapper');

  protected readonly isInfoOpen = signal(false);

  private readonly closeOnOutsideClickEffect = effect((onCleanup) => {
    if (!this.isInfoOpen()) {
      return;
    }

    /**
     * Closes the information popover when a click occurs outside it.
     *
     * @param event The mouse event that triggered the outside-click check.
     */
    const handleClick = (event: MouseEvent) => {
      const wrapperEl = this.infoWrapper()?.nativeElement;
      if (wrapperEl && !wrapperEl.contains(event.target as Node)) {
        this.isInfoOpen.set(false);
      }
    };

    /**
     * Closes the information popover when the Escape key is pressed.
     *
     * @param event The keyboard event that triggered the close check.
     */
    const handleKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        this.isInfoOpen.set(false);
      }
    };

    document.addEventListener('click', handleClick);
    document.addEventListener('keydown', handleKeydown);

    onCleanup(() => {
      document.removeEventListener('click', handleClick);
      document.removeEventListener('keydown', handleKeydown);
    });
  });

  /**
   * Initializes the interactive map after the component view is available.
   *
   * @returns A promise that resolves when map initialization completes.
   */
  async ngOnInit(): Promise<void> {
    await this.mapService.initializeMap(this.mapContainer());
  }

  /**
   * Releases the map resources when the root component is destroyed.
   */
  ngOnDestroy(): void {
    this.mapService.destroyMap();
  }

  /**
   * Toggles the visibility of the information popover.
   */
  protected toggleInfoPopover(): void {
    this.isInfoOpen.update((open) => !open);
  }

  /**
   * Clears all active filters and restores the map to its initial view.
   */
  protected resetMapView(): void {
    this.filterService.searchQuery = '';
    this.filterService.selectedCity = null;
    this.filterService.selectedVakufType = null;
    this.filterService.selectedVakufName = null;
    this.filterService.resetMapToInitialState();
  }
}
