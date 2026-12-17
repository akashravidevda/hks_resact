import { useEffect } from 'react';

export function useDownArrowMotion() {
  useEffect(() => {
    const root = document.querySelector('main');
    if (!root) return undefined;
    const added = [];
    root.querySelectorAll('a > span[aria-hidden="true"]').forEach((icon) => {
      if (icon.textContent.trim() === '↓' && icon.parentElement) {
        icon.parentElement.classList.add('motion-down-link');
        added.push(icon.parentElement);
      }
    });
    return () => {
      added.forEach((el) => el.classList.remove('motion-down-link'));
    };
  }, []);
}
