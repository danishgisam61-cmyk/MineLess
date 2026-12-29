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

async function waitForFrames(page, label) {
  try {
    await page.waitForFunction(() => window.__minelessDebug?.getFrameTotal?.() >= 8, null, { timeout: 20000 });
  } catch (error) {
    const state = await page.evaluate(() => ({
      stats: document.querySelector('#stats')?.textContent,
      debug: typeof window.__minelessDebug,
      worldSize: window.__minelessDebug?.getWorldSize?.(),
      frames: window.__minelessDebug?.getFrameTotal?.(),
      pageTitle: document.title
    }));
    throw new Error(label + ' render loop did not advance: ' + JSON.stringify(state) + '; ' + error.message);
  }
}

async function checkNoRuntimeErrors(errors, label) {
  if (errors.length) throw new Error(label + ' browser runtime errors: ' + errors.join(' | '));
}

try {
  // Mobile landscape: main menu, settings, panorama, and touch controls.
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
  await mobile.waitForFunction(() => window.__minelessDebug?.getWorldSize() === 128, null, { timeout: 20000 });
  await waitForFrames(mobile, 'Mobile');
  assert(await mobile.locator('#start').isVisible(), 'Main menu is not visible on initial load.');
  const orbitBefore = await mobile.evaluate(() => window.__minelessDebug.getMenuOrbitAngle());
  await mobile.waitForTimeout(400);
  const orbitAfter = await mobile.evaluate(() => window.__minelessDebug.getMenuOrbitAngle());
  assert(orbitAfter > orbitBefore, 'Live voxel panorama camera is not orbiting.');

  await mobile.locator('#openSettings').click();
  assert(await mobile.locator('#settingsOverlay').isVisible(), 'Settings overlay did not open.');
  await mobile.locator('#renderDistanceSlider').evaluate(el => {
    el.value = '3';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  assert(await mobile.evaluate(() => window.__minelessDebug.getRenderDistanceChunks()) === 3, 'Render distance setting did not update.');
  await mobile.locator('#mouseSensitivitySlider').evaluate(el => {
    el.value = '1.4';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  assert(Math.abs(await mobile.evaluate(() => window.__minelessDebug.getMouseSensitivity()) - 1.4) < 0.01, 'Mouse sensitivity setting did not update.');
  await mobile.locator('#closeSettings').click();
  await mobile.locator('#enterWorld').click();
  await mobile.waitForFunction(() => window.__minelessDebug?.isStarted() === true, null, { timeout: 5000 });
  await waitForFrames(mobile, 'Mobile gameplay');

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
  console.log('PASS: mobile menu panorama, settings, expanded voxel world, and landscape controls work.');

  // Desktop: movement direction, mouse lock, pause/resume, and back-to-menu.
  const desktop = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const desktopErrors = [];
  desktop.on('pageerror', error => desktopErrors.push(error.message));
  await desktop.goto('http://127.0.0.1:4173/versions/v1.4.html', {
    waitUntil: 'networkidle',
    timeout: 60000
  });
  await desktop.waitForSelector('#gameCanvas', { timeout: 20000 });
  await desktop.waitForFunction(() => window.__minelessDebug?.getWorldSize() === 128, null, { timeout: 20000 });
  await waitForFrames(desktop, 'Desktop menu');
  await desktop.locator('#enterWorld').click();
  await desktop.waitForFunction(() => window.__minelessDebug?.isStarted() === true, null, { timeout: 5000 });
  await waitForFrames(desktop, 'Desktop gameplay');

  await desktop.keyboard.down('Digit2');
  await desktop.keyboard.up('Digit2');
  assert(await desktop.locator('[data-type="dirt"]').getAttribute('aria-pressed') === 'true', 'Desktop number-key hotbar selection failed.');

  const before = await desktop.evaluate(() => window.__minelessDebug.getPlayer());
  await desktop.keyboard.down('w');
  await desktop.waitForTimeout(1000);
  await desktop.keyboard.up('w');
  const after = await desktop.evaluate(() => window.__minelessDebug.getPlayer());
  assert(after.z < before.z - 0.15, 'Forward movement is reversed or not moving: before Z=' + before.z + ', after Z=' + after.z);
  assert(after.x > before.x - 0.3 && after.x < before.x + 0.3, 'Forward movement unexpectedly drifted sideways.');

  await desktop.keyboard.press('Escape');
  await desktop.waitForFunction(() => window.__minelessDebug?.isPaused() === true, null, { timeout: 5000 });
  assert(await desktop.locator('#pauseMenu').isVisible(), 'Pause menu did not open after Escape.');
  // Resume requests pointer lock, which can steal the browser automation click.
  // Dispatch the same button click in-page so the test measures game state reliably.
  await desktop.locator('#resumeGame').evaluate(button => button.click());
  await desktop.waitForFunction(() => window.__minelessDebug?.isPaused() === false, null, { timeout: 5000 });

  await desktop.keyboard.press('Escape');
  await desktop.waitForFunction(() => window.__minelessDebug?.isPaused() === true, null, { timeout: 5000 });
  // The pause overlay may still intercept pointer input during its hide transition.
  // Trigger the actual button handler directly; the following state assertion verifies it worked.
  await desktop.locator('#backToMenu').evaluate(button => button.click());
  await desktop.waitForFunction(() => window.__minelessDebug?.isStarted() === false, null, { timeout: 5000 });
  assert(await desktop.locator('#start').isVisible(), 'Back to Menu did not return to the main menu.');
  await checkNoRuntimeErrors(desktopErrors, 'Desktop');
  console.log('PASS: desktop forward movement, pause/resume, and back-to-menu flow work.');
} finally {
  await browser.close();
}
