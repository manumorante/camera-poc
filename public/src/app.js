import { openCamera, stopCamera, captureImage, cameraErrorMessage } from './camera.js';
import { loadCapture, saveCapture } from './capture-store.js';
import { analyzeImage } from './analyze-image.js';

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

let stream = null;
let previewUrl = null;
let requestVersion = 0;
let cameraOpening = false;
let currentCapture = null;
let analysisController = null;

function renderIdle() {
  video.hidden = true;
  preview.hidden = !previewUrl;
  placeholder.hidden = Boolean(previewUrl);
  startButton.hidden = false;
  startButton.disabled = cameraOpening || Boolean(analysisController);
  startButton.textContent = previewUrl ? 'Hacer otra foto' : 'Activar cámara';
  captureButton.hidden = true;
  captureButton.disabled = true;
  cancelButton.hidden = true;
  downloadLink.hidden = !previewUrl;
  analysisPanel.hidden = !currentCapture;
  analyzeButton.disabled = cameraOpening || Boolean(analysisController);
}

function showCapture(capture) {
  currentCapture = capture;
  analysisResult.textContent = '';
  analysisResult.hidden = true;
  analysisStatus.textContent = '';
  analyzeButton.textContent = 'Analizar foto';
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = URL.createObjectURL(capture.file);
  preview.src = previewUrl;
  downloadLink.href = previewUrl;
  downloadLink.download = capture.file.name;
  renderIdle();
}

function closeCamera() {
  requestVersion += 1;
  stopCamera(stream, video);
  stream = null;
  renderIdle();
}

async function startCamera() {
  const version = ++requestVersion;
  cameraOpening = true;
  startButton.disabled = true;
  status.textContent = 'Abriendo cámara…';
  video.hidden = false;
  preview.hidden = true;
  placeholder.hidden = true;
  downloadLink.hidden = true;
  analysisPanel.hidden = true;
  try {
    const openedStream = await openCamera(video);
    if (version !== requestVersion || document.hidden) {
      stopCamera(openedStream, video);
      return;
    }
    stream = openedStream;
    startButton.hidden = true;
    captureButton.hidden = false;
    captureButton.disabled = false;
    cancelButton.hidden = false;
    status.textContent = 'Encuadra la imagen y captura la foto.';
  } catch (error) {
    if (version !== requestVersion) return;
    renderIdle();
    status.textContent = cameraErrorMessage(error);
  } finally {
    cameraOpening = false;
    startButton.disabled = false;
    analyzeButton.disabled = Boolean(analysisController);
  }
}

async function takePhoto() {
  captureButton.disabled = true;
  cancelButton.disabled = true;
  try {
    const capture = await captureImage(video);
    closeCamera();
    showCapture(capture);
    startButton.disabled = true;
    analyzeButton.disabled = true;
    status.textContent = 'Guardando imagen…';
    try {
      await saveCapture(capture);
      status.textContent = `Imagen guardada · ${capture.width} × ${capture.height} · Lista para analizar.`;
    } catch {
      status.textContent = 'Imagen capturada. No se pudo guardar en el navegador: descárgala para conservarla.';
    }
  } catch (error) {
    status.textContent = cameraErrorMessage(error);
    captureButton.disabled = false;
  } finally {
    startButton.disabled = false;
    analyzeButton.disabled = false;
    cancelButton.disabled = false;
  }
}

async function analyzePhoto() {
  if (!currentCapture || analysisController) return;
  analysisController = new AbortController();
  const timeout = setTimeout(() => analysisController?.abort(), 35_000);
  startButton.disabled = true;
  analyzeButton.disabled = true;
  analysisPanel.setAttribute('aria-busy', 'true');
  analysisResult.hidden = true;
  analysisStatus.textContent = 'Analizando la foto…';

  try {
    const text = await analyzeImage(currentCapture.file, analysisController.signal);
    analysisResult.textContent = text;
    analysisResult.hidden = false;
    analysisStatus.textContent = 'Análisis completado.';
    analyzeButton.textContent = 'Volver a analizar';
  } catch (error) {
    analysisStatus.textContent = error.name === 'AbortError'
      ? 'El análisis se ha interrumpido. Puedes volver a intentarlo.'
      : error.message;
  } finally {
    clearTimeout(timeout);
    analysisController = null;
    analysisPanel.setAttribute('aria-busy', 'false');
    startButton.disabled = false;
    analyzeButton.disabled = false;
  }
}

startButton.addEventListener('click', startCamera);
captureButton.addEventListener('click', takePhoto);
analyzeButton.addEventListener('click', analyzePhoto);
cancelButton.addEventListener('click', () => {
  closeCamera();
  status.textContent = 'Cámara cerrada.';
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && (stream || cameraOpening)) {
    closeCamera();
    status.textContent = 'Cámara cerrada. Puedes volver a activarla.';
  }
});
window.addEventListener('pagehide', () => {
  analysisController?.abort();
  closeCamera();
});

async function restoreCapture() {
  startButton.disabled = true;
  try {
    const capture = await loadCapture();
    if (capture) {
      showCapture(capture);
      status.textContent = `Última imagen recuperada · ${capture.width} × ${capture.height}.`;
    }
  } catch {
    status.textContent = 'El almacenamiento local no está disponible. Puedes capturar y descargar la imagen.';
  } finally {
    startButton.disabled = false;
  }
}

restoreCapture();
