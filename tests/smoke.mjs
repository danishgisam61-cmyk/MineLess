import { chromium } from 'playwright';

const browser = await chromium.launch({
  headless: true,
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--disable-dev-shm-usage'
  ]
});

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function checkNoRuntimeErrors(errors, label) {
  if (errors.length) throw new Error(label + ' browser runtime errors: ' + errors.join(' | '));
}

try {
  // Mobile landscape: verify orientation-aware controls and touch hotbar.
  const mobile = await browser.newPage({
    viewport: { width: 844, height: 390 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true
  });
  const mobileErrors = [];
  mobile.on('pageerror', error => mobileErrors.push(error.message));
  await mobile.goto('http://127.0.0.1:4173/versions/v1.4.html', {
    waitUntil: 'networkidle',
    timeout: 60000
  });
  await mobile.waitForSelector('#gameCanvas', { timeout: 20000 });
  await mobile.waitForFunction(() => window.__minelessDebug?.getWorldSize() === 80, null, { timeout: 20000 });
  await mobile.locator('#enterWorld').click();
  await mobile.waitForFunction(() => document.querySelector('#start')?.classList.contains('hidden'), null, { timeout: 5000 });
  try {
    await mobile.waitForFunction(() => document.querySelector('#stats')?.textContent.includes('FPS'), null, { timeout: 15000 });
  } catch (error) {
    const state = await mobile.evaluate(() => ({
      stats: document.querySelector('#stats')?.textContent,
      started: document.querySelector('#start')?.classList.contains('hidden'),
      debug: typeof window.__minelessDebug,
      worldSize: window.__minelessDebug?.getWorldSize?.(),
      frames: window.__minelessDebug?.getFrameTotal?.()
    }));
    throw new Error('Mobile render loop did not update FPS. State=' + JSON.stringify(state) + '; pageErrors=' + mobileErrors.join(' | ') + '; original=' + error.message);
  }

  for (const selector of ['#joystickPad', '#lookZone', '#touchActions', '#breakBtn', '#placeBtn', '#jumpBtn', '#hotbar', '[data-type="grass"]', '[data-type="dirt"]', '[data-type="stone"]', '[data-type="wood"]', '[data-type="leaves"]']) {
    const visible = await mobile.locator(selector).evaluate(el => {
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
    });
    assert(visible, 'Mobile landscape control is not visible: ' + selector);
  }
  await mobile.locator('[data-type="dirt"]').click();
  assert(await mobile.locator('[data-type="dirt"]').getAttribute('aria-pressed') === 'true', 'Touch hotbar selection failed.');
  assert(await mobile.evaluate(() => window.__minelessDebug.getVoxelCount()) > 20000, 'Expanded world voxel count is unexpectedly small.');
  await checkNoRuntimeErrors(mobileErrors, 'Mobile');
  console.log('PASS: mobile landscape world loads, expanded map builds, touch controls render, and hotbar selection works.');

  // Desktop: verify keyboard selection and that W moves forward toward -Z.
  const desktop = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const desktopErrors = [];
  desktop.on('pageerror', error => desktopErrors.push(error.message));
  await desktop.goto('http://127.0.0.1:4173/versions/v1.4.html', {
    waitUntil: 'networkidle',
    timeout: 60000
  });
  await desktop.waitForSelector('#gameCanvas', { timeout: 20000 });
  await desktop.waitForFunction(() => window.__minelessDebug?.getWorldSize() === 80, null, { timeout: 20000 });
  await desktop.locator('#enterWorld').click();
  await desktop.waitForFunction(() => document.querySelector('#start')?.classList.contains('hidden'), null, { timeout: 5000 });
  await desktop.waitForFunction(() => document.querySelector('#stats')?.textContent.includes('FPS'), null, { timeout: 15000 });

  await desktop.keyboard.down('Digit2');
  await desktop.keyboard.up('Digit2');
  assert(await desktop.locator('[data-type="dirt"]').getAttribute('aria-pressed') === 'true', 'Desktop number-key hotbar selection failed.');

  const before = await desktop.evaluate(() => window.__minelessDebug.getPlayer());
  await desktop.keyboard.down('w');
  await desktop.waitForTimeout(450);
  await desktop.keyboard.up('w');
  const after = await desktop.evaluate(() => window.__minelessDebug.getPlayer());
  assert(after.z < before.z - 0.5, 'Forward movement is reversed or not moving: before Z=' + before.z + ', after Z=' + after.z);
  assert(after.x > before.x - 0.3 && after.x < before.x + 0.3, 'Forward movement unexpectedly drifted sideways.');
  await checkNoRuntimeErrors(desktopErrors, 'Desktop');
  console.log('PASS: desktop world starts, hotbar keys work, and W moves forward along -Z.');
} finally {
  await browser.close();
}
