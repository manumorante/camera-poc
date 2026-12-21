export async function openCamera(video) {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('La cámara necesita HTTPS o localhost y un navegador compatible.');
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    // Many browsers default to 640 × 480; "ideal" still works on lesser cameras.
    video: {
      facingMode: { ideal: 'environment' },
      width: { ideal: 1920 },
      height: { ideal: 1080 },
    },
  });

  try {
    video.srcObject = stream;
    await video.play();
    return stream;
  } catch (error) {
    stopCamera(stream, video);
    throw error;
  }
}

export function stopCamera(stream, video) {
  for (const track of stream?.getTracks() ?? []) track.stop();
  video.srcObject = null;
}

export async function captureImage(video) {
  if (!video.videoWidth || !video.videoHeight || video.readyState < 2) {
    throw new Error('Espera a que la cámara muestre la imagen.');
  }

  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext('2d').drawImage(video, 0, 0);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
  if (!blob) throw new Error('No se pudo crear la imagen. Vuelve a intentarlo.');

  const capturedAt = new Date().toISOString();
  return {
    file: new File([blob], `captura-${Date.now()}.jpg`, { type: blob.type }),
    width: canvas.width,
    height: canvas.height,
    capturedAt,
  };
}

export function cameraErrorMessage(error) {
  const messages = {
    NotAllowedError: 'Permite el acceso a la cámara en los ajustes del navegador y vuelve a intentarlo.',
    NotFoundError: 'No se ha encontrado una cámara en este dispositivo.',
    NotReadableError:
      'La cámara está ocupada o no está disponible. Ciérrala en otras aplicaciones e inténtalo de nuevo.',
  };
  return messages[error.name] ?? error.message ?? 'No se pudo abrir la cámara.';
}
