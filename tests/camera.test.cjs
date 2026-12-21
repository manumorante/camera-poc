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
      await route.fulfill({ json: { workout: {
        title: 'Pierna',
        notes: 'Descanso 2 min entre bloques',
        blocks: [{ name: 'Circuito', instructions: '3 rondas', exercises: [
          { name: 'Peso muerto rumano', nameEn: 'Romanian Deadlift', original: 'RDL <script>alert(1)</script>', sets: '4', reps: '10', load: '60 kg', notes: '', uncertain: true },
          { name: 'Ejercicio inventado', nameEn: 'Made Up Exercise', original: 'plancha', sets: '3', reps: '45 s', load: '', notes: 'Descanso 30 s', uncertain: false },
        ] }],
      } } });
    });
    assert.equal(analysisRequests, 0);
    await page.locator('#analyze').click();
    await page.waitForFunction(() => document.querySelector('#analysis-status').textContent.startsWith('Pizarra leída'));
    assert.equal(analysisRequests, 1);
    assert.equal(await page.locator('#analysis-result tbody tr').count(), 2);
    assert.equal(await page.locator('.original').first().textContent(), '«RDL <script>alert(1)</script>»');
    assert.equal(await page.locator('.badge:visible').count(), 1);
    assert.equal(await page.locator('.workout-notes').textContent(), 'Descanso 2 min entre bloques');
    assert.equal(await page.locator('#analysis-result script').count(), 0);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    // Known exercises have a figure with instructions; unknown ones have none.
    await page.locator('.figure:visible').first().waitFor();
    assert.equal(await page.locator('.figure:visible').count(), 1);
    await page.locator('.figure:visible').click();
    assert.equal(await page.locator('#exercise-name').textContent(), 'Peso Muerto Rumano');
    assert(await page.locator('#exercise-steps li').count() > 0);
    await page.waitForFunction(() => [...document.querySelectorAll('#exercise-images img')].every((img) => img.naturalWidth > 0));
    assert.equal(await page.locator('#exercise-images img').count(), 2);
    await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
    assert(await page.locator('#exercise').isHidden());
    await page.getByLabel('Nombre de Ejercicio inventado').fill('Plancha');
    await page.getByLabel('Nombre de Ejercicio inventado').blur();
    await page.waitForFunction(() => document.querySelectorAll('.figure:not([hidden])').length === 2);

    // Corrections clear the warning and survive a reload.
    await page.getByLabel('Reps de Peso muerto rumano').fill('12');
    await page.getByLabel('Reps de Peso muerto rumano').blur();
    assert.equal(await page.locator('.badge:visible').count(), 0);
    await page.waitForFunction(async () => {
      const { loadCapture } = await import('/src/capture-store.js');
      return (await loadCapture()).workout.blocks[0].exercises[0].reps === '12';
    });
    await page.reload();
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('recuperada'));
    assert.equal(await page.getByLabel('Reps de Peso muerto rumano').inputValue(), '12');
    if (process.env.SCREENSHOT) await page.screenshot({ path: process.env.SCREENSHOT, fullPage: true });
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
    console.log('PASS: camera, persistence, download, workout table, figures and edits, analysis error, safe text rendering, leaving the page, mobile layout.');
  } finally {
    await browser?.close();
    server.kill();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
