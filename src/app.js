import { openCamera, stopCamera, captureImage, cameraErrorMessage } from './camera.js';
import { loadCapture, saveCapture } from './capture-store.js';

const video = document.querySelector('#video');
const preview = document.querySelector('#preview');
const placeholder = document.querySelector('#placeholder');
const status = document.querySelector('#status');
const startButton = document.querySelector('#start');
const captureButton = document.querySelector('#capture');
const cancelButton = document.querySelector('#cancel');
const downloadLink = document.querySelector('#download');

let stream = null;
let previewUrl = null;
let requestVersion = 0;
let cameraOpening = false;

function renderIdle() {
  video.hidden = true;
  preview.hidden = !previewUrl;
  placeholder.hidden = Boolean(previewUrl);
  startButton.hidden = false;
  startButton.disabled = cameraOpening;
  startButton.textContent = previewUrl ? 'Hacer otra foto' : 'Activar cámara';
  captureButton.hidden = true;
  captureButton.disabled = true;
  cancelButton.hidden = true;
  downloadLink.hidden = !previewUrl;
}

function showCapture(capture) {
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
    cancelButton.disabled = false;
  }
}

startButton.addEventListener('click', startCamera);
captureButton.addEventListener('click', takePhoto);
cancelButton.addEventListener('click', () => {
  closeCamera();
  status.textContent = 'Cámara cerrada.';
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    closeCamera();
    status.textContent = 'Cámara cerrada. Puedes volver a activarla.';
  }
});
window.addEventListener('pagehide', closeCamera);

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
