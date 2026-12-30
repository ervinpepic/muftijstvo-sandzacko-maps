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

    /**
     * Closes the mobile menu when the Escape key is pressed.
     *
     * @param event The keyboard event that triggered the close check.
     */
    const handleKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        this.closeMenu();
      }
    };

    /**
     * Closes the mobile menu when the viewport reaches desktop width.
     */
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

  /**
   * Toggles visibility of the mobile navigation menu.
   */
  toggleMenu(): void {
    this.isMenuOpen.update((open) => !open);
  }

  /**
   * Closes the mobile navigation menu.
   */
  closeMenu(): void {
    this.isMenuOpen.set(false);
  }

  /**
   * Prevents the default action, closes the menu, and resets all filters and map state.
   *
   * @param event The event triggered by the reset control.
   */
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
