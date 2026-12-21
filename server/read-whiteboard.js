import { AnalysisError } from './analysis-error.js';
import { parseWorkout } from './parse-workout.js';
import { INSTRUCTIONS, WORKOUT_SCHEMA } from './whiteboard-prompt.js';

const GATEWAY_URL = 'https://ai-gateway.vercel.sh/v1/chat/completions';
const DEFAULT_MODEL = 'openai/gpt-4.1-mini';

const PROVIDER_ERRORS = {
  400: 'La IA no ha podido leer esta imagen. Prueba con otra foto.',
  401: 'Falta configurar el acceso a la IA en Vercel.',
  402: 'El servicio de IA necesita créditos o ha alcanzado su límite de gasto.',
  403: 'Vercel no ha autorizado el análisis. Revisa la activación de AI Gateway.',
  429: 'Se ha alcanzado el límite de análisis. Espera un momento y vuelve a intentarlo.',
};

function providerError(status) {
  const message = PROVIDER_ERRORS[status] || 'La IA no está disponible. Vuelve a intentarlo.';
  return new AnalysisError(message, status === 429 ? 429 : 503);
}

function requestBody(image) {
  return {
    model: process.env.AI_GATEWAY_MODEL || DEFAULT_MODEL,
    max_tokens: 3000,
    temperature: 0,
    response_format: {
      type: 'json_schema',
      json_schema: { name: 'workout', strict: true, schema: WORKOUT_SCHEMA },
    },
    messages: [
      { role: 'system', content: INSTRUCTIONS },
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Transcribe esta pizarra.' },
          { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${image.toString('base64')}` } },
        ],
      },
    ],
  };
}

/** Returns { title, blocks: [{ part, instructions, exercises }] } from a JPEG of a gym whiteboard. */
export async function readWhiteboard(image, token) {
  let response;
  try {
    response = await fetch(GATEWAY_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(45_000),
      body: JSON.stringify(requestBody(image)),
    });
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      throw new AnalysisError('La lectura está tardando demasiado. Vuelve a intentarlo.', 504);
    }
    throw new AnalysisError('No se pudo conectar con la IA. Vuelve a intentarlo.');
  }

  if (!response.ok) throw providerError(response.status);

  const result = await response.json().catch(() => null);
  return parseWorkout(result?.choices?.[0]?.message?.content);
}
