import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as cheerio from 'cheerio';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DEPLOY_INDEX = path.resolve(ROOT, '../deploy/index.html');
const OUT_FILE = path.join(ROOT, 'src/data/home.js');

const html = fs.readFileSync(DEPLOY_INDEX, 'utf8');
const $ = cheerio.load(html);

const normHref = (h = '') => h.replace(/^\.\/index\.html$/, '/').replace(/^\.\/([a-z0-9-]+)\.html$/, '/$1');
const normSrc = (s = '') => s.replace(/^\.\/assets\//, '/assets/');

const heroEl = $('main > section.hero');
const hero = {
  nameSpans: heroEl.find('h1.name > span').map((_, el) => $(el).text()).get(),
  portrait: {
    className: heroEl.find('img.portrait').attr('class'),
    src: normSrc(heroEl.find('img.portrait').attr('src')),
    width: Number(heroEl.find('img.portrait').attr('width')),
    height: Number(heroEl.find('img.portrait').attr('height')),
    alt: heroEl.find('img.portrait').attr('alt') ?? '',
    fetchPriority: heroEl.find('img.portrait').attr('fetchpriority'),
  },
  copy: heroEl.find('.copy > p').text().trim(),
  storyLink: {
    label: heroEl.find('.copy > a.story').clone().children().remove().end().text().trim(),
    arrow: heroEl.find('.copy > a.story > span').text().trim(),
    to: normHref(heroEl.find('.copy > a.story').attr('href')),
  },
  metricsLabel: heroEl.find('ul.metrics').attr('aria-label'),
  metrics: heroEl.find('ul.metrics > li').map((_, li) => ({
    value: $(li).find('strong').text().trim(),
    label: $(li).find('span').text().trim(),
  })).get(),
};

const probEl = $('#problems');
const problems = {
  id: probEl.attr('id'),
  headingId: probEl.find('h2').attr('id'),
  headingSpans: probEl.find('h2 > span').map((_, el) => $(el).text()).get(),
  intro: probEl.find('p.problems-intro').text().trim(),
  svgTitle: probEl.find('svg.circuit-diagram title').text().trim(),
  items: probEl.find('ul.problems-list > li').map((_, li) => ({
    title: $(li).find('h3').text().trim(),
    body: $(li).find('p').text().trim(),
  })).get(),
  close: probEl.find('p.problems-close').text().trim(),
};

const sysEl = $('#system');
const system = {
  id: sysEl.attr('id'),
  headingId: sysEl.find('h2').attr('id'),
  headingText: sysEl.find('h2').text().trim(),
  lead: sysEl.find('p.section-lead').text().trim(),
  methods: sysEl.find('ul.learning-method > li').map((_, li) => ({
    title: $(li).find('h3').text().trim(),
    body: $(li).find('p').text().trim(),
  })).get(),
  syllabusHeading: sysEl.find('.syllabus h3').text().trim(),
  syllabus: sysEl.find('.syllabus dl > div').map((_, div) => ({
    term: $(div).find('dt').text().trim(),
    description: $(div).find('dd').text().trim(),
  })).get(),
  cta: {
    label: sysEl.find('a.system-link').clone().children().remove().end().text().trim(),
    arrow: sysEl.find('a.system-link > span').text().trim(),
    href: sysEl.find('a.system-link').attr('href'),
    target: sysEl.find('a.system-link').attr('target'),
    rel: sysEl.find('a.system-link').attr('rel'),
  },
};

const resEl = $('#results');
const results = {
  id: resEl.attr('id'),
  headingId: resEl.find('h2').attr('id'),
  headingLines: resEl.find('h2').html().split(/<br\s*\/?>/i).map((s) => cheerio.load(s).text().trim()),
  totalStrong: resEl.find('p.results-total strong').text().trim(),
  totalSuffix: resEl.find('p.results-total').clone().children().remove().end().text().trim(),
  casesLabel: resEl.find('ul.result-cases').attr('aria-label'),
  cases: resEl.find('ul.result-cases > li').map((_, li) => {
    const ps = $(li).find('p');
    return {
      title: $(li).find('h3').text().trim(),
      strongLine: $(ps[0]).find('strong').text().trim(),
      body: $(ps[1]).text().trim(),
    };
  }).get(),
  quotesLabel: resEl.find('ul.result-quotes').attr('aria-label'),
  quotes: resEl.find('ul.result-quotes > li').map((_, li) => ({
    quote: $(li).find('blockquote p').text().trim(),
    cite: $(li).find('cite').text().trim(),
  })).get(),
  note: resEl.find('p.results-note').text().trim(),
};

const profEl = $('#about-kiran');
const profile = {
  id: profEl.attr('id'),
  headingId: profEl.find('h2').attr('id'),
  headingText: profEl.find('h2').text().trim(),
  image: {
    src: normSrc(profEl.find('figure.editorial-portrait img').attr('src')),
    width: Number(profEl.find('figure.editorial-portrait img').attr('width')),
    height: Number(profEl.find('figure.editorial-portrait img').attr('height')),
    alt: profEl.find('figure.editorial-portrait img').attr('alt'),
    loading: profEl.find('figure.editorial-portrait img').attr('loading'),
    decoding: profEl.find('figure.editorial-portrait img').attr('decoding'),
  },
  captionName: profEl.find('figure.editorial-portrait figcaption strong').text().trim(),
  captionSuffix: profEl.find('figure.editorial-portrait figcaption').clone().children().remove().end().text().trim(),
  paragraphs: profEl.find('.profile-copy > p:not(.profile-proof)').map((_, p) => $(p).text().trim()).get(),
  storyLink: {
    label: profEl.find('.profile-copy > a.section-link').clone().children().remove().end().text().trim(),
    arrow: profEl.find('.profile-copy > a.section-link > span').text().trim(),
    to: normHref(profEl.find('.profile-copy > a.section-link').attr('href')),
  },
  proofItems: profEl.find('.profile-proof > span').map((_, s) => $(s).text().trim()).get(),
};

const tribeEl = $('#community');
const tribe = {
  id: tribeEl.attr('id'),
  headingId: tribeEl.find('h2').attr('id'),
  headingCount: tribeEl.find('h2 .tribe-heading-count').text().trim(),
  headingTopic: tribeEl.find('h2 .tribe-heading-topic').text().trim(),
  body: tribeEl.find('.tribe-copy > p').text().trim(),
  cta: {
    label: tribeEl.find('a.tribe-cta').clone().children().remove().end().text().trim(),
    arrow: tribeEl.find('a.tribe-cta > span').text().trim(),
    href: tribeEl.find('a.tribe-cta').attr('href'),
    target: tribeEl.find('a.tribe-cta').attr('target'),
    rel: tribeEl.find('a.tribe-cta').attr('rel'),
  },
  socialsLabel: tribeEl.find('nav.tribe-socials').attr('aria-label'),
  socialLinks: tribeEl.find('nav.tribe-socials > a').map((_, a) => ({
    label: $(a).text().trim(),
    href: $(a).attr('href'),
  })).get(),
};

const faqEl = $('#faq');
const faq = {
  id: faqEl.attr('id'),
  headingId: faqEl.find('h2').attr('id'),
  headingText: faqEl.find('h2').text().trim(),
  groupName: faqEl.find('.faq-list > details').first().attr('name'),
  items: faqEl.find('.faq-list > details').map((_, det) => {
    const pEl = $(det).find('p');
    const segments = pEl.contents().toArray().map((node) => {
      if (node.type === 'text') return { type: 'text', text: node.data };
      if (node.type === 'tag' && node.name === 'a') {
        return {
          type: 'link',
          text: $(node).text(),
          href: $(node).attr('href'),
          target: $(node).attr('target'),
          rel: $(node).attr('rel'),
        };
      }
      return { type: 'text', text: $(node).text() };
    });
    return {
      defaultOpen: $(det).attr('open') !== undefined,
      question: $(det).find('summary').clone().children().remove().end().text().trim(),
      segments,
    };
  }).get(),
};

const out = `// Generated by scripts/extract-home-data.mjs from deploy/index.html — do not edit by hand.\nexport const HOME_DATA = ${JSON.stringify({ hero, problems, system, results, profile, tribe, faq }, null, 2)};\n`;
fs.writeFileSync(OUT_FILE, out, 'utf8');
console.log('Wrote', OUT_FILE);
