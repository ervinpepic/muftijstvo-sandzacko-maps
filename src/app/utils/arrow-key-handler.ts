import { CdkVirtualScrollViewport } from '@angular/cdk/scrolling';

const LIST_ITEM_HEIGHT = 42;

/**
 * Handles keyboard navigation (ArrowUp, ArrowDown, Home, End, Enter) within a virtual-scrolled suggestions list.
 * Returns the updated active index while keeping the highlighted item visible in the viewport.
 */
export function handleSearchNavigationKeys(
  keyboardEventKey: string,
  currentIndex: number,
  suggestionsList: string[],
  onEnter: (selectedIndex: number) => void,
  viewport: CdkVirtualScrollViewport,
): number {
  const totalItems = suggestionsList.length;
  if (totalItems === 0) {
    return -1;
  }

  let newIndex = currentIndex;

  switch (keyboardEventKey) {
    case 'ArrowDown':
      newIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % totalItems;
      scrollSuggestionIntoView(viewport, newIndex, 'down');
      return newIndex;

    case 'ArrowUp':
      newIndex = currentIndex <= 0 ? totalItems - 1 : currentIndex - 1;
      scrollSuggestionIntoView(viewport, newIndex, 'up');
      return newIndex;

    case 'Home':
      scrollSuggestionIntoView(viewport, 0, 'up');
      return 0;

    case 'End':
      scrollSuggestionIntoView(viewport, totalItems - 1, 'down');
      return totalItems - 1;

    case 'Enter':
      if (currentIndex >= 0 && currentIndex < totalItems) {
        onEnter(currentIndex);
      }
      return -1;

    default:
      return currentIndex;
  }
}

function scrollSuggestionIntoView(
  viewport: CdkVirtualScrollViewport,
  index: number,
  direction: 'up' | 'down',
): void {
  if (!viewport || index < 0) {
    return;
  }

  const lastIndex = viewport.getDataLength() - 1;
  const viewportSize = viewport.getViewportSize();
  const totalHeight = viewport.getDataLength() * LIST_ITEM_HEIGHT;
  const currentOffset = viewport.measureScrollOffset();

  // Snap cleanly to top or bottom when wrapping around
  if (direction === 'down' && index === 0) {
    viewport.scrollToOffset(0, 'smooth');
    return;
  }
  if (direction === 'up' && index === lastIndex) {
    viewport.scrollToOffset(Math.max(0, totalHeight - viewportSize), 'smooth');
    return;
  }

  const itemTop = index * LIST_ITEM_HEIGHT;
  const itemBottom = itemTop + LIST_ITEM_HEIGHT;

  if (itemBottom > currentOffset + viewportSize) {
    viewport.scrollToOffset(itemBottom - viewportSize, 'smooth');
  } else if (itemTop < currentOffset) {
    viewport.scrollToOffset(itemTop, 'smooth');
  }
}
