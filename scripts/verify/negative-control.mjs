import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { DIST_DIR, ROOT_DIR } from './lib/server.mjs';

function runGate(scriptName, args, envExtra) {
  const res = spawnSync(process.execPath, [path.join(ROOT_DIR, 'scripts/verify', scriptName), ...args], {
    cwd: ROOT_DIR,
    env: { ...process.env, ...envExtra },
    encoding: 'utf8',
    timeout: 90000,
  });
  return { status: res.status, out: (res.stdout || '') + (res.stderr || '') };
}

const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'hks-negctrl-'));
const results = [];

try {
  const cases = [
    {
      name: '(a) Footer link padding +2px in CSS',
      mutate: (dir) => {
        const cssDir = path.join(dir, 'assets');
        const cssFile = fs.readdirSync(cssDir).find((f) => f.endsWith('.css'));
        const p = path.join(cssDir, cssFile);
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c + '\n.footer-links a{padding-bottom:6px!important;}\n', 'utf8');
      },
      gates: [
        ['verify:visual', 'check-visual.mjs', ['normal', '1280']],
      ],
    },
    {
      name: '(b) Header background color changed in CSS',
      mutate: (dir) => {
        const cssDir = path.join(dir, 'assets');
        const cssFile = fs.readdirSync(cssDir).find((f) => f.endsWith('.css'));
        const p = path.join(cssDir, cssFile);
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c + '\n.header{background:#112233!important;}\n', 'utf8');
      },
      gates: [
        ['verify:visual', 'check-visual.mjs', ['normal', '1280']],
      ],
    },
    {
      name: '(c) Nav link text changed in HTML',
      mutate: (dir) => {
        const p = path.join(dir, 'index.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace('>My Story<', '>Our Story<'), 'utf8');
      },
      gates: [
        ['verify:shell', 'check-shell.mjs', []],
        ['verify:hydration', 'check-hydration.mjs', []],
      ],
    },
    {
      name: '(d) Header brand image swapped in HTML',
      mutate: (dir) => {
        const p = path.join(dir, 'index.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replaceAll('/assets/images/brand/hello-kiran-sheth.webp', '/assets/images/brand/marathi-business-tribe-emblem.png'), 'utf8');
      },
      gates: [
        ['verify:shell', 'check-shell.mjs', []],
        ['verify:hydration', 'check-hydration.mjs', []],
        ['verify:visual (no-js)', 'check-visual.mjs', ['no-js', '1280']],
      ],
    },
    {
      name: '(l1) Header-inner margin +2px in CSS',
      mutate: (dir) => {
        const cssDir = path.join(dir, 'assets');
        const cssFile = fs.readdirSync(cssDir).find((f) => f.endsWith('.css'));
        const p = path.join(cssDir, cssFile);
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c + '\n.header-inner{margin-left:92px!important;}\n', 'utf8');
      },
      gates: [
        ['verify:visual', 'check-visual.mjs', ['normal', '1280']],
      ],
    },
    {
      name: '(e) Header link margin +1px in CSS',
      mutate: (dir) => {
        const cssDir = path.join(dir, 'assets');
        const cssFile = fs.readdirSync(cssDir).find((f) => f.endsWith('.css'));
        const p = path.join(cssDir, cssFile);
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c + '\n.group-toggle{margin-left:1px!important;}\n', 'utf8');
      },
      gates: [
        ['verify:visual', 'check-visual.mjs', ['normal', '1280']],
      ],
    },
    {
      name: '(f) Text colour changed by 1 RGB step in CSS',
      mutate: (dir) => {
        const cssDir = path.join(dir, 'assets');
        const cssFile = fs.readdirSync(cssDir).find((f) => f.endsWith('.css'));
        const p = path.join(cssDir, cssFile);
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c + '\n.group-toggle{color:rgb(29,26,25)!important;}\n', 'utf8');
      },
      gates: [
        ['verify:visual', 'check-visual.mjs', ['normal', '1280']],
      ],
    },
    {
      name: '(g) Font-weight changed in CSS',
      mutate: (dir) => {
        const cssDir = path.join(dir, 'assets');
        const cssFile = fs.readdirSync(cssDir).find((f) => f.endsWith('.css'));
        const p = path.join(cssDir, cssFile);
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c + '\n.group-toggle{font-weight:700!important;}\n', 'utf8');
      },
      gates: [
        ['verify:visual', 'check-visual.mjs', ['normal', '1280']],
      ],
    },
    {
      name: '(h) Footer link href changed in HTML',
      mutate: (dir) => {
        const p = path.join(dir, 'index.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace('href="/privacy-policy"', 'href="/privacy-changed"'), 'utf8');
      },
      gates: [
        ['verify:shell', 'check-shell.mjs', []],
        ['verify:hydration', 'check-hydration.mjs', []],
      ],
    },
    {
      name: '(i) aria-label removed in HTML',
      mutate: (dir) => {
        const p = path.join(dir, 'index.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace(' aria-label="Main navigation"', ''), 'utf8');
      },
      gates: [
        ['verify:shell', 'check-shell.mjs', []],
        ['verify:hydration', 'check-hydration.mjs', []],
      ],
    },
    {
      name: '(m1) Home heading text changed in HTML',
      mutate: (dir) => {
        const p = path.join(dir, 'index.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace('Where do your', 'Where do all your'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', []],
        ['verify:text', 'check-text.mjs', []],
      ],
    },
    {
      name: '(m2) FAQ details name attribute removed in HTML',
      mutate: (dir) => {
        const p = path.join(dir, 'index.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace(' name="common-questions"', ''), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', []],
        ['verify:hydration', 'check-hydration.mjs', []],
      ],
    },
    {
      name: '(m3) Hero image src changed in HTML',
      mutate: (dir) => {
        const p = path.join(dir, 'index.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replaceAll('/assets/images/portraits/kiran-hajare.webp', '/assets/images/portraits/kiran-hajare-profile.png'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', []],
        ['verify:hydration', 'check-hydration.mjs', []],
      ],
    },
    {
      name: '(m4) Problem card color changed by 1 RGB step in CSS',
      mutate: (dir) => {
        const cssDir = path.join(dir, 'assets');
        const cssFile = fs.readdirSync(cssDir).find((f) => f.endsWith('.css'));
        const p = path.join(cssDir, cssFile);
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c + '\n.problems-list h3{color:rgb(25,25,26)!important;}\n', 'utf8');
      },
      gates: [
        ['verify:home-cp2', 'check-home-cp2.mjs', []],
      ],
    },
    {
      name: '(m5) data-motion-entered pre-set in static HTML',
      mutate: (dir) => {
        const p = path.join(dir, 'index.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace('class="circuit-diagram"', 'class="circuit-diagram" data-motion-entered=""'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', []],
        ['verify:behavior-home', 'check-behavior-home.mjs', []],
      ],
    },
    {
      name: '(m6) #about-kiran portrait size changed by 2px in CSS',
      mutate: (dir) => {
        const cssDir = path.join(dir, 'assets');
        const cssFile = fs.readdirSync(cssDir).find((f) => f.endsWith('.css'));
        const p = path.join(cssDir, cssFile);
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c + '\n#about-kiran img{width:calc(100% - 2px)!important;}\n', 'utf8');
      },
      gates: [
        ['verify:home-cp2', 'check-home-cp2.mjs', []],
      ],
    },
    {
      name: '(ms1) My Story heading text changed in HTML',
      mutate: (dir) => {
        const p = path.join(dir, 'my-story.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace('From ad spend', 'From ad budget'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/my-story']],
        ['verify:text', 'check-text.mjs', ['/my-story']],
      ],
    },
    {
      name: '(ms2) data-motion-tracking pre-set in static my-story.html',
      mutate: (dir) => {
        const p = path.join(dir, 'my-story.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace('class="ed-timeline"', 'class="ed-timeline" data-motion-tracking=""'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/my-story']],
        ['verify:behavior-my-story', 'check-behavior-my-story.mjs', []],
      ],
    },
    {
      name: '(ms3) Timeline year colour changed by 1 RGB step in CSS',
      mutate: (dir) => {
        const cssDir = path.join(dir, 'assets');
        const cssFile = fs.readdirSync(cssDir).find((f) => f.endsWith('.css'));
        const p = path.join(cssDir, cssFile);
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c + '\n.ed-year{color:rgb(25,25,26)!important;}\n', 'utf8');
      },
      gates: [
        ['verify:visual-page', 'check-visual-page.mjs', ['/my-story']],
      ],
    },
    {
      name: '(bk1) Books heading text changed in HTML',
      mutate: (dir) => {
        const p = path.join(dir, 'books.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace('Three books.', 'Four books.'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/books']],
        ['verify:text', 'check-text.mjs', ['/books']],
      ],
    },
    {
      name: '(bk2) Book cover width changed by 2px in CSS',
      mutate: (dir) => {
        const cssDir = path.join(dir, 'assets');
        const cssFile = fs.readdirSync(cssDir).find((f) => f.endsWith('.css'));
        const p = path.join(cssDir, cssFile);
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c + '\n.launch-book img{width:calc(100% - 2px)!important;}\n', 'utf8');
      },
      gates: [
        ['verify:visual-page', 'check-visual-page.mjs', ['/books']],
      ],
    },
    {
      name: '(mi1) Mission heading text changed in HTML',
      mutate: (dir) => {
        const p = path.join(dir, 'mission.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace('Practical marketing', 'Simple marketing'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/mission']],
        ['verify:text', 'check-text.mjs', ['/mission']],
      ],
    },
    {
      name: '(mi2) data-motion-entered pre-set in static mission.html',
      mutate: (dir) => {
        const p = path.join(dir, 'mission.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace('class="launch-steps"', 'class="launch-steps" data-motion-entered=""'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/mission']],
        ['verify:behavior-mission', 'check-behavior-mission.mjs', []],
      ],
    },
    {
      name: '(so1) Socials heading text changed in HTML',
      mutate: (dir) => {
        const p = path.join(dir, 'socials.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace('The feed you follow', 'The content you follow'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/socials']],
        ['verify:text', 'check-text.mjs', ['/socials']],
      ],
    },
    {
      name: '(so2) Socials external link href changed in HTML',
      mutate: (dir) => {
        const p = path.join(dir, 'socials.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replaceAll('https://www.facebook.com/hellokiransheth/', 'https://example.com/fb'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/socials']],
        ['verify:behavior-socials', 'check-behavior-socials.mjs', []],
      ],
    },
    {
      name: '(ar1) Articles heading text changed in HTML',
      mutate: (dir) => {
        const p = path.join(dir, 'articles.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace('Ideas worth', 'Stories worth'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/articles']],
        ['verify:text', 'check-text.mjs', ['/articles']],
      ],
    },
    {
      name: '(ar2) Funnel controls unhidden in static articles.html',
      mutate: (dir) => {
        const p = path.join(dir, 'articles.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace('class="funnel-controls" hidden=""', 'class="funnel-controls"'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/articles']],
        ['verify:behavior-articles', 'check-behavior-articles.mjs', []],
      ],
    },
    {
      name: '(po1) Podcasts heading text changed in HTML',
      mutate: (dir) => {
        const p = path.join(dir, 'podcasts.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replaceAll('Conversations', 'Interviews'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/podcasts']],
        ['verify:text', 'check-text.mjs', ['/podcasts']],
      ],
    },
    {
      name: '(po2) Podcasts external link href changed in HTML',
      mutate: (dir) => {
        const p = path.join(dir, 'podcasts.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replaceAll('https://www.youtube.com/watch?v=8oGp61dIBHc', 'https://example.com/ep1'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/podcasts']],
        ['verify:behavior-podcasts', 'check-behavior-podcasts.mjs', []],
      ],
    },
    {
      name: '(po3) motion-down-link pre-set in static podcasts.html',
      mutate: (dir) => {
        const p = path.join(dir, 'podcasts.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace('class="ed-button" href="#episodes-title"', 'class="ed-button motion-down-link" href="#episodes-title"'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/podcasts']],
        ['verify:behavior-podcasts', 'check-behavior-podcasts.mjs', []],
      ],
    },
    {
      name: '(pr1) Press bio text changed in HTML',
      mutate: (dir) => {
        const p = path.join(dir, 'press.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replaceAll('practical marketing education', 'hands-on marketing education'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/press']],
        ['verify:text', 'check-text.mjs', ['/press']],
      ],
    },
    {
      name: '(pr2) data-motion-answered pre-set in static press.html',
      mutate: (dir) => {
        const p = path.join(dir, 'press.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace('id="feature-ads-to-impact"', 'id="feature-ads-to-impact" data-motion-answered=""'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/press']],
        ['verify:behavior-press', 'check-behavior-press.mjs', []],
      ],
    },
    {
      name: '(pr3) Press kit download href changed in HTML',
      mutate: (dir) => {
        const p = path.join(dir, 'press.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace('/assets/downloads/kiran-hajare-press-kit.zip', '/assets/downloads/missing-kit.zip'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/press']],
        ['verify:behavior-press', 'check-behavior-press.mjs', []],
      ],
    },
    {
      name: '(pr4) SVG removed from static press.html',
      mutate: (dir) => {
        const p = path.join(dir, 'press.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace(/<svg class="press-workshop-fort"[\s\S]*?<\/svg>/, ''), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/press']],
        ['verify:behavior-press', 'check-behavior-press.mjs', []],
      ],
    },
    {
      name: '(pr5) Press headshot size changed by 2px at 375px in CSS',
      mutate: (dir) => {
        const cssDir = path.join(dir, 'assets');
        const cssFile = fs.readdirSync(cssDir).find((f) => f.endsWith('.css'));
        const p = path.join(cssDir, cssFile);
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c + '\n.press-media-photos img.headshot{width:calc(100% - 2px)!important;}\n', 'utf8');
      },
      gates: [
        ['verify:visual-page (/press normal)', 'check-visual-page.mjs', ['/press', 'press-checkpoint.html', 'normal']],
      ],
    },
    {
      name: '(yt1) YouTube heading text changed in HTML',
      mutate: (dir) => {
        const p = path.join(dir, 'youtube.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replaceAll('Watch Kiran', 'Watch Sir'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/youtube']],
        ['verify:text', 'check-text.mjs', ['/youtube']],
      ],
    },
    {
      name: '(yt2) YouTube carousel controls unhidden in static youtube.html',
      mutate: (dir) => {
        const p = path.join(dir, 'youtube.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace('class="youtube-story-controls" hidden=""', 'class="youtube-story-controls"'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/youtube']],
        ['verify:behavior-youtube', 'check-behavior-youtube.mjs', []],
      ],
    },
    {
      name: '(yt3) SVG sprite symbol removed in static youtube.html',
      mutate: (dir) => {
        const p = path.join(dir, 'youtube.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace(/<symbol id="youtube-chevron"[\s\S]*?<\/symbol>/, ''), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/youtube']],
        ['verify:behavior-youtube', 'check-behavior-youtube.mjs', []],
      ],
    },
    {
      name: '(yt4) YouTube external link href changed in HTML',
      mutate: (dir) => {
        const p = path.join(dir, 'youtube.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replaceAll('https://www.youtube.com/@hellokiransheth', 'https://example.com/yt'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/youtube']],
        ['verify:behavior-youtube', 'check-behavior-youtube.mjs', []],
      ],
    },
    {
      name: '(bd1) Business Development heading text changed in HTML',
      mutate: (dir) => {
        const p = path.join(dir, 'business-development.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace('Choose your growth path.', 'Pick your growth path.'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/business-development']],
        ['verify:text', 'check-text.mjs', ['/business-development']],
      ],
    },
    {
      name: '(bd2) data-ready pre-set on switcher in static business-development.html',
      mutate: (dir) => {
        const p = path.join(dir, 'business-development.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace('data-switcher=""', 'data-switcher="" data-ready=""'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/business-development']],
        ['verify:behavior-business-development', 'check-behavior-business-development.mjs', []],
      ],
    },
    {
      name: '(bd3) SVG removed from static business-development.html',
      mutate: (dir) => {
        const p = path.join(dir, 'business-development.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace(/<svg class="co-branches"[\s\S]*?<\/svg>/, ''), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/business-development']],
        ['verify:behavior-business-development', 'check-behavior-business-development.mjs', []],
      ],
    },
    {
      name: '(bd4) External link href changed in business-development.html',
      mutate: (dir) => {
        const p = path.join(dir, 'business-development.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replaceAll('https://rzp.io/rzp/IPZgTGU', 'https://example.com/call'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/business-development']],
      ],
    },
    {
      name: '(pd1) Personal Development heading text changed in HTML',
      mutate: (dir) => {
        const p = path.join(dir, 'personal-development.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace('Six pillars', 'Seven pillars'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/personal-development']],
        ['verify:text', 'check-text.mjs', ['/personal-development']],
      ],
    },
    {
      name: '(pd2) data-ready pre-set on switcher in static personal-development.html',
      mutate: (dir) => {
        const p = path.join(dir, 'personal-development.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace('data-switcher=""', 'data-switcher="" data-ready=""'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/personal-development']],
        ['verify:behavior-personal-development', 'check-behavior-personal-development.mjs', []],
      ],
    },
    {
      name: '(pd3) SVG removed from static personal-development.html',
      mutate: (dir) => {
        const p = path.join(dir, 'personal-development.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace(/<svg[\s\S]*?<\/svg>/, ''), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/personal-development']],
        ['verify:behavior-personal-development', 'check-behavior-personal-development.mjs', []],
      ],
    },
    {
      name: '(pd4) External link href changed in personal-development.html',
      mutate: (dir) => {
        const p = path.join(dir, 'personal-development.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replaceAll('https://rzp.io/rzp/IPZgTGU', 'https://example.com/call'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/personal-development']],
        ['verify:behavior-personal-development', 'check-behavior-personal-development.mjs', []],
      ],
    },
    {
      name: '(pl1) Platforms heading text changed in HTML',
      mutate: (dir) => {
        const p = path.join(dir, 'platforms.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace('Software built', 'Systems built'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/platforms']],
        ['verify:text', 'check-text.mjs', ['/platforms']],
      ],
    },
    {
      name: '(pl2) data-ready pre-set on switcher in static platforms.html',
      mutate: (dir) => {
        const p = path.join(dir, 'platforms.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace('data-switcher=""', 'data-switcher="" data-ready=""'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/platforms']],
        ['verify:behavior-platforms', 'check-behavior-platforms.mjs', []],
      ],
    },
    {
      name: '(pl3) SVG removed from static platforms.html',
      mutate: (dir) => {
        const p = path.join(dir, 'platforms.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace(/<svg[\s\S]*?<\/svg>/, ''), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/platforms']],
        ['verify:behavior-platforms', 'check-behavior-platforms.mjs', []],
      ],
    },
    {
      name: '(pl4) Down-arrow hash link href changed in platforms.html',
      mutate: (dir) => {
        const p = path.join(dir, 'platforms.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace('href="#marathiads"', 'href="#otherplatform"'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/platforms']],
        ['verify:behavior-platforms', 'check-behavior-platforms.mjs', []],
      ],
    },
    {
      name: '(pp1) Privacy Policy legal text changed in HTML',
      mutate: (dir) => {
        const p = path.join(dir, 'privacy-policy.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replaceAll('Your trust is our priority.', 'Your trust matters.'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/privacy-policy']],
        ['verify:text', 'check-text.mjs', ['/privacy-policy']],
      ],
    },
    {
      name: '(pp2) mailto link href changed in privacy-policy.html',
      mutate: (dir) => {
        const p = path.join(dir, 'privacy-policy.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace(/href="mailto:[^"]+"/, 'href="mailto:changed@example.com"'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/privacy-policy']],
        ['verify:behavior-privacy-policy', 'check-behavior-privacy-policy.mjs', []],
      ],
    },
    {
      name: '(ts1) Terms of Service legal text changed in HTML',
      mutate: (dir) => {
        const p = path.join(dir, 'terms-of-service.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replaceAll('Terms &amp; Conditions', 'Terms of Service'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/terms-of-service']],
        ['verify:text', 'check-text.mjs', ['/terms-of-service']],
      ],
    },
    {
      name: '(ts2) Unexpected mailto link injected in terms-of-service.html',
      mutate: (dir) => {
        const p = path.join(dir, 'terms-of-service.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace('</main>', '<a href="mailto:test@example.com">x</a></main>'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/terms-of-service']],
        ['verify:behavior-terms-of-service', 'check-behavior-terms-of-service.mjs', []],
      ],
    },
    {
      name: '(ct1) Contact heading text changed in HTML',
      mutate: (dir) => {
        const p = path.join(dir, 'contact.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replaceAll('Contact Us', 'Reach Out'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/contact']],
        ['verify:text', 'check-text.mjs', ['/contact']],
      ],
    },
    {
      name: '(ct2) #inquiry-topic unhidden in static contact.html',
      mutate: (dir) => {
        const p = path.join(dir, 'contact.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace('id="inquiry-topic" hidden=""', 'id="inquiry-topic"'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/contact']],
        ['verify:behavior-contact', 'check-behavior-contact.mjs', []],
      ],
    },
    {
      name: '(ct3) Form mailto action changed in static contact.html',
      mutate: (dir) => {
        const p = path.join(dir, 'contact.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace(/action="mailto:[^"]+"/, 'action="mailto:changed@example.com"'), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/contact']],
        ['verify:behavior-contact', 'check-behavior-contact.mjs', []],
      ],
    },
    {
      name: '(ct4) SVG removed from static contact.html',
      mutate: (dir) => {
        const p = path.join(dir, 'contact.html');
        const c = fs.readFileSync(p, 'utf8');
        fs.writeFileSync(p, c.replace(/<svg[\s\S]*?<\/svg>/, ''), 'utf8');
      },
      gates: [
        ['verify:main-html', 'check-main-html.mjs', ['/contact']],
        ['verify:behavior-contact', 'check-behavior-contact.mjs', []],
      ],
    },
    {
      name: '(ct5) mailto browser-level block removed (DISABLE_MAILTO_BLOCK=1)',
      mutate: () => {},
      env: { DISABLE_MAILTO_BLOCK: '1' },
      gates: [
        ['verify:behavior-contact', 'check-behavior-contact.mjs', []],
      ],
    },
  ];

  const filter = process.argv[2];
  const activeCases = filter ? cases.filter((c) => c.name.includes(filter)) : cases;
  for (const tc of activeCases) {
    const tmpDist = path.join(tmpBase, `dist-${results.length}`);
    const tmpOut = path.join(tmpBase, `out-${results.length}`);
    fs.cpSync(DIST_DIR, tmpDist, { recursive: true });
    fs.mkdirSync(tmpOut, { recursive: true });
    tc.mutate(tmpDist);

    const gateOutcomes = [];
    for (const [gateName, script, args] of tc.gates) {
      const r = runGate(script, args, { VERIFY_DIST_DIR: tmpDist, VERIFY_OUT_DIR: tmpOut, ...(tc.env || {}) });
      const caught = r.status !== 0;
      gateOutcomes.push({ gateName, caught, exitCode: r.status });
      console.log(`${caught ? 'CAUGHT' : 'MISSED'} | ${tc.name} | ${gateName} (exit=${r.status})`);
    }
    results.push({ name: tc.name, gateOutcomes });
  }
} finally {
  fs.rmSync(tmpBase, { recursive: true, force: true });
  console.log('Cleaned up temp dir:', !fs.existsSync(tmpBase));
}

const anyMissed = results.some((r) => r.gateOutcomes.every((g) => !g.caught));
if (anyMissed) process.exit(1);
