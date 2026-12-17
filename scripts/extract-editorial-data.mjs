import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as cheerio from 'cheerio';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DEPLOY_DIR = path.resolve(ROOT, '../deploy');

const normHref = (h = '') =>
  h
    .replace(/^\.\/index\.html(#.*)?$/, (_, hash = '') => `/${hash}`)
    .replace(/^\.\/([a-z0-9-]+)\.html(\?[^#]*)?(#.*)?$/, (_, p, q = '', hash = '') => `/${p}${q}${hash}`);
const normSrc = (s = '') => s.replace(/^\.\/assets\//, '/assets/');

function extractNode($, node) {
  if (node.type === 'text') return { type: 'text', text: node.data };
  if (node.type !== 'tag') return null;
  const children = $(node)
    .contents()
    .toArray()
    .map((c) => extractNode($, c))
    .filter(Boolean);
  return {
    type: 'tag',
    tag: node.name,
    attribs: { ...node.attribs },
    ...(children.length > 0 ? { children } : {}),
  };
}

function extractSvg($, svgEl) {
  return {
    attribs: { ...svgEl[0].attribs },
    shapes: svgEl.contents().toArray().map((ch) => extractNode($, ch)).filter(Boolean),
  };
}

function extractMyStory() {
  const html = fs.readFileSync(path.join(DEPLOY_DIR, 'my-story.html'), 'utf8');
  const $ = cheerio.load(html);
  const opening = $('section.ed-story-opening');
  const prologue = $('section.ed-story-prologue');
  const stats = $('ul.story-stats');
  const timeline = $('section.ed-timeline');
  const next = $('div.ed-next');

  return {
    opening: {
      headingId: opening.attr('aria-labelledby'),
      label: opening.find('.ed-story-label').text().trim(),
      headingLines: ['From ad spend', 'to ', 'real', 'customers.'],
      lead: opening.find('.ed-story-title > p:not(.ed-story-label)').text().trim(),
      cta: {
        label: opening.find('a.ed-button').clone().children().remove().end().text().trim(),
        arrow: opening.find('a.ed-button > span').text().trim(),
        href: opening.find('a.ed-button').attr('href'),
      },
      portrait: {
        src: normSrc(opening.find('.ed-story-portrait img').attr('src')),
        alt: opening.find('.ed-story-portrait img').attr('alt'),
        width: Number(opening.find('.ed-story-portrait img').attr('width')),
        height: Number(opening.find('.ed-story-portrait img').attr('height')),
        fetchPriority: opening.find('.ed-story-portrait img').attr('fetchpriority'),
        caption: opening.find('.ed-story-portrait figcaption').text().trim(),
      },
    },
    prologue: {
      headingId: prologue.attr('aria-labelledby'),
      headingText: prologue.find('h2').text().trim(),
      paragraphs: prologue.find('.ed-prose > p').map((_, p) => $(p).text().trim()).get(),
      blockquote: prologue.find('.ed-prose > blockquote').text().trim(),
    },
    stats: {
      ariaLabel: stats.attr('aria-label'),
      items: stats.find('> li').map((_, li) => ({
        value: $(li).find('strong').text().trim(),
        label: $(li).find('span').text().trim(),
      })).get(),
    },
    timeline: {
      headingId: timeline.attr('aria-labelledby'),
      headingLines: timeline.find('header h2').html().split(/<br\s*\/?>/i).map((s) => cheerio.load(s).text().trim()),
      lead: timeline.find('header p').text().trim(),
      items: timeline.find('ol > li').map((_, li) => {
        const timeEl = $(li).find('time.ed-year');
        const spanEl = $(li).find('span.ed-year');
        return {
          isTime: timeEl.length > 0,
          dateTime: timeEl.length > 0 ? timeEl.attr('datetime') : null,
          year: (timeEl.length > 0 ? timeEl : spanEl).text().trim(),
          title: $(li).find('h3').text().trim(),
          body: $(li).find('p').text().trim(),
        };
      }).get(),
    },
    next: {
      prompt: next.find('p').text().trim(),
      label: next.find('a').clone().children().remove().end().text().trim(),
      arrow: next.find('a > span').text().trim(),
      to: normHref(next.find('a').attr('href')),
    },
  };
}

function extractBooks() {
  const $ = cheerio.load(fs.readFileSync(path.join(DEPLOY_DIR, 'books.html'), 'utf8'));
  const open = $('section.ed-books-opening');
  const coll = $('section.ed-book-collection');
  const cta = $('section.preview-cta');
  return {
    opening: {
      headingId: open.attr('aria-labelledby'),
      headingLines: open.find('h1').html().split(/<br\s*\/?>/i).map((s) => cheerio.load(s).text().trim()),
      author: open.find('.ed-books-title > p').text().trim(),
      displayLabel: open.find('.ed-book-display').attr('aria-label'),
      covers: open.find('.ed-book-display > a').map((_, a) => ({
        href: $(a).attr('href'),
        title: $(a).find('span').text().trim(),
        img: {
          src: normSrc($(a).find('img').attr('src')),
          width: Number($(a).find('img').attr('width')),
          height: Number($(a).find('img').attr('height')),
          alt: $(a).find('img').attr('alt') ?? '',
        },
      })).get(),
    },
    collection: {
      headingId: coll.attr('aria-labelledby'),
      headingText: coll.find('header h2').text().trim(),
      lead: coll.find('header p').text().trim(),
      entries: coll.find('.ed-book-list > article').map((_, art) => {
        const ps = $(art).find('> p');
        return {
          id: $(art).attr('id'),
          index: $(art).find('.ed-book-index').text().trim(),
          kicker: $(art).find('.preview-kicker').text().trim(),
          title: $(art).find('h2').text().trim(),
          tagline: $(art).find('.product-tagline').text().trim(),
          description: ps.last().text().trim(),
          linkLabel: $(art).find('a.ed-text-link').clone().children().remove().end().text().trim(),
          linkArrow: $(art).find('a.ed-text-link > span').text().trim(),
          to: normHref($(art).find('a.ed-text-link').attr('href')),
        };
      }).get(),
    },
    cta: {
      heading: cta.find('h2').text().trim(),
      label: cta.find('a.preview-button').clone().children().remove().end().text().trim(),
      arrow: cta.find('a.preview-button > span').text().trim(),
      to: normHref(cta.find('a.preview-button').attr('href')),
    },
  };
}

function extractMission() {
  const $ = cheerio.load(fs.readFileSync(path.join(DEPLOY_DIR, 'mission.html'), 'utf8'));
  const open = $('section.ed-mission-opening');
  const quote = $('figure.ed-mission-quote');
  const method = $('section.ed-mission-method');
  const cta = $('section.preview-cta');
  return {
    opening: {
      headingId: open.attr('aria-labelledby'),
      headingPrefix: 'Practical marketing for ',
      headingEm: open.find('h1 em').text().trim(),
      lead: open.find('> div > p').text().trim(),
      stepsCount: open.find('.launch-steps i').length,
      target: {
        kicker: open.find('.ed-mission-target > p').first().text().trim(),
        number: open.find('.ed-mission-target strong').clone().children().remove().end().text().trim(),
        plus: open.find('.ed-mission-target strong span').text().trim(),
        body: open.find('.ed-mission-target > p').last().text().trim(),
        ctaLabel: open.find('a.ed-button').clone().children().remove().end().text().trim(),
        ctaArrow: open.find('a.ed-button > span').text().trim(),
        ctaHref: open.find('a.ed-button').attr('href'),
      },
    },
    quote: {
      text: quote.find('blockquote').text().trim(),
      author: quote.find('figcaption a').clone().children().remove().end().text().trim(),
      arrow: quote.find('figcaption a span').text().trim(),
      to: normHref(quote.find('figcaption a').attr('href')),
    },
    method: {
      headingId: method.attr('aria-labelledby'),
      headingText: method.find('header h2').text().trim(),
      lead: method.find('header p').text().trim(),
      pillars: method.find('.ed-mission-pillars > article').map((_, art) => ({
        svg: extractSvg($, $(art).find('svg')),
        title: $(art).find('h3').text().trim(),
        body: $(art).find('p').text().trim(),
      })).get(),
      statsLabel: method.find('ul.preview-stats').attr('aria-label'),
      stats: method.find('ul.preview-stats > li').map((_, li) => ({
        strong: $(li).find('strong').text().trim(),
        label: $(li).clone().children().remove().end().text().trim(),
      })).get(),
    },
    cta: {
      heading: cta.find('h2').text().trim(),
      label: cta.find('a.preview-button').clone().children().remove().end().text().trim(),
      arrow: cta.find('a.preview-button > span').text().trim(),
      href: cta.find('a.preview-button').attr('href'),
    },
  };
}

function extractSocials() {
  const $ = cheerio.load(fs.readFileSync(path.join(DEPLOY_DIR, 'socials.html'), 'utf8'));
  const hero = $('section.preview-hero');
  const grid = $('div.social-grid');
  return {
    hero: {
      heading: hero.find('h1').text().trim(),
      lead: hero.find('p').text().trim(),
    },
    gridLabel: grid.attr('aria-label'),
    channels: grid.find('> article').map((_, art) => {
      const ps = $(art).find('> div > p');
      return {
        id: $(art).attr('id'),
        svg: extractSvg($, $(art).find('svg')),
        tag: ps.eq(0).text().trim(),
        name: $(art).find('h2').text().trim(),
        handle: ps.eq(1).text().trim(),
        metric: ps.eq(2).text().trim(),
        ctaLabel: $(art).find('a.preview-button').clone().children().remove().end().text().trim(),
        ctaArrow: $(art).find('a.preview-button > span').text().trim(),
        href: $(art).find('a.preview-button').attr('href'),
      };
    }).get(),
  };
}

function extractArticles() {
  const $ = cheerio.load(fs.readFileSync(path.join(DEPLOY_DIR, 'articles.html'), 'utf8'));
  const open = $('section.ed-articles-opening');
  const pick = open.find('aside.ed-reading-pick');
  const funnelEl = pick.find('.launch-funnel');
  const lib = $('section.ed-reading-library');
  const cta = $('section.preview-cta');
  return {
    opening: {
      headingId: open.attr('aria-labelledby'),
      kicker: open.find('.launch-kicker').text().trim(),
      headingLine1: 'Ideas worth',
      headingEmLines: ['putting to', 'work.'],
      lead: open.find('> div > p:not(.launch-kicker)').text().trim(),
      ctaLabel: open.find('a.ed-button').clone().children().remove().end().text().trim(),
      ctaArrow: open.find('a.ed-button > span').text().trim(),
      ctaHref: open.find('a.ed-button').attr('href'),
      pick: {
        headingId: pick.attr('aria-labelledby'),
        kicker: pick.find('.preview-kicker').text().trim(),
        headingLines: pick.find('h2').html().split(/<br\s*\/?>/i).map((s) => cheerio.load(s).text().trim()),
        funnel: {
          initialStage: funnelEl.attr('data-stage') || '0',
          svg: extractSvg($, funnelEl.find('svg.funnel-diagram')),
          instructionsId: funnelEl.find('#funnel-instructions').attr('id'),
          instructionsText: funnelEl.find('#funnel-instructions').text().trim(),
          steps: funnelEl.find('[data-funnel-step]').map((_, btn) => ({
            stage: $(btn).attr('data-funnel-step'),
            label: $(btn).text().trim(),
            ariaControls: $(btn).attr('aria-controls'),
          })).get(),
          explanationsId: funnelEl.find('.funnel-explanations').attr('id'),
          panels: funnelEl.find('[data-funnel-panel]').map((_, sec) => ({
            stage: $(sec).attr('data-funnel-panel'),
            title: $(sec).find('h3').text().trim(),
            body: $(sec).find('p').text().trim(),
          })).get(),
        },
        linkLabel: pick.find('a.ed-text-link').clone().children().remove().end().text().trim(),
        linkArrow: pick.find('a.ed-text-link > span').text().trim(),
        to: normHref(pick.find('a.ed-text-link').attr('href')),
      },
    },
    library: {
      headingId: lib.attr('aria-labelledby'),
      headingText: lib.find('header h2').text().trim(),
      note: lib.find('.launch-reading-note').text().trim(),
      selectLabel: lib.find('label.article-filter').clone().children().remove().end().text().trim(),
      options: lib.find('#preview-article-filter option').map((_, opt) => ({
        value: $(opt).attr('value') ?? $(opt).text().trim(),
        label: $(opt).text().trim(),
      })).get(),
      fieldsetLegend: lib.find('.launch-topic-buttons legend').text().trim(),
      fieldsetLabel: lib.find('.launch-topic-buttons').attr('aria-label'),
      articles: lib.find('.ed-reading-index > article').map((_, art) => ({
        className: $(art).attr('class') || null,
        topic: $(art).attr('data-article-topic'),
        kicker: $(art).find('.preview-kicker').text().trim(),
        title: $(art).find('h3').text().trim(),
        body: $(art).find('p:not(.preview-kicker)').text().trim(),
        linkLabel: $(art).find('a.ed-text-link').clone().children().remove().end().text().trim(),
        linkArrow: $(art).find('a.ed-text-link > span').text().trim(),
        to: normHref($(art).find('a.ed-text-link').attr('href')),
      })).get(),
    },
    cta: {
      heading: cta.find('h2').text().trim(),
      label: cta.find('a.preview-button').clone().children().remove().end().text().trim(),
      arrow: cta.find('a.preview-button > span').text().trim(),
      to: normHref(cta.find('a.preview-button').attr('href')),
    },
  };
}

function extractPodcasts() {
  const $ = cheerio.load(fs.readFileSync(path.join(DEPLOY_DIR, 'podcasts.html'), 'utf8'));
  const open = $('section.ed-podcast-opening');
  const feat = open.find('aside.ed-podcast-feature');
  const guide = $('section.ed-episode-guide');
  const close = $('section.launch-podcast-close');
  return {
    opening: {
      headingId: open.attr('aria-labelledby'),
      kicker: open.find('.launch-kicker').text().trim(),
      headingLine1: 'Conversations',
      headingEm: open.find('h1 em').text().trim(),
      lead: open.find('.ed-podcast-title > p:not(.launch-kicker)').text().trim(),
      ctaLabel: open.find('.ed-podcast-title a.ed-button').clone().children().remove().end().text().trim(),
      ctaArrow: open.find('.ed-podcast-title a.ed-button > span').text().trim(),
      ctaHref: open.find('.ed-podcast-title a.ed-button').attr('href'),
      waveSvg: extractSvg($, open.find('svg.launch-wave')),
      feature: {
        img: {
          src: normSrc(feat.find('img').attr('src')),
          alt: feat.find('img').attr('alt'),
        },
        caption: feat.find('figcaption').text().trim(),
        kicker: feat.find('.preview-kicker').text().trim(),
        title: feat.find('h2').text().trim(),
        href: feat.find('a.ed-button').attr('href'),
        playIcon: feat.find('a.ed-button .launch-play').text().trim(),
        ctaLabel: feat.find('a.ed-button').clone().children().remove().end().text().trim(),
      },
    },
    guide: {
      headingId: guide.attr('aria-labelledby'),
      headingText: guide.find('header h2').text().trim(),
      lead: guide.find('header p').text().trim(),
      episodes: guide.find('ol > li').map((_, li) => ({
        index: $(li).find('.ed-episode-index').text().trim(),
        href: $(li).find('a.launch-play').attr('href'),
        ariaLabel: $(li).find('a.launch-play').attr('aria-label'),
        playIcon: $(li).find('a.launch-play span').text().trim(),
        kicker: $(li).find('.preview-kicker').text().trim(),
        title: $(li).find('h3').text().trim(),
        titleLang: $(li).find('h3').attr('lang') || null,
        body: $(li).find('div > p:not(.preview-kicker)').text().trim(),
        bodyLang: $(li).find('div > p:not(.preview-kicker)').attr('lang') || null,
        time: $(li).find('.launch-episode-time').text().trim(),
      })).get(),
    },
    close: {
      headingId: close.attr('aria-labelledby'),
      headingLines: close.find('h2').html().split(/<br\s*\/?>/i).map((s) => cheerio.load(s).text().trim()),
      linkLabel: close.find('a').clone().children().remove().end().text().trim(),
      linkArrow: close.find('a > span').text().trim(),
      to: normHref(close.find('a').attr('href')),
    },
  };
}

function extractPress() {
  const $ = cheerio.load(fs.readFileSync(path.join(DEPLOY_DIR, 'press.html'), 'utf8'));
  const normAttribs = (attribs = {}) => {
    const out = { ...attribs };
    if (out.href) out.href = normHref(out.href).replace(/^\.\/assets\//, '/assets/');
    if (out.src) out.src = normSrc(out.src);
    return out;
  };
  const extractPressNode = (node) => {
    if (node.type === 'text') return { type: 'text', text: node.data };
    if (node.type !== 'tag') return null;
    const children = $(node)
      .contents()
      .toArray()
      .map((c) => extractPressNode(c))
      .filter(Boolean);
    return {
      type: 'tag',
      tag: node.name,
      attribs: normAttribs(node.attribs),
      ...(children.length > 0 ? { children } : {}),
    };
  };
  const sections = $('main > *').toArray().map((el) => extractPressNode(el));
  return {
    sections,
    svgCount: $('main svg').length,
    imgCount: $('main img').length,
    downloads: $('main a[download]').map((_, a) => normHref($(a).attr('href')).replace(/^\.\/assets\//, '/assets/')).get(),
  };
}

function extractYoutube() {
  const $ = cheerio.load(fs.readFileSync(path.join(DEPLOY_DIR, 'youtube.html'), 'utf8'));
  const normAttribs = (attribs = {}) => {
    const out = { ...attribs };
    if (out.href) out.href = normHref(out.href).replace(/^\.\/assets\//, '/assets/');
    if (out.src) out.src = normSrc(out.src);
    return out;
  };
  const extractYtNode = (node) => {
    if (node.type === 'text') return { type: 'text', text: node.data };
    if (node.type !== 'tag') return null;
    const children = $(node)
      .contents()
      .toArray()
      .map((c) => extractYtNode(c))
      .filter(Boolean);
    return {
      type: 'tag',
      tag: node.name,
      attribs: normAttribs(node.attribs),
      ...(children.length > 0 ? { children } : {}),
    };
  };
  return {
    sections: $('main > *').toArray().map((el) => extractYtNode(el)),
    svgCount: $('main svg').length,
    extLinkCount: $('main a[href^="http"]').length,
  };
}

const files = [
  ['src/data/myStory.js', 'MY_STORY_DATA', 'deploy/my-story.html', extractMyStory()],
  ['src/data/books.js', 'BOOKS_DATA', 'deploy/books.html', extractBooks()],
  ['src/data/mission.js', 'MISSION_DATA', 'deploy/mission.html', extractMission()],
  ['src/data/socials.js', 'SOCIALS_DATA', 'deploy/socials.html', extractSocials()],
  ['src/data/articles.js', 'ARTICLES_DATA', 'deploy/articles.html', extractArticles()],
  ['src/data/podcasts.js', 'PODCASTS_DATA', 'deploy/podcasts.html', extractPodcasts()],
  ['src/data/press.js', 'PRESS_DATA', 'deploy/press.html', extractPress()],
  ['src/data/youtube.js', 'YOUTUBE_DATA', 'deploy/youtube.html', extractYoutube()],
];
for (const [rel, varName, srcName, data] of files) {
  const outPath = path.join(ROOT, rel);
  fs.writeFileSync(outPath, `// Generated by scripts/extract-editorial-data.mjs from ${srcName} — do not edit by hand.\nexport const ${varName} = ${JSON.stringify(data, null, 2)};\n`, 'utf8');
  console.log('Wrote', outPath);
}
