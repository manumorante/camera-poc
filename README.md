# Camera POC

[Abrir la web](https://camera-poc-seven.vercel.app)

Haz una foto a la pizarra del gimnasio y pulsa **Leer pizarra** para ver el entrenamiento en una sola pantalla. Entiende ejercicios en español o inglés, completos o abreviados. GitHub es la fuente de la verdad; Vercel despliega `main` automáticamente.

## Flujo

1. Pulsa **Hacer foto**: el móvil deja elegir entre su cámara y sus fotos. En ordenador, se abre el selector de archivos.
2. La foto queda guardada en IndexedDB, a la resolución de la cámara, reemplazando la captura anterior.
3. Pulsa **Leer pizarra**: se envía una copia reducida a la función `/api/analyze`, que consulta GPT-4.1 mini mediante Vercel AI Gateway.
4. El entrenamiento ocupa la pantalla entera, pensado para dejar el móvil fijo: lo que toca ahora, lo siguiente y la ruta completa, dividida en calentamiento, fuerza y cardio (o una sola parte completa). La pantalla no se apaga si el navegador lo permite. Un circuito con rondas o tiempo cuenta como un solo paso.
5. El panel **Siguiente** muestra el próximo paso y, al tocarlo, avanza a él. La flecha de su izquierda retrocede, y tocar un paso de la ruta salta a él.
6. Al tocar el ejercicio actual se abre su ficha: posturas e instrucciones en español, texto original de la pizarra y campos para corregirlo. Las lecturas dudosas se marcan con **Revisar**. Las notas de la pizarra no se recogen.

La captura y su entrenamiento, con el avance y las correcciones, persisten al recargar. Volver a leer la pizarra reemplaza el entrenamiento. La foto se envía al proveedor únicamente al pulsar el botón. La aplicación no guarda fotos ni respuestas en el servidor ni las escribe en logs. Vercel y el proveedor aplican sus propias políticas de tratamiento de datos.

## Entreno de ejemplo

[`/?demo`](https://camera-poc-seven.vercel.app/?demo) abre una clase completa sin foto ni IA, para trabajar en la interfaz. No toca el entrenamiento guardado y empieza de cero al recargar.

## Desarrollo local

`npm start` arranca `vercel dev` en `http://localhost:3000`: genera el catálogo, sirve `public/` y ejecuta `/api/analyze` con las variables del proyecto. La primera vez pide enlazar el proyecto de Vercel. Para probar en el móvil, abre `http://<IP del ordenador>:3000` desde la misma red.

## Estructura

- `public/`: interfaz estática.
- `public/src/camera.js`: lee la foto de la cámara o de la galería.
- `public/src/capture-store.js`: última captura y su entrenamiento en IndexedDB.
- `public/src/analyze-image.js`: redimensionado y llamada al backend.
- `public/src/workout-steps.js`: divide el entrenamiento en pasos y partes.
- `public/src/workout-view.js`: pantalla del entreno: ahora, siguiente y ruta.
- `public/src/fit-exercises.js`: ajusta filas y texto al espacio disponible.
- `public/src/demo-workout.js`: entreno de ejemplo.
- `public/src/keep-awake.js`: mantiene la pantalla encendida durante el entreno.
- `public/src/dom.js`: creación de elementos.
- `public/src/match-exercise.js`: busca la figura de cada ejercicio. Si no hay una coincidencia clara, no muestra ninguna.
- `public/src/exercise-catalog.js`: carga del catálogo y miniaturas.
- `public/src/exercise-details.js`: ficha del ejercicio y correcciones.
- `scripts/build-catalog.js`: genera `public/catalog/` con las figuras y las instrucciones.
- `public/src/app.js`: coordinación de la interfaz.
- `api/analyze.js`: endpoint POST, validación y autenticación.
- `server/read-whiteboard.js`: petición a la IA y errores del proveedor.
- `server/whiteboard-prompt.js`: instrucciones y esquema para el modelo.
- `server/parse-workout.js`: validación y correcciones de la respuesta.
- `server/dose.js`: compara cantidades escritas de formas distintas.
- `server/analysis-error.js`: errores que se pueden mostrar al usuario.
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

Pruebas de navegador con cámara y respuestas de IA simuladas:

```sh
npm install
npx playwright install chromium
npm run test:e2e
```

Están en `tests/browser/`, una por comportamiento: cámara, lectura, pantalla del entreno y ficha del ejercicio. `CHROMIUM_PATH` permite usar un navegador instalado.

Evaluación de la lectura con ocho pizarras simuladas (`evals/`):

```sh
npm run eval                    # las ocho, unos 0,01 $
npm run eval -- URL 7-hybryd    # otra versión publicada, solo una pizarra
```

Usa la IA de verdad a través de la app publicada, así que gasta y no se ejecuta en GitHub. Admite 10 lecturas por minuto. Conviene pasarla antes y después de cambiar las instrucciones o el modelo. Para añadir una pizarra, guarda la foto en `evals/boards/` y lo que dice en `evals/boards.json`; el repositorio es público, así que no debe verse a nadie en la foto.

Linter y formato con [Biome](https://biomejs.dev):

```sh
npm run lint    # comprueba
npm run format  # corrige lo que puede
```

GitHub Actions ejecuta el linter y todas las pruebas en cada pull request y en cada cambio de `main`, sin llamar a la IA.

## Figuras

Exercise data by [RepDB](https://repdb.co). Las figuras y las instrucciones se usan con su [licencia gratuita](https://www.npmjs.com/package/@repdb/exercises), que exige un enlace visible y no permite redistribuir el catálogo. Por eso `public/catalog/` no se guarda en este repositorio. Los dibujos son orientativos y algunos son imprecisos.

## Límites del POC

- Copia enviada con lado máximo de 1280 px; JPEG de hasta 1,5 MB. Se conserva el original.
- Respuesta limitada a 3000 tokens; timeout del proveedor de 45 segundos; petición del navegador de 55 segundos. Sin reintentos automáticos.
- Límite básico de 10 análisis/minuto por instancia. **No es un límite global de gasto ni una protección distribuida contra abuso.** El proyecto tiene en AI Gateway un presupuesto de 1 $ al mes, configurado en Vercel y no en este repositorio. El endpoint es público: antes de ampliar su uso, añade autenticación o rate limiting distribuido.
- Errores de permisos, formato, tamaño, conexión, créditos y proveedor se muestran en pantalla. El resultado se inserta como texto, nunca como HTML.
- Las pizarras de la evaluación son simuladas. Queda validar la lectura con fotos de pizarras reales.

Documentación: [OIDC en AI Gateway](https://vercel.com/docs/ai-gateway/authentication-and-byok/oidc) · [Imágenes con Chat Completions](https://vercel.com/docs/ai-gateway/sdks-and-apis/openai-chat-completions/images).
