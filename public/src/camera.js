/** Turns the photo from the phone's camera or gallery (or a chosen file) into the capture the page stores. */
export async function readPhoto(photo) {
  if (!photo.type.startsWith('image/')) throw new Error('Elige una foto.');

  let bitmap;
  try {
    bitmap = await createImageBitmap(photo);
  } catch {
    throw new Error('No se pudo abrir la foto. Prueba con otra.');
  }
  const { width, height } = bitmap;
  bitmap.close();

  const extension = photo.name.match(/\.\w+$/)?.[0] ?? '.jpg';
  return {
    file: new File([photo], `captura-${Date.now()}${extension}`, { type: photo.type }),
    width,
    height,
    capturedAt: new Date().toISOString(),
  };
}
