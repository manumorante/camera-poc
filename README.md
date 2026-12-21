# Camera POC

[Abrir la web](https://camera-poc-seven.vercel.app)

Haz una foto a la pizarra del gimnasio y pulsa **Leer pizarra** para obtener el entrenamiento en una tabla editable. Entiende ejercicios en español o inglés, completos o abreviados. GitHub es la fuente de la verdad; Vercel despliega `main` automáticamente.

## Flujo

1. Activa la cámara y concede permiso. Se prefiere la trasera, a 1920 × 1080 si está disponible.
2. Captura la foto: la cámara se apaga y el JPEG queda guardado en IndexedDB, reemplazando la captura anterior.
3. Pulsa **Leer pizarra**: se envía una copia reducida a la función `/api/analyze`, que consulta GPT-4.1 mini mediante Vercel AI Gateway.
4. La tabla aparece debajo: ejercicio, texto original, series, repeticiones, peso y notas, agrupados por bloques. Las lecturas dudosas se marcan con **Revisar**. Todas las celdas se pueden corregir.
5. Los ejercicios reconocidos muestran una figura. Al tocarla aparecen las posturas y las instrucciones en español.

La captura y su tabla, con las correcciones, persisten al recargar. Volver a leer la pizarra reemplaza la tabla. La foto se envía al proveedor únicamente al pulsar el botón. La aplicación no guarda fotos ni respuestas en el servidor ni las escribe en logs. Vercel y el proveedor aplican sus propias políticas de tratamiento de datos.

## Estructura

- `public/`: interfaz estática.
- `public/src/camera.js`: cámara y captura JPEG.
- `public/src/capture-store.js`: última captura y su tabla en IndexedDB.
- `public/src/analyze-image.js`: redimensionado y llamada al backend.
- `public/src/workout-table.js`: tabla editable del entrenamiento.
- `public/src/match-exercise.js`: busca la figura de cada ejercicio. Si no hay una coincidencia clara, no muestra ninguna.
- `public/src/exercise-figure.js`: miniatura y ficha del ejercicio.
- `scripts/build-catalog.js`: genera `public/catalog/` con las figuras y las instrucciones.
- `public/src/app.js`: coordinación de la interfaz.
- `api/analyze.js`: endpoint POST, validación y autenticación.
- `server/read-whiteboard.js`: instrucciones y esquema para el modelo, validación de la respuesta y errores del proveedor.
- `server/rate-limit.js`: límite básico de ráfagas por instancia.
- `tests/`: pruebas de API y navegador.

JavaScript nativo, Node.js 24 y `fetch`. Sin framework. La única dependencia es el catálogo de ejercicios, que se copia al publicar. Las credenciales y los módulos del servidor quedan fuera de `public/`.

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
npm install
npm run build
python3 -m http.server 8000 --directory public
```

Aplicación completa: usa `vercel dev` con el proyecto enlazado y las credenciales de desarrollo configuradas. En móvil se necesita HTTPS; `localhost` permite usar la cámara en desarrollo.

Pruebas del backend y de la búsqueda de figuras, sin consumo de IA:

```sh
npm install
npm test
```

Prueba de navegador con cámara y respuestas de IA simuladas:

```sh
npm install
npx playwright install chromium
npm run test:e2e
```

La E2E cubre captura, descarga, parada de cámara, persistencia, sustitución de foto, lectura correcta y fallida, corrección de la tabla, texto renderizado sin HTML y diseño móvil. `CHROMIUM_PATH` permite usar un navegador instalado.

GitHub Actions ejecuta ambas pruebas en cada pull request y en cada cambio de `main`, sin llamar a la IA.

## Figuras

Exercise data by [RepDB](https://repdb.co). Las figuras y las instrucciones se usan con su [licencia gratuita](https://www.npmjs.com/package/@repdb/exercises), que exige un enlace visible y no permite redistribuir el catálogo. Por eso `public/catalog/` no se guarda en este repositorio. Los dibujos son orientativos y algunos son imprecisos.

## Límites del POC

- Copia enviada con lado máximo de 1280 px; JPEG de hasta 1,5 MB. Se conserva el original.
- Respuesta limitada a 3000 tokens; timeout del proveedor de 45 segundos; petición del navegador de 55 segundos. Sin reintentos automáticos.
- Límite básico de 10 análisis/minuto por instancia. **No es un límite global de gasto ni una protección distribuida contra abuso.** El proyecto tiene en AI Gateway un presupuesto de 1 $ al mes, configurado en Vercel y no en este repositorio. El endpoint es público: antes de ampliar su uso, añade autenticación o rate limiting distribuido.
- Errores de permisos, formato, tamaño, conexión, créditos y proveedor se muestran en pantalla. El resultado se inserta como texto, nunca como HTML.
- Las pruebas de backend y la E2E pasan, pero usan respuestas simuladas. Queda validar la lectura con fotos de pizarras reales.

Documentación: [OIDC en AI Gateway](https://vercel.com/docs/ai-gateway/authentication-and-byok/oidc) · [Imágenes con Chat Completions](https://vercel.com/docs/ai-gateway/sdks-and-apis/openai-chat-completions/images).
