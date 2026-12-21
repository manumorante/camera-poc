import { openCamera, stopCamera, captureImage, cameraErrorMessage } from './camera.js';
import { loadCapture, saveCapture } from './capture-store.js';
import { analyzeImage } from './analyze-image.js';
import { showWorkout } from './workout-table.js';

const ANALYSIS_TIMEOUT = 55_000;

const video = document.querySelector('#video');
const preview = document.querySelector('#preview');
const placeholder = document.querySelector('#placeholder');
const status = document.querySelector('#status');
const startButton = document.querySelector('#start');
const captureButton = document.querySelector('#capture');
const cancelButton = document.querySelector('#cancel');
const downloadLink = document.querySelector('#download');
const analysisPanel = document.querySelector('#analysis');
const analyzeButton = document.querySelector('#analyze');
const analysisStatus = document.querySelector('#analysis-status');
const analysisResult = document.querySelector('#analysis-result');

/**
 * What the page is doing. Only `idle` accepts a new photo or analysis.
 * `closing` waits for a camera that was dismissed while it was still opening.
 * @type {'restoring'|'idle'|'opening'|'closing'|'framing'|'capturing'|'saving'|'analyzing'}
 */
let mode = 'restoring';
let stream = null;
let currentCapture = null;
let analysisController = null;

/** The only place that shows, hides, enables or disables elements. */
function render() {
  const idle = mode === 'idle';
  const cameraReady = mode === 'framing' || mode === 'capturing';
  const cameraVisible = cameraReady || mode === 'opening';
  const captureVisible = Boolean(currentCapture) && !cameraVisible;

  video.hidden = !cameraVisible;
  preview.hidden = !captureVisible;
  placeholder.hidden = cameraVisible || captureVisible;

  startButton.hidden = cameraReady;
  startButton.disabled = !idle;
  startButton.textContent = currentCapture ? 'Hacer otra foto' : 'Activar cámara';
  captureButton.hidden = !cameraReady;
  captureButton.disabled = mode !== 'framing';
  cancelButton.hidden = !cameraReady;
  cancelButton.disabled = mode !== 'framing';
  downloadLink.hidden = !captureVisible;

  analysisPanel.hidden = !captureVisible;
  analysisPanel.setAttribute('aria-busy', String(mode === 'analyzing'));
  analyzeButton.disabled = !idle;
  analyzeButton.textContent = currentCapture?.workout ? 'Volver a leer la pizarra' : 'Leer pizarra';
  analysisResult.hidden = !currentCapture?.workout || mode === 'analyzing';
}

function setMode(nextMode) {
  mode = nextMode;
  render();
}

function setCapture(capture) {
  if (currentCapture) URL.revokeObjectURL(preview.src);
  currentCapture = capture;
  preview.src = URL.createObjectURL(capture.file);
  downloadLink.href = preview.src;
  downloadLink.download = capture.file.name;
  analysisStatus.textContent = '';
  if (capture.workout) showWorkout(analysisResult, capture.workout, saveWorkout);
}

/** The workout is stored with its photo, so edits survive a reload. */
async function saveWorkout() {
  try {
    await saveCapture(currentCapture);
  } catch {
    analysisStatus.textContent = 'No se pudo guardar la tabla en este navegador.';
  }
}

function closeCamera() {
  stopCamera(stream, video);
  stream = null;
  setMode(mode === 'opening' ? 'closing' : 'idle');
}

function closeActiveCamera() {
  if (!stream && mode !== 'opening') return;
  closeCamera();
  status.textContent = 'Cámara cerrada. Puedes volver a activarla.';
}

async function startCamera() {
  setMode('opening');
  status.textContent = 'Abriendo cámara…';
  try {
    const openedStream = await openCamera(video);
    if (mode === 'closing') {
      stopCamera(openedStream, video);
      setMode('idle');
      return;
    }
    stream = openedStream;
    setMode('framing');
    status.textContent = 'Encuadra la imagen y captura la foto.';
  } catch (error) {
    if (mode !== 'closing') status.textContent = cameraErrorMessage(error);
    setMode('idle');
  }
}

async function takePhoto() {
  setMode('capturing');
  try {
    const capture = await captureImage(video);
    closeCamera();
    setCapture(capture);
  } catch (error) {
    setMode(stream ? 'framing' : 'idle');
    status.textContent = cameraErrorMessage(error);
    return;
  }

  setMode('saving');
  status.textContent = 'Guardando imagen…';
  try {
    await saveCapture(currentCapture);
    status.textContent = `Imagen guardada · ${currentCapture.width} × ${currentCapture.height} · Lista para leer.`;
  } catch {
    status.textContent = 'Imagen capturada. No se pudo guardar en el navegador: descárgala para conservarla.';
  }
  setMode('idle');
}

async function analyzePhoto() {
  analysisController = new AbortController();
  const timeout = setTimeout(() => analysisController.abort(), ANALYSIS_TIMEOUT);
  analysisStatus.textContent = 'Leyendo la pizarra…';
  setMode('analyzing');

  try {
    currentCapture.workout = await analyzeImage(currentCapture.file, analysisController.signal);
    showWorkout(analysisResult, currentCapture.workout, saveWorkout);
    analysisStatus.textContent = 'Pizarra leída. Compárala con la foto y corrige lo que haga falta.';
    await saveWorkout();
  } catch (error) {
    analysisStatus.textContent = error.name === 'AbortError'
      ? 'La lectura se ha interrumpido. Puedes volver a intentarlo.'
      : error.message;
  } finally {
    clearTimeout(timeout);
    setMode('idle');
  }
}

async function restoreCapture() {
  try {
    const capture = await loadCapture();
    if (capture) {
      setCapture(capture);
      status.textContent = `Última imagen recuperada · ${capture.width} × ${capture.height}.`;
    }
  } catch {
    status.textContent = 'El almacenamiento local no está disponible. Puedes capturar y descargar la imagen.';
  }
  setMode('idle');
}

startButton.addEventListener('click', startCamera);
captureButton.addEventListener('click', takePhoto);
analyzeButton.addEventListener('click', analyzePhoto);
cancelButton.addEventListener('click', () => {
  closeCamera();
  status.textContent = 'Cámara cerrada.';
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) closeActiveCamera();
});
window.addEventListener('pagehide', () => {
  analysisController?.abort();
  closeActiveCamera();
});

render();
restoreCapture();
