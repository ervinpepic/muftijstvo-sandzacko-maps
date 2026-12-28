import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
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
  styleUrl: './app.component.css',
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

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    if (!this.isInfoOpen()) {
      return;
    }
    const wrapperEl = this.infoWrapper()?.nativeElement;
    if (wrapperEl && !wrapperEl.contains(event.target as Node)) {
      this.isInfoOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.isInfoOpen()) {
      this.isInfoOpen.set(false);
    }
  }
}
