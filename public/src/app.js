import { analyzeImage } from './analyze-image.js';
import { readPhoto } from './camera.js';
import { loadCapture, saveCapture } from './capture-store.js';
import { keepAwake } from './keep-awake.js';
import { showWorkout } from './workout-view.js';

const ANALYSIS_TIMEOUT = 55_000;

/** With ?demo in the address, the page shows an example and never reads or replaces the saved workout. */
const isDemo = new URLSearchParams(location.search).has('demo');

const page = document.querySelector('main');
const training = document.querySelector('#training');
const trainingStatus = document.querySelector('#training-status');
const openTrainingButton = document.querySelector('#open-training');
const closeTrainingButton = document.querySelector('#close-training');
const preview = document.querySelector('#preview');
const placeholder = document.querySelector('#placeholder');
const status = document.querySelector('#status');
const startButton = document.querySelector('#start');
const photoInput = document.querySelector('#photo-input');
const downloadLink = document.querySelector('#download');
const analysisPanel = document.querySelector('#analysis');
const analyzeButton = document.querySelector('#analyze');
const analysisStatus = document.querySelector('#analysis-status');

/**
 * What the page is doing. Only `idle` accepts a new photo or analysis.
 * `training` shows the workout full screen, instead of the camera page.
 * @type {'restoring'|'idle'|'saving'|'analyzing'|'training'}
 */
let mode = 'restoring';
let currentCapture = null;
let analysisController = null;

/** The only place that shows, hides, enables or disables elements. */
function render() {
  const idle = mode === 'idle';
  const captureVisible = Boolean(currentCapture);

  page.hidden = mode === 'training';
  training.hidden = mode !== 'training';
  keepAwake(mode === 'training');

  preview.hidden = !captureVisible;
  placeholder.hidden = captureVisible;

  startButton.disabled = !idle;
  startButton.textContent = currentCapture ? 'Hacer otra foto' : 'Hacer foto';
  downloadLink.hidden = !captureVisible;

  analysisPanel.hidden = !captureVisible;
  analysisPanel.setAttribute('aria-busy', String(mode === 'analyzing'));
  analyzeButton.disabled = !idle;
  analyzeButton.textContent = currentCapture?.workout ? 'Volver a leer la pizarra' : 'Leer pizarra';
  openTrainingButton.hidden = !currentCapture?.workout;
  openTrainingButton.disabled = !idle;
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
}

/** The workout is stored with its photo, so progress and edits survive a reload. */
async function saveWorkout() {
  try {
    await saveCapture(currentCapture);
    trainingStatus.textContent = '';
  } catch {
    trainingStatus.textContent = 'No se pudo guardar en este navegador.';
  }
}

function openTraining() {
  showWorkout(currentCapture.workout, saveWorkout);
  setMode('training');
}

async function savePhoto() {
  const photo = photoInput.files[0];
  // Clearing it lets the same file be chosen again.
  photoInput.value = '';
  if (!photo) return;

  setMode('saving');
  status.textContent = 'Guardando imagen…';
  try {
    setCapture(await readPhoto(photo));
  } catch (error) {
    status.textContent = error.message;
    setMode('idle');
    return;
  }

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
    analysisStatus.textContent = '';
    openTraining();
    await saveWorkout();
  } catch (error) {
    analysisStatus.textContent =
      error.name === 'AbortError' ? 'La lectura se ha interrumpido. Puedes volver a intentarlo.' : error.message;
    setMode('idle');
  } finally {
    clearTimeout(timeout);
  }
}

async function restoreCapture() {
  try {
    const capture = await loadCapture();
    if (capture) {
      setCapture(capture);
      status.textContent = `Última imagen recuperada · ${capture.width} × ${capture.height}.`;
    }
    setMode('idle');
    if (capture?.workout) openTraining();
  } catch {
    setMode('idle');
    status.textContent = 'El almacenamiento local no está disponible. Puedes capturar y descargar la imagen.';
  }
}

async function openDemo() {
  const { DEMO_WORKOUT } = await import('./demo-workout.js');
  closeTrainingButton.textContent = 'Salir';
  showWorkout(DEMO_WORKOUT, () => {});
  setMode('training');
}

function closeTraining() {
  if (isDemo) location.assign(location.pathname);
  else setMode('idle');
}

// The hidden input lets the phone choose between its camera and its photos; a computer asks for a file.
startButton.addEventListener('click', () => photoInput.click());
photoInput.addEventListener('change', savePhoto);
analyzeButton.addEventListener('click', analyzePhoto);
openTrainingButton.addEventListener('click', openTraining);
closeTrainingButton.addEventListener('click', closeTraining);
window.addEventListener('pagehide', () => analysisController?.abort());

render();
if (isDemo) openDemo();
else restoreCapture();
