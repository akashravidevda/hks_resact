import { useEffect } from 'react';

const MOTION_TARGETS =
  '#journey-heading, #mission-pillars, #article-library, #framework-title, .ed-book-entry, .co-offers article, .co-platform-copy h2';

export function useHashSpotlight(onSpotlight) {
  useEffect(() => {
    let spotlightEl = null;

    const spotlightDestination = (hash, focus = false) => {
      spotlightEl?.removeAttribute('data-motion-spotlight');
      if (!hash || hash.length < 2) return;
      const destination = document.getElementById(hash.slice(1));
      if (!destination || !destination.matches(`${MOTION_TARGETS}, #framework, .co-platform-row`)) return;
      const heading = destination.matches(MOTION_TARGETS)
        ? destination
        : destination.querySelector('#framework-title, .co-platform-copy h2');
      if (!heading) return;

      heading.classList.add('motion-destination');
      void heading.offsetWidth;
      heading.setAttribute('data-motion-spotlight', '');
      spotlightEl = heading;

      if (focus) {
        const focusTarget = heading.matches('h2, h3') ? heading : heading.querySelector('h2, h3');
        if (focusTarget) {
          focusTarget.tabIndex = -1;
          focusTarget.focus({ preventScroll: true });
        }
        onSpotlight?.(destination.id);
      }
    };

    const onClick = (event) => {
      const link = event.target.closest('a[href^="#"]');
      if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      requestAnimationFrame(() => {
        if (window.location.hash === link.hash) spotlightDestination(link.hash, true);
      });
    };

    const onHashChange = () => spotlightDestination(window.location.hash, false);

    document.addEventListener('click', onClick);
    window.addEventListener('hashchange', onHashChange);
    spotlightDestination(window.location.hash, false);

    return () => {
      document.removeEventListener('click', onClick);
      window.removeEventListener('hashchange', onHashChange);
      spotlightEl?.removeAttribute('data-motion-spotlight');
    };
  }, [onSpotlight]);
}
