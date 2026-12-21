# Camera POC

[Abrir la web](https://camera-poc-seven.vercel.app)

Captura una foto y pulsa **Analizar foto** para obtener una descripción breve en español. GitHub es la fuente de la verdad; Vercel despliega `main` automáticamente.

## Flujo

1. Activa la cámara y concede permiso. Se prefiere la trasera, a 1920 × 1080 si está disponible.
2. Captura la foto: la cámara se apaga y el JPEG queda guardado en IndexedDB, reemplazando la captura anterior.
3. Pulsa **Analizar foto**: se envía una copia reducida a la función `/api/analyze`, que consulta GPT-4.1 mini mediante Vercel AI Gateway.
4. La descripción aparece debajo. Puedes volver a analizar, descargar el original o hacer otra foto.

La captura persiste al recargar; la descripción solo permanece durante la sesión de la página. La foto se envía al proveedor únicamente al pulsar el botón. La aplicación no guarda fotos ni respuestas en el servidor ni las escribe en logs. Vercel y el proveedor aplican sus propias políticas de tratamiento de datos.

## Estructura

- `public/`: interfaz estática.
- `public/src/camera.js`: cámara y captura JPEG.
- `public/src/capture-store.js`: última captura en IndexedDB.
- `public/src/analyze-image.js`: redimensionado y llamada al backend.
- `public/src/app.js`: coordinación de la interfaz.
- `api/analyze.js`: endpoint POST, validación y autenticación.
- `server/analyze-image.js`: llamada al modelo y errores del proveedor.
- `server/rate-limit.js`: límite básico de ráfagas por instancia.
- `tests/`: pruebas de API y navegador.

JavaScript nativo, Node.js 24 y `fetch`. Sin framework ni dependencias de ejecución. Las credenciales y los módulos del servidor quedan fuera de `public/`.

## Configuración de IA

En Vercel, la función obtiene el token OIDC de cada petición y lo utiliza en AI Gateway. No se envían credenciales al navegador. El equipo debe tener una tarjeta añadida en AI Gateway (necesaria incluso para el crédito gratuito) y crédito disponible; el código no activa pagos ni recargas.

Variables opcionales del servidor:

- `AI_GATEWAY_MODEL`: modelo con visión; por defecto `openai/gpt-4.1-mini`.
- `AI_GATEWAY_API_KEY`: alternativa a OIDC, también útil en desarrollo local.
- `VERCEL_OIDC_TOKEN`: token temporal de desarrollo obtenido con `vercel env pull`.

Configura secretos en Vercel o en un archivo `.env.local` ignorado por Git. Si cambias de proveedor, actualiza también el aviso visible sobre el envío de la foto.

## Ejecutar y probar

Solo cámara e interfaz, sin backend:

```sh
python3 -m http.server 8000 --directory public
```

Aplicación completa: usa `vercel dev` con el proyecto enlazado y las credenciales de desarrollo configuradas. En móvil se necesita HTTPS; `localhost` permite usar la cámara en desarrollo.

Pruebas del backend, sin red ni consumo de IA:

```sh
npm test
```

Prueba de navegador con cámara y respuestas de IA simuladas:

```sh
npm install
npx playwright install chromium
npm run test:e2e
```

La E2E cubre captura, descarga, parada de cámara, persistencia, sustitución de foto, análisis correcto y fallido, texto renderizado sin HTML y diseño móvil. `CHROMIUM_PATH` permite usar un navegador instalado.

GitHub Actions ejecuta ambas pruebas en cada pull request y en cada cambio de `main`, sin llamar a la IA.

## Límites del POC

- Copia enviada con lado máximo de 1280 px; JPEG de hasta 1,5 MB. Se conserva el original.
- Respuesta limitada a 350 tokens; timeout del proveedor de 25 segundos; petición del navegador de 35 segundos. Sin reintentos automáticos.
- Límite básico de 10 análisis/minuto por instancia. **No es un límite global de gasto ni una protección distribuida contra abuso.** El proyecto tiene en AI Gateway un presupuesto de 1 $ al mes, configurado en Vercel y no en este repositorio. El endpoint es público: antes de ampliar su uso, añade autenticación o rate limiting distribuido.
- Errores de permisos, formato, tamaño, conexión, créditos y proveedor se muestran en pantalla. El resultado se inserta como texto, nunca como HTML.
- Las pruebas de backend y la E2E pasan, y el análisis real responde en producción con una imagen de prueba. Queda validar Safari/iPhone y Android con cámara física.

Documentación: [OIDC en AI Gateway](https://vercel.com/docs/ai-gateway/authentication-and-byok/oidc) · [Imágenes con Chat Completions](https://vercel.com/docs/ai-gateway/sdks-and-apis/openai-chat-completions/images).
