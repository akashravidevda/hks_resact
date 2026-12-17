import { useCallback, useEffect } from 'react';

export function useYoutubeCarousel(storiesRef, controlsRef, prevRef, nextRef) {
  const updateStoryControls = useCallback(() => {
    const stories = storiesRef.current;
    const controls = controlsRef.current;
    const prev = prevRef.current;
    const next = nextRef.current;
    if (!stories || !controls || !prev || !next) return;
    const end = stories.scrollWidth - stories.clientWidth;
    controls.hidden = end < 2;
    prev.setAttribute('aria-disabled', String(stories.scrollLeft < 2));
    next.setAttribute('aria-disabled', String(stories.scrollLeft >= end - 2));
  }, [storiesRef, controlsRef, prevRef, nextRef]);

  useEffect(() => {
    const stories = storiesRef.current;
    if (!stories) return undefined;
    updateStoryControls();
    stories.addEventListener('scroll', updateStoryControls, { passive: true });
    window.addEventListener('resize', updateStoryControls);
    return () => {
      stories.removeEventListener('scroll', updateStoryControls);
      window.removeEventListener('resize', updateStoryControls);
    };
  }, [storiesRef, updateStoryControls]);

  const scrollStories = useCallback((direction, button) => {
    const stories = storiesRef.current;
    if (!stories || !button || button.getAttribute('aria-disabled') === 'true') return;
    const [first, second] = stories.children;
    if (!first || !second) return;
    const step = second.offsetLeft - first.offsetLeft;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    stories.scrollBy({ left: step * direction, behavior: reduce ? 'instant' : 'smooth' });
  }, [storiesRef]);

  return { scrollStories };
}
