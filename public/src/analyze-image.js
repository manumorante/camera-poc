const MAX_EDGE = 1280;
const MAX_IMAGE_BYTES = 1_500_000;

async function prepareImage(file) {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const image = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.8));
    if (!image || image.size > MAX_IMAGE_BYTES) {
      throw new Error('No se pudo preparar la imagen. Prueba con otra foto.');
    }
    return image;
  } finally {
    bitmap.close();
  }
}

/** Returns the workout read from the photo; see server/read-whiteboard.js for its shape. */
export async function analyzeImage(file, signal) {
  const image = await prepareImage(file);
  const response = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'image/jpeg' },
    body: image,
    signal,
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(result?.error || 'No se pudo analizar la foto. Vuelve a intentarlo.');
  }
  if (!Array.isArray(result?.workout?.blocks)) {
    throw new Error('La lectura llegó vacía. Vuelve a intentarlo.');
  }
  return result.workout;
}
