import { chromium } from 'playwright';

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--disable-dev-shm-usage']
});

try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('http://127.0.0.1:4173/versions/v1.1.html', { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForSelector('canvas', { timeout: 20000 });
  await page.locator('#play').click();
  await page.waitForFunction(() => document.querySelector('#start')?.style.display === 'none', null, { timeout: 5000 });
  await page.waitForFunction(() => document.querySelector('#stats')?.textContent.includes('FPS'), null, { timeout: 15000 });
  if (pageErrors.length) throw new Error('Browser runtime errors: ' + pageErrors.join(' | '));
  console.log('PASS: V1.1 loads, creates a WebGL canvas, starts, and updates FPS.');
} finally {
  await browser.close();
}
