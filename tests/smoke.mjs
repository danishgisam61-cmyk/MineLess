import { chromium } from 'playwright';

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--disable-dev-shm-usage']
});

async function checkNoRuntimeErrors(page, errors, label) {
  if (errors.length) throw new Error(label + ' browser runtime errors: ' + errors.join(' | '));
}

try {
  // Mobile / tablet touch layout
  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true
  });
  const mobileErrors = [];
  mobile.on('pageerror', error => mobileErrors.push(error.message));
  await mobile.goto('http://127.0.0.1:4173/versions/v1.3.html', { waitUntil: 'networkidle', timeout: 60000 });
  await mobile.waitForSelector('canvas', { timeout: 20000 });
  await mobile.locator('#play').click();
  await mobile.waitForFunction(() => document.querySelector('#start')?.style.display === 'none', null, { timeout: 5000 });
  await mobile.waitForFunction(() => document.querySelector('#stats')?.textContent.includes('FPS'), null, { timeout: 15000 });

  for (const selector of ['#stick', '#look', '#jump', '#break', '#place', '#hotbar', '[data-block="grass"]', '[data-block="dirt"]', '[data-block="stone"]']) {
    const visible = await mobile.locator(selector).evaluate(el => {
      const style = getComputedStyle(el);
      return style.display !== 'none' && style.visibility !== 'hidden';
    });
    if (!visible) throw new Error('Mobile control is not visible: ' + selector);
  }
  await mobile.locator('[data-block="dirt"]').dispatchEvent('pointerdown', { pointerId: 4, pointerType: 'touch', isPrimary: true });
  await mobile.locator('#break').dispatchEvent('pointerdown', { pointerId: 2, pointerType: 'touch', isPrimary: true });
  await mobile.locator('#place').dispatchEvent('pointerdown', { pointerId: 3, pointerType: 'touch', isPrimary: true });
  await mobile.locator('#jump').dispatchEvent('pointerdown', { pointerId: 1, pointerType: 'touch', isPrimary: true });
  await checkNoRuntimeErrors(mobile, mobileErrors, 'Mobile');
  console.log('PASS: mobile world loads, renders WebGL, starts, updates FPS, and exposes touch controls.');

  // Desktop keyboard / pointer-lock layout
  const desktop = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const desktopErrors = [];
  desktop.on('pageerror', error => desktopErrors.push(error.message));
  await desktop.goto('http://127.0.0.1:4173/versions/v1.3.html', { waitUntil: 'networkidle', timeout: 60000 });
  await desktop.waitForSelector('canvas', { timeout: 20000 });
  await desktop.locator('#play').click();
  await desktop.waitForFunction(() => document.querySelector('#start')?.style.display === 'none', null, { timeout: 5000 });
  await desktop.keyboard.down('Digit2');
  await desktop.keyboard.up('Digit2');
  const dirtSelected = await desktop.locator('[data-block="dirt"]').getAttribute('aria-pressed');
  if (dirtSelected !== 'true') throw new Error('Desktop hotbar keyboard selection failed.');
  await desktop.keyboard.down('Space');
  await desktop.keyboard.up('Space');
  await desktop.keyboard.down('W');
  await desktop.waitForTimeout(150);
  await desktop.keyboard.up('W');
  await desktop.waitForFunction(() => document.querySelector('#stats')?.textContent.includes('FPS'), null, { timeout: 15000 });
  await checkNoRuntimeErrors(desktop, desktopErrors, 'Desktop');
  console.log('PASS: desktop world loads, starts, accepts WASD and Space input, and updates FPS.');
} finally {
  await browser.close();
}
