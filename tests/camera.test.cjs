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
        blocks: [{ part: 'Fuerza', instructions: '', exercises: [
          { name: 'Peso muerto rumano', nameEn: 'Romanian Deadlift', original: 'RDL <script>alert(1)</script>', sets: '4', reps: '10', load: '60 kg', uncertain: true },
          { name: 'Ejercicio inventado', nameEn: 'Made Up Exercise', original: 'plancha', sets: '3', reps: '45 s', load: '', uncertain: false },
        ] }, { part: 'Cardio', instructions: 'AMRAP 12 min', exercises: [
          { name: 'Burpees', nameEn: 'Burpee', original: '8 burpees', sets: '', reps: '8', load: '', uncertain: false },
          { name: 'Dominadas', nameEn: 'Pull Up', original: '5 pull ups', sets: '', reps: '5', load: '', uncertain: false },
        ] }],
      } } });
    });
    assert.equal(analysisRequests, 0);
    await page.locator('#analyze').click();
    await page.locator('#training').waitFor();
    assert.equal(analysisRequests, 1);
    assert(await page.locator('main').isHidden());

    // One screen shows the current step, the next one and the whole route, without the transcription.
    const now = page.locator('#now');
    const route = page.locator('#route');
    const fitsScreen = () => {
      const { scrollWidth, scrollHeight } = document.documentElement;
      const parts = [...document.querySelectorAll('#training > *, #now .exercise')].map((node) => node.getBoundingClientRect());
      const list = document.querySelector('#now .exercises');
      return list.scrollHeight <= list.clientHeight + 1 && scrollWidth <= innerWidth && scrollHeight <= innerHeight
        && parts.every(({ top, left, bottom, right }) => top >= 0 && left >= 0 && bottom <= innerHeight && right <= innerWidth);
    };
    assert.match(await now.textContent(), /Fuerza.*Peso muerto rumano.*4 × 10.*60 kg.*Revisar/);
    assert.match(await page.locator('#next-step').textContent(), /Ejercicio inventado.*3 × 45 s/);
    assert.deepEqual(await route.locator('h3').allTextContents(), ['Fuerza', 'Cardio']);
    assert.equal(await route.locator('li').count(), 3);
    assert(!(await page.locator('#training').innerText()).includes('alert(1)'));
    for (const viewport of [{ width: 844, height: 390 }, { width: 375, height: 550 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(viewport);
      await page.waitForFunction(fitsScreen, null, { timeout: 5000 })
        .catch(() => assert.fail(`No cabe en ${viewport.width} × ${viewport.height}`));
    }

    // One exercise or two look the same: only their number changes.
    const rowSizes = () => now.locator('.exercise').evaluateAll((rows) => rows.map((row) => [
      row.querySelector('.figure').offsetWidth, getComputedStyle(row.querySelector('.name')).fontSize,
    ].join()));
    const [single] = await rowSizes();
    await route.getByRole('button', { name: /Burpees/ }).click();
    assert.deepEqual(await rowSizes(), [single, single]);
    await route.getByRole('button', { name: /Peso muerto/ }).click();

    // The details hold the figure, the steps, the transcription and the corrections.
    await now.locator('.figure img').waitFor();
    await now.locator('.exercise').click();
    assert.equal(await page.locator('#exercise-original').textContent(), 'En la pizarra: «RDL <script>alert(1)</script>»');
    assert.equal(await page.locator('#exercise script').count(), 0);
    await page.waitForFunction(() => {
      const images = [...document.querySelectorAll('#exercise-images img')];
      return images.length === 2 && images.every((img) => img.naturalWidth > 0);
    });
    assert(await page.locator('#exercise-steps li').count() > 0);
    await page.getByLabel('Reps').fill('12');
    await page.getByRole('button', { name: 'Listo' }).click();
    await now.getByText('4 × 12').waitFor();
    assert.equal(await page.locator('.badge:visible').count(), 0);

    // An unknown exercise has no figure until its name is corrected.
    await page.locator('#next-step').click();
    await now.locator('.exercise').click();
    assert.equal(await page.locator('#exercise-images img').count(), 0);
    await page.getByLabel('Ejercicio', { exact: true }).fill('Plancha');
    await page.getByRole('button', { name: 'Listo' }).click();
    await now.locator('.figure img').waitFor();
    assert.equal(await route.locator('.done').count(), 1);

    // A circuit is a single step. Progress and corrections survive a reload.
    await route.getByRole('button', { name: /Burpees/ }).click();
    assert.equal(await now.locator('.exercise').count(), 2);
    assert.match(await now.textContent(), /AMRAP 12 min/);
    await page.waitForFunction(fitsScreen, null, { timeout: 5000 });
    assert(await page.locator('#next-step').isDisabled());
    await page.waitForFunction(async () => {
      const { loadCapture } = await import('/src/capture-store.js');
      return (await loadCapture()).workout.step === 2;
    });
    await page.reload();
    await page.locator('#training').waitFor();
    assert.equal(await now.locator('.exercise').count(), 2);
    assert.match(await route.textContent(), /4 × 12/);
    await page.locator('#close-training').click();
    assert(await page.locator('#preview').isVisible());
    await page.locator('#open-training').click();
    await page.locator('#close-training').click();
    if (process.env.SCREENSHOT) await page.screenshot({ path: process.env.SCREENSHOT, fullPage: true });
    await page.locator('#start').click();
    await page.waitForFunction(() => document.querySelector('video').readyState >= 2);
    await page.locator('#capture').click();
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Imagen guardada'));
    const latestTime = await page.evaluate(async () => (await (await import('/src/capture-store.js')).loadCapture()).capturedAt);
    assert.notEqual(latestTime, firstCapture.time);
    assert(await page.locator('#open-training').isHidden());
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
    console.log('PASS: camera, persistence, download, workout screen, figures, progress and edits, analysis error, safe text rendering, leaving the page, mobile layout.');
  } finally {
    await browser?.close();
    server.kill();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
