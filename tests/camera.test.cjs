const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { chromium } = require('playwright');

async function main() {
  const server = spawn('python3', ['-u', '-m', 'http.server', '0', '--bind', '127.0.0.1'], {
    cwd: require('node:path').resolve(__dirname, '../public'),
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let browser;
  try {
    const [output] = await once(server.stdout, 'data');
    const port = output.toString().match(/port (\d+)/)[1];
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const url = `http://127.0.0.1:${port}`;
    await page.goto(url);
    await page.locator('#start').click();
    await page.waitForFunction(() => document.querySelector('video').readyState >= 2);
    await page.evaluate(() => { window.track = document.querySelector('video').srcObject.getVideoTracks()[0]; });
    await page.locator('#capture').click();
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Imagen guardada'));
    assert.equal(await page.evaluate(() => window.track.readyState), 'ended');
    const firstCapture = await page.evaluate(async () => {
      const { loadCapture } = await import('/src/capture-store.js');
      const capture = await loadCapture();
      return { size: capture.file.size, type: capture.file.type, width: capture.width, time: capture.capturedAt };
    });
    assert(firstCapture.size > 0);
    assert(firstCapture.width >= 1280, `Resolución baja: ${firstCapture.width}`);
    assert.equal(firstCapture.type, 'image/jpeg');
    const downloadPromise = page.waitForEvent('download');
    await page.locator('#download').click();
    const download = await downloadPromise;
    assert.match(download.suggestedFilename(), /^captura-\d+\.jpg$/);
    assert.equal(await download.failure(), null);
    await page.reload();
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('recuperada'));
    assert(await page.locator('#preview').isVisible());
    let analysisRequests = 0;
    await page.route('**/api/analyze', async (route) => {
      analysisRequests += 1;
      assert.equal(route.request().headers()['content-type'], 'image/jpeg');
      await route.fulfill({ json: { text: 'Una imagen de prueba. <script>alert(1)</script>' } });
    });
    assert.equal(analysisRequests, 0);
    await page.locator('#analyze').click();
    await page.waitForFunction(() => document.querySelector('#analysis-status').textContent === 'Análisis completado.');
    assert.equal(analysisRequests, 1);
    assert.equal(await page.locator('#analysis-result').textContent(), 'Una imagen de prueba. <script>alert(1)</script>');
    assert.equal(await page.locator('#analysis-result script').count(), 0);
    await page.locator('#start').click();
    await page.waitForFunction(() => document.querySelector('video').readyState >= 2);
    await page.locator('#capture').click();
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Imagen guardada'));
    const latestTime = await page.evaluate(async () => (await (await import('/src/capture-store.js')).loadCapture()).capturedAt);
    assert.notEqual(latestTime, firstCapture.time);
    assert(await page.locator('#analysis-result').isHidden());
    let finishAnalysis;
    const analysisPending = new Promise((resolve) => { finishAnalysis = resolve; });
    await page.route('**/api/analyze', async (route) => {
      await analysisPending;
      await route.fulfill({ status: 503, json: { error: 'Servicio temporalmente no disponible.' } });
    });
    await page.locator('#analyze').click();
    assert(await page.locator('#start').isDisabled());
    assert(await page.locator('#analyze').isDisabled());
    assert.equal(await page.locator('#analysis').getAttribute('aria-busy'), 'true');
    finishAnalysis();
    await page.waitForFunction(() => document.querySelector('#analysis-status').textContent === 'Servicio temporalmente no disponible.');
    assert(await page.locator('#analyze').isEnabled());
    assert(await page.locator('#start').isEnabled());
    assert.equal(await page.locator('#analysis').getAttribute('aria-busy'), 'false');
    await page.locator('#start').click();
    await page.locator('#cancel').click();
    assert.equal(await page.evaluate(() => document.querySelector('video').srcObject), null);
    assert(await page.locator('#preview').isVisible());
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    // Leaving the page turns the camera off, even if it was still opening.
    const leaveAndReturn = () => page.evaluate(() => {
      for (const hidden of [true, false]) {
        Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
        document.dispatchEvent(new Event('visibilitychange'));
      }
    });
    await page.locator('#start').click();
    await page.locator('#capture').waitFor();
    await leaveAndReturn();
    assert.equal(await page.evaluate(() => document.querySelector('video').srcObject), null);
    assert(await page.locator('#capture').isHidden());
    assert(await page.locator('#start').isEnabled());
    await page.evaluate(() => {
      const open = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = (constraints) => new Promise((resolve) => {
        window.finishOpening = async () => {
          window.lateStream = await open(constraints);
          resolve(window.lateStream);
        };
      });
    });
    await page.locator('#start').click();
    assert(await page.locator('#start').isDisabled());
    assert(await page.locator('#preview').isHidden());
    await leaveAndReturn();
    assert(await page.locator('#preview').isVisible());
    assert(await page.locator('#start').isDisabled());
    await page.evaluate(() => window.finishOpening());
    await page.waitForFunction(() => !document.querySelector('#start').disabled);
    assert.equal(await page.evaluate(() => window.lateStream.getVideoTracks()[0].readyState), 'ended');
    assert.equal(await page.evaluate(() => document.querySelector('video').srcObject), null);
    assert.match(await page.locator('#status').textContent(), /Cámara cerrada/);
    await page.evaluate(() => {
      navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('Denied', 'NotAllowedError'); };
    });
    await page.locator('#start').click();
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Permite el acceso'));
    assert(await page.locator('#start').isEnabled());
    assert.deepEqual(errors, []);
    console.log('PASS: camera, persistence, download, analysis success/error, safe text rendering, leaving the page, mobile layout.');
  } finally {
    await browser?.close();
    server.kill();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
