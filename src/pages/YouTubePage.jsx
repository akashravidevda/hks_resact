import { useRef } from 'react';
import SiteLayout from '../components/layout/SiteLayout';
import SeoHead from '../components/layout/SeoHead';
import ExtractedTree from '../components/shared/ExtractedTree';
import { useYoutubeCarousel } from '../components/media/YoutubeCarousel';
import { YOUTUBE_DATA } from '../data/youtube';

export default function YouTubePage({ route }) {
  const storiesRef = useRef(null);
  const controlsRef = useRef(null);
  const prevRef = useRef(null);
  const nextRef = useRef(null);

  const { scrollStories } = useYoutubeCarousel(storiesRef, controlsRef, prevRef, nextRef);

  const enhanceNode = (node, props) => {
    if (node.tag === 'div' && props.className === 'youtube-story-controls') {
      let btnIdx = 0;
      return {
        props: { ...props, ref: controlsRef },
        children: node.children?.map((ch, idx) => {
          if (ch.type === 'tag' && ch.tag === 'button') {
            const isPrev = btnIdx === 0;
            btnIdx++;
            return (
              <ExtractedTree
                key={idx}
                node={ch}
                keyIndex={idx}
                enhanceNode={(bNode, bProps) =>
                  bNode.tag === 'button'
                    ? {
                        props: {
                          ...bProps,
                          ref: isPrev ? prevRef : nextRef,
                          onClick: () => scrollStories(isPrev ? -1 : 1, isPrev ? prevRef.current : nextRef.current),
                        },
                      }
                    : null
                }
              />
            );
          }
          return <ExtractedTree key={idx} node={ch} keyIndex={idx} />;
        }),
      };
    }
    if (props.className?.includes('youtube-story-list')) {
      return { props: { ...props, ref: storiesRef } };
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
      {YOUTUBE_DATA.sections.map((sec, idx) => (
        <ExtractedTree key={idx} node={sec} enhanceNode={enhanceNode} keyIndex={idx} />
      ))}
    </SiteLayout>
  );
}
