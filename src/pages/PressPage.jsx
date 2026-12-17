import { useCallback, useEffect, useRef, useState } from 'react';
import SiteLayout from '../components/layout/SiteLayout';
import SeoHead from '../components/layout/SeoHead';
import ExtractedTree from '../components/shared/ExtractedTree';
import { useDownArrowMotion } from '../hooks/useDownArrowMotion';
import { useHashSpotlight } from '../hooks/useHashSpotlight';
import { PRESS_DATA } from '../data/press';

export default function PressPage({ route }) {
  const [copyStatus, setCopyStatus] = useState('');
  const [answered, setAnswered] = useState({});
  const bioRef = useRef(null);
  const statusRef = useRef(null);
  const animRef = useRef(null);
  const featureRefs = useRef({});

  useDownArrowMotion();
  useHashSpotlight();

  const fadeStatus = useCallback(() => {
    const el = statusRef.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !el.animate) return;
    animRef.current?.cancel();
    animRef.current = el.animate([{ opacity: 0.7 }, { opacity: 1 }], {
      duration: 160,
      easing: 'cubic-bezier(.23, 1, .32, 1)',
    });
  }, []);

  const showFeature = useCallback((hash, focus = false) => {
    if (!hash || !hash.startsWith('#feature-')) return;
    const id = hash.slice(1);
    const target = featureRefs.current[id];
    if (!target || !target.closest('.press-features')) return;
    if (focus) setAnswered((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
    target.open = true;
    if (focus) target.querySelector('summary')?.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'start' });
  }, []);

  useEffect(() => {
    const onHashChange = () => showFeature(window.location.hash, false);
    window.addEventListener('hashchange', onHashChange);
    showFeature(window.location.hash, false);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      animRef.current?.cancel();
    };
  }, [showFeature]);

  const handleCopyBio = async () => {
    const bio = bioRef.current;
    if (!bio) return;
    try {
      await navigator.clipboard.writeText(bio.innerText.trim());
      setCopyStatus('Bio copied.');
    } catch {
      const range = document.createRange();
      range.selectNodeContents(bio);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      setCopyStatus('Bio selected. Press Ctrl+C or Command+C to copy.');
    }
    fadeStatus();
  };

  const enhanceNode = (node, props) => {
    if (node.tag === 'div' && props.id === 'press-bio') {
      return { props: { ...props, ref: bioRef } };
    }
    if (node.tag === 'button' && props.id === 'copy-bio') {
      return { props: { ...props, onClick: handleCopyBio } };
    }
    if (node.tag === 'output' && props.id === 'copy-status') {
      return { props: { ...props, ref: statusRef }, children: copyStatus || null };
    }
    if (node.tag === 'details' && props.id?.startsWith('feature-')) {
      const id = props.id;
      return {
        props: {
          ...props,
          ref: (el) => { featureRefs.current[id] = el; },
          'data-motion-answered': answered[id] ? '' : undefined,
        },
        children: node.children?.map((ch, idx) => {
          if (ch.type === 'tag' && ch.tag === 'summary') {
            return (
              <ExtractedTree
                key={idx}
                node={ch}
                keyIndex={idx}
                enhanceNode={(sNode, sProps) =>
                  sNode.tag === 'summary'
                    ? { props: { ...sProps, onClick: () => setAnswered((prev) => (prev[id] ? prev : { ...prev, [id]: true })) } }
                    : null
                }
              />
            );
          }
          return <ExtractedTree key={idx} node={ch} keyIndex={idx} />;
        }),
      };
    }
    if (node.tag === 'a' && props.href?.startsWith('#feature-')) {
      return {
        props: {
          ...props,
          onClick: (e) => {
            if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            if (props.href !== window.location.hash) window.history.pushState(null, '', props.href);
            showFeature(props.href, true);
          },
        },
      };
    }
    return null;
  };

  return (
    <SiteLayout
      bodyClass={route.bodyClass}
      mainClass={route.mainClass}
      mainId={route.mainId}
      skipLink={route.skipLink}
    >
      <SeoHead
        title={route.title}
        description={route.description}
        path={route.path}
      />
      {PRESS_DATA.sections.map((sec, idx) => (
        <ExtractedTree key={idx} node={sec} enhanceNode={enhanceNode} keyIndex={idx} />
      ))}
    </SiteLayout>
  );
}
