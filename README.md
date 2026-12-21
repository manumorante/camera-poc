# Camera POC

POC mínimo para capturar una imagen y disponer de ella para un análisis posterior. GitHub es la fuente de la verdad.

## Ejecutar

```sh
python3 -m http.server 8000
```

Abre http://localhost:8000. Para acceder desde un móvil, publica esta carpeta en un servidor HTTPS. Abrir el HTML como archivo o usar HTTP con la IP de tu ordenador no habilita la cámara.

## Flujo

1. Pulsa **Activar cámara** y concede permiso. Se prefiere la cámara trasera.
2. Pulsa **Capturar foto**. Se genera un JPEG y se apaga la cámara.
3. La foto aparece en pantalla y se guarda como última captura en IndexedDB, reemplazando la anterior.
4. Puedes descargarla o hacer otra foto. Al recargar se recupera la última captura guardada.

La cámara también se apaga al ocultar o abandonar la página. Los errores de permiso, dispositivo y almacenamiento se muestran en pantalla.

## Estructura

- `src/camera.js`: acceso a la cámara y conversión a JPEG.
- `src/capture-store.js`: persistencia de la última captura.
- `src/app.js`: coordinación de la interfaz.
- `index.html` y `style.css`: página estática responsive.

JavaScript nativo, sin framework, compilación ni dependencias de ejecución.

## Conectar el análisis

```js
import { loadCapture } from './src/capture-store.js';

const capture = await loadCapture();
if (capture) {
  const { file, width, height, capturedAt } = capture;
  // file es un File JPEG, listo para un analizador local o FormData.
}
```

Todavía no hay modelo de IA, backend ni envío de imágenes. Las fotos permanecen en el navegador de este dispositivo y origen; no se suben al repositorio. El almacenamiento del navegador puede borrarse y no sustituye una copia descargada. Las claves de servicios de IA deberán permanecer en un backend si se incorpora análisis remoto.

## Verificación

```sh
npm install
npx playwright install chromium
npm test
```

La prueba usa una cámara simulada: comprueba captura, JPEG descargable, parada de la cámara, persistencia tras recargar, reemplazo de la foto, cierre manual, permiso denegado y anchura móvil. Requiere Python 3 para servir la web. Falta validar la cámara física en Safari/iPhone y Android.

### Estado de validación

Sintaxis JavaScript comprobada. La prueba E2E está incluida, pero no se ha podido ejecutar en el entorno de creación por falta de un navegador funcional. Pendiente ejecutarla y validar la cámara física antes de considerar el POC verificado.
