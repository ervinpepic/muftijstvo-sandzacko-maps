import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  signal,
} from '@angular/core';
import { FilterService } from '../../services/filter.service';
import { SearchComponent } from '../search/search.component';
import { SelectComponent } from '../select/select.component';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [SelectComponent, SearchComponent],
  templateUrl: './navbar.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NavbarComponent {
  private readonly filterService = inject(FilterService);

  readonly isMenuOpen = signal(false);

  private readonly mobileMenuEffects = effect((onCleanup) => {
    if (!this.isMenuOpen()) {
      return;
    }

    const handleKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        this.closeMenu();
      }
    };

    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        this.closeMenu();
      }
    };

    document.addEventListener('keydown', handleKeydown);
    window.addEventListener('resize', handleResize);

    onCleanup(() => {
      document.removeEventListener('keydown', handleKeydown);
      window.removeEventListener('resize', handleResize);
    });
  });

  toggleMenu(): void {
    this.isMenuOpen.update((open) => !open);
  }

  closeMenu(): void {
    this.isMenuOpen.set(false);
  }

  resetAppView(event: Event): void {
    event.preventDefault();
    this.closeMenu();
    this.filterService.searchQuery = '';
    this.filterService.selectedCity = null;
    this.filterService.selectedVakufType = null;
    this.filterService.selectedVakufName = null;
    this.filterService.resetMapToInitialState();
  }
}
