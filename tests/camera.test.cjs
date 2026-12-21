const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { chromium } = require('playwright');

async function main() {
  const server = spawn('python3', ['-u', '-m', 'http.server', '0', '--bind', '127.0.0.1'], {
    cwd: require('node:path').resolve(__dirname, '..'),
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
    assert(firstCapture.width > 0);
    assert.equal(firstCapture.type, 'image/jpeg');
    const downloadPromise = page.waitForEvent('download');
    await page.locator('#download').click();
    const download = await downloadPromise;
    assert.match(download.suggestedFilename(), /^captura-\d+\.jpg$/);
    assert.equal(await download.failure(), null);
    await page.reload();
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('recuperada'));
    assert(await page.locator('#preview').isVisible());
    await page.locator('#start').click();
    await page.waitForFunction(() => document.querySelector('video').readyState >= 2);
    await page.locator('#capture').click();
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Imagen guardada'));
    const latestTime = await page.evaluate(async () => (await (await import('/src/capture-store.js')).loadCapture()).capturedAt);
    assert.notEqual(latestTime, firstCapture.time);
    await page.locator('#start').click();
    await page.locator('#cancel').click();
    assert.equal(await page.evaluate(() => document.querySelector('video').srcObject), null);
    assert(await page.locator('#preview').isVisible());
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.evaluate(() => {
      navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('Denied', 'NotAllowedError'); };
    });
    await page.locator('#start').click();
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Permite el acceso'));
    assert(await page.locator('#start').isEnabled());
    assert.deepEqual(errors, []);
    console.log('PASS: capture, download, camera stop, persistence, replacement, cancel, mobile layout, denied permission.');
  } finally {
    await browser?.close();
    server.kill();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
