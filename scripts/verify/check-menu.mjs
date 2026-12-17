import { DIST_DIR, DEPLOY_DIR, startServer, stopServer, launchBrowser, withHardTimeout } from './lib/server.mjs';

const timer = withHardTimeout(90000);
const newSrv = await startServer(DIST_DIR);
const oldSrv = await startServer(DEPLOY_DIR);
const browser = await launchBrowser();

async function runSuite(baseUrl, homePath, booksPath, label) {
  const page = await browser.newPage();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`${baseUrl}${homePath}`, { waitUntil: 'networkidle' });

  await page.click('.menu-toggle');
  const openMenu = await page.evaluate(() => ({
    menuExpanded: document.querySelector('.menu-toggle').getAttribute('aria-expanded'),
    navHidden: document.querySelector('#main-navigation').hidden,
  }));

  await page.click('button[aria-controls="about-links"]');
  const openGroup = await page.evaluate(() => ({
    groupExpanded: document.querySelector('button[aria-controls="about-links"]').getAttribute('aria-expanded'),
    subnavHidden: document.querySelector('#about-links').hidden,
  }));

  await page.keyboard.press('Escape');
  const escGroup = await page.evaluate(() => ({
    groupExpanded: document.querySelector('button[aria-controls="about-links"]').getAttribute('aria-expanded'),
    focusCtrl: document.activeElement?.getAttribute('aria-controls'),
  }));

  await page.keyboard.press('Escape');
  const escMenu = await page.evaluate(() => ({
    menuExpanded: document.querySelector('.menu-toggle').getAttribute('aria-expanded'),
    focusClass: document.activeElement?.className,
  }));

  await page.click('.menu-toggle');
  await page.mouse.click(10, 780);
  const outsideClick = await page.evaluate(() => document.querySelector('.menu-toggle').getAttribute('aria-expanded'));

  await page.click('.menu-toggle');
  await page.click('button[aria-controls="about-links"]');
  const linkSel = `#about-links a[href$="${booksPath === '/books' ? '/books' : 'books.html'}"]`;
  if (label === 'deploy') {
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle' }), page.click(linkSel)]);
  } else {
    await page.click(linkSel);
    await page.waitForTimeout(150);
  }
  const afterLinkClick = await page.evaluate(() => ({
    pathname: location.pathname,
    menuExpanded: document.querySelector('.menu-toggle').getAttribute('aria-expanded'),
    activeAriaCurrent: document.querySelector('nav a[aria-current="page"]')?.getAttribute('aria-current'),
  }));

  await page.goto(`${baseUrl}${homePath}`, { waitUntil: 'networkidle' });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.click('.menu-toggle');
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(150);
  const afterResize = await page.evaluate(() => ({
    menuExpanded: document.querySelector('.menu-toggle').getAttribute('aria-expanded'),
    navHidden: document.querySelector('#main-navigation').hidden,
  }));

  await page.close();
  return { label, openMenu, openGroup, escGroup, escMenu, outsideClick, afterLinkClick, afterResize };
}

try {
  const reactRes = await runSuite(`http://127.0.0.1:${newSrv.port}`, '/', '/books', 'React');
  const deployRes = await runSuite(`http://127.0.0.1:${oldSrv.port}`, '/', '/books.html', 'deploy');
  console.log('REACT:', JSON.stringify(reactRes));
  console.log('DEPLOY:', JSON.stringify(deployRes));
} finally {
  clearTimeout(timer);
  await browser.close();
  await stopServer(newSrv);
  await stopServer(oldSrv);
}
