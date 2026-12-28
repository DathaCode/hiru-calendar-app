import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useIonRouter } from '@ionic/react';

const MIN_DISTANCE = 70; // px
const MAX_TIME = 700; // ms
/** Horizontal movement must clearly beat vertical, so scrolling never switches tabs. */
const DIRECTION_RATIO = 1.8;

/** Elements that use sideways swipes themselves (month grid, chip rows, sliders, sheets, inputs). */
const OWN_GESTURES = '[data-no-tab-swipe], .chip-row, ion-modal, ion-range, input, textarea, [contenteditable]';

function scrollsSideways(el: Element | null): boolean {
  for (let node = el; node && node !== document.body; node = node.parentElement) {
    if (node.scrollWidth > node.clientWidth + 4) {
      const overflow = getComputedStyle(node).overflowX;
      if (overflow === 'auto' || overflow === 'scroll') return true;
    }
  }
  return false;
}

/** Swipe left or right anywhere on a tab's main screen to move to the next or previous tab. */
export default function TabSwipe({ tabs }: { tabs: string[] }) {
  const router = useIonRouter();
  const { pathname } = useLocation();
  const state = useRef({ tabs, pathname, router });
  useEffect(() => {
    state.current = { tabs, pathname, router };
  }, [tabs, pathname, router]);

  useEffect(() => {
    let start: { x: number; y: number; t: number } | null = null;

    const onStart = (e: TouchEvent) => {
      const target = e.target as Element | null;
      if (e.touches.length !== 1 || target?.closest(OWN_GESTURES) || scrollsSideways(target)) {
        start = null;
        return;
      }
      // Leave the screen edges to Android's back gesture.
      const x = e.touches[0].clientX;
      if (x < 24 || x > window.innerWidth - 24) {
        start = null;
        return;
      }
      start = { x, y: e.touches[0].clientY, t: Date.now() };
    };

    const onEnd = (e: TouchEvent) => {
      if (!start) return;
      const touch = e.changedTouches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      const quick = Date.now() - start.t < MAX_TIME;
      start = null;
      if (!quick || Math.abs(dx) < MIN_DISTANCE || Math.abs(dx) < Math.abs(dy) * DIRECTION_RATIO) return;

      const { tabs, pathname, router } = state.current;
      const index = tabs.indexOf(pathname);
      if (index < 0) return; // only on a tab's main screen, not on detail pages
      const next = tabs[index + (dx < 0 ? 1 : -1)];
      if (next) router.push(next, 'none', 'replace');
    };

    document.addEventListener('touchstart', onStart, { passive: true });
    document.addEventListener('touchend', onEnd, { passive: true });
    return () => {
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchend', onEnd);
    };
  }, []);

  return null;
}
