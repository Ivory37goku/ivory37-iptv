# Estado del proyecto

Está en la raíz porque `docs/` se publica en GitHub Pages y se copia dentro del APK.

## Integración de funciones (rama `claude/mejoras-iptv`)

Funciones inspiradas en otra aplicación IPTV y escritas de nuevo sobre esta base web. No se copió código, marca ni imágenes.

Decisiones:
- Cada fuente se guarda en IndexedDB (`ivory-channels/lists`) con la clave `sid`. La clave `last` de 1.0.25 se migra al abrir.
- `index.html` expone `hooks`; los demás archivos los completan. El orden de carga es core, extra, library, guide, player, tools.
- Las cargas que inicia el usuario usan el puente síncrono de Android; las de segundo plano y la guía usan `netFetch`, que no bloquea la interfaz.
- Se usa el HLS nativo cuando existe. `hls.js` se activa al pedir pistas porque exige CORS.
- No hay PIN predeterminado y el PIN no se incluye en las copias.

## Pendiente para publicar
1. Compilar con la clave de firma original: `android/build.sh` genera el APK 1.0.26 y actualiza `app/android.json`.
2. Probar ese APK en un móvil y en un Android TV reales.
3. Actualizar `notes` en `app/android.json`, subir la versión de `app/package.json` y fusionar en `main`, que publica los instaladores.

Hasta el paso 1, el flujo «Comprobar APK estable» falla: compara `docs/` con el APK firmado anterior.
