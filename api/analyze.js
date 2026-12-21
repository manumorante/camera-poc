import { AnalysisError } from '../server/analysis-error.js';
import { createRateLimiter } from '../server/rate-limit.js';
import { readWhiteboard } from '../server/read-whiteboard.js';

const MAX_IMAGE_BYTES = 1_500_000;
const allowRequest = createRateLimiter();

function json(body, status = 200, headers = {}) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

async function readImage(request) {
  if (request.headers.get('content-type')?.split(';')[0] !== 'image/jpeg') {
    throw new AnalysisError('Envía una imagen JPEG.', 415);
  }
  if (Number(request.headers.get('content-length')) > MAX_IMAGE_BYTES) {
    throw new AnalysisError('La imagen es demasiado grande. Prueba con otra foto.', 413);
  }

  const reader = request.body?.getReader();
  if (!reader) throw new AnalysisError('Falta la imagen.', 400);
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_IMAGE_BYTES) {
        await reader.cancel();
        throw new AnalysisError('La imagen es demasiado grande. Prueba con otra foto.', 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const image = Buffer.concat(chunks);
  if (image.length < 4 || image[0] !== 0xff || image[1] !== 0xd8 || image[2] !== 0xff) {
    throw new AnalysisError('La imagen recibida no es un JPEG válido.', 400);
  }
  return image;
}

export default {
  async fetch(request) {
    if (request.method !== 'POST') {
      return json({ error: 'Utiliza POST para analizar una foto.' }, 405, { Allow: 'POST' });
    }
    if (request.headers.get('sec-fetch-site') === 'cross-site') {
      return json({ error: 'Abre la web para analizar la foto.' }, 403);
    }

    try {
      const image = await readImage(request);
      // Read the current invocation token; never cache it between requests.
      const token =
        process.env.AI_GATEWAY_API_KEY || request.headers.get('x-vercel-oidc-token') || process.env.VERCEL_OIDC_TOKEN;
      if (!token) {
        return json({ error: 'Falta configurar el acceso a la IA en Vercel.' }, 503);
      }
      if (!allowRequest()) {
        return json({ error: 'Espera un minuto antes de analizar más fotos.' }, 429, { 'Retry-After': '60' });
      }
      return json({ workout: await readWhiteboard(image, token) });
    } catch (error) {
      if (error instanceof AnalysisError) return json({ error: error.message }, error.status);
      return json({ error: 'No se pudo analizar la foto. Vuelve a intentarlo.' }, 500);
    }
  },
};
