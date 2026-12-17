import { useEffect } from 'react';

function shortestTurn(degrees) {
  return (((degrees % 360) + 540) % 360) - 180;
}

export function useDataSwitcher() {
  useEffect(() => {
    const cleanups = [];

    for (const switcher of document.querySelectorAll('[data-switcher]')) {
      const controls = switcher.querySelector('.co-choices');
      if (!controls) continue;
      const panels = [...switcher.querySelectorAll('[data-panel]')];
      const dial = switcher.querySelector('.co-dial i');
      const choiceLabel = switcher.querySelector('[data-choice-label]');
      const exerciseStatus = switcher.querySelector('[data-exercise-status]');
      let fittedWidth;

      const fitChoiceLabel = () => {
        if (!choiceLabel) return;
        const fit = choiceLabel.textContent === 'Communication';
        choiceLabel.toggleAttribute('data-fit-pillar', fit);
        choiceLabel.style.removeProperty('--fit-pillar-size');
        fittedWidth = choiceLabel.clientWidth;
        if (!fit || !fittedWidth) return;

        const text = document.createRange();
        text.selectNodeContents(choiceLabel);
        const textWidth = text.getBoundingClientRect().width;
        if (textWidth > fittedWidth) {
          const fontSize = Number.parseFloat(getComputedStyle(choiceLabel).fontSize);
          choiceLabel.style.setProperty('--fit-pillar-size', `${(fontSize * (fittedWidth - 1)) / textWidth}px`);
        }
      };

      const select = (input) => {
        if (!input) return;
        if (dial) {
          const target = Number(input.value) * 60;
          let angle = target;
          if (switcher.hasAttribute('data-ready')) {
            const current = Number.parseFloat(getComputedStyle(dial).rotate);
            if (Number.isFinite(current)) angle = current + shortestTurn(target - current);
          }
          dial.style.setProperty('--dial-angle', `${Math.round(angle)}deg`);
        }
        switcher.dataset.selected = input.value;
        if (choiceLabel) {
          choiceLabel.textContent = input.nextElementSibling.textContent;
          fitChoiceLabel();
        }
        panels.forEach((panel) => {
          panel.hidden = panel.dataset.panel !== input.value;
        });
      };

      const checked = controls.querySelector('input:checked');
      select(checked);
      switcher.dataset.ready = '';
      controls.hidden = false;

      let headingObserver = null;
      if (choiceLabel && 'ResizeObserver' in window) {
        headingObserver = new ResizeObserver(() => {
          if (choiceLabel.clientWidth !== fittedWidth) fitChoiceLabel();
        });
        headingObserver.observe(choiceLabel);
      }

      const onResize = () => {
        if (choiceLabel?.hasAttribute('data-fit-pillar')) fitChoiceLabel();
      };
      if (choiceLabel) window.addEventListener('resize', onResize);

      const onChange = (event) => {
        switcher.setAttribute('data-motion-engaged', '');
        select(event.target);
        if (exerciseStatus) {
          const active = panels.find((panel) => !panel.hidden);
          if (active) exerciseStatus.textContent = active.querySelector('h3')?.textContent || '';
        }
      };
      controls.addEventListener('change', onChange);

      cleanups.push(() => {
        headingObserver?.disconnect();
        if (choiceLabel) window.removeEventListener('resize', onResize);
        controls.removeEventListener('change', onChange);
      });
    }

    return () => cleanups.forEach((fn) => fn());
  }, []);
}
