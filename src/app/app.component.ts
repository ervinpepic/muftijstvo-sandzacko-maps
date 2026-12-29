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

    const handleClick = (event: MouseEvent) => {
      const wrapperEl = this.infoWrapper()?.nativeElement;
      if (wrapperEl && !wrapperEl.contains(event.target as Node)) {
        this.isInfoOpen.set(false);
      }
    };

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

  async ngOnInit(): Promise<void> {
    await this.mapService.initializeMap(this.mapContainer());
  }

  ngOnDestroy(): void {
    this.mapService.destroyMap();
  }

  protected toggleInfoPopover(): void {
    this.isInfoOpen.update((open) => !open);
  }

  protected resetMapView(): void {
    this.filterService.searchQuery = '';
    this.filterService.selectedCity = null;
    this.filterService.selectedVakufType = null;
    this.filterService.selectedVakufName = null;
    this.filterService.resetMapToInitialState();
  }
}
