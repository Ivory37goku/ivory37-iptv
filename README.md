# Ivory37 IPTV

Reproductor IPTV para Android, Windows, Linux y navegador. Conecta tus propias listas M3U o una cuenta Xtream Codes y organiza televisión en directo, películas y series desde una interfaz en español.

[![Última versión estable](https://img.shields.io/github/v/release/Ivory37goku/ivory37-iptv?label=versi%C3%B3n%20estable)](https://github.com/Ivory37goku/ivory37-iptv/releases/latest)

## Descargas actuales

<!-- inicio estable -->
**[Última versión estable · v1.0.15](https://github.com/Ivory37goku/ivory37-iptv/releases/latest)**

[APK](https://github.com/Ivory37goku/ivory37-iptv/releases/download/v1.0.15/Ivory37-IPTV-1.0.25.apk) · [EXE](https://github.com/Ivory37goku/ivory37-iptv/releases/download/v1.0.15/ivory37-iptv-1.0.15-x64.exe) · [DEB](https://github.com/Ivory37goku/ivory37-iptv/releases/download/v1.0.15/ivory37-iptv-1.0.15-x64.deb) · [RPM](https://github.com/Ivory37goku/ivory37-iptv/releases/download/v1.0.15/ivory37-iptv-1.0.15-x64.rpm) · [AppImage](https://github.com/Ivory37goku/ivory37-iptv/releases/download/v1.0.15/ivory37-iptv-1.0.15-x64.AppImage)
<!-- fin estable -->

| Plataforma | Descarga |
| --- | --- |
| Android | [APK](https://github.com/Ivory37goku/ivory37-iptv/releases/latest/download/Ivory37-IPTV-1.0.25.apk) |
| Windows x64 | [Instalador EXE](https://github.com/Ivory37goku/ivory37-iptv/releases/latest/download/ivory37-iptv-1.0.15-x64.exe) |
| Linux x64 · Debian, Ubuntu y Mint | [Paquete DEB](https://github.com/Ivory37goku/ivory37-iptv/releases/latest/download/ivory37-iptv-1.0.15-x64.deb) |
| Linux x64 · Fedora y compatibles | [Paquete RPM](https://github.com/Ivory37goku/ivory37-iptv/releases/latest/download/ivory37-iptv-1.0.15-x64.rpm) |
| Linux x64 · portátil | [AppImage](https://github.com/Ivory37goku/ivory37-iptv/releases/latest/download/ivory37-iptv-1.0.15-x64.AppImage) |
| Navegador | [Abrir reproductor web](https://ivory37goku.github.io/ivory37-iptv/) |

La aplicación Android requiere Android 7.0 o posterior. La edición de escritorio es de 64 bits. La publicación que agrupa los instaladores es v1.0.15; el paquete APK identifica su versión interna como 1.0.25. Ambos datos corresponden a los instaladores actuales de esa release.

## Funciones

- **Varias fuentes a la vez:** cuentas Xtream Codes y listas M3U por enlace o archivo, con actualización manual o automática. Si una actualización falla, se conserva el último catálogo.
- **Guía TV:** programa actual y siguiente en la lista de canales, programación por días (Xtream o XMLTV, también comprimido), avisos y repeticiones cuando el proveedor guarda archivo.
- **Películas y series:** fichas con sinopsis, reparto y títulos relacionados, continuar donde lo dejaste y paso automático al siguiente episodio.
- **Portada personal:** continuar viendo, mi selección, sugerencias calculadas en el dispositivo, añadidos recientes y últimos canales.
- **Búsqueda global** en todas las listas, tolerante a tildes y erratas, y filtros por género, año y valoración.
- **Perfiles** con favoritos, historial y carpetas propias, y **control parental** con PIN.
- **Reproductor:** barra de posición, pistas de audio y subtítulos, calidad, velocidad, ajuste de imagen, último canal, canales alternativos y multivista de 2 o 4 emisiones.
- **Mando a distancia y teclado:** navegación con flechas, cambio de canal y numeración directa.
- **Copias de seguridad** cifradas con contraseña y **diagnóstico** de cuenta, conexiones y canales.
- **Android:** compatible con Android TV, descargas para ver sin conexión, avisos con la aplicación cerrada y envío de listas desde el móvil con un código QR.
- **Escritorio:** ventana propia, apertura en VLC y descarga de películas y episodios.
- **Web** instalable como PWA. En iPhone y iPad se puede añadir a la pantalla de inicio desde Safari.

La reproducción depende del formato, los códecs del dispositivo y las restricciones del proveedor. Algunas fuentes en navegador requieren HTTPS y permisos CORS del servidor. En Android y escritorio, la conexión nativa cubre casos que el navegador bloquea.

## Primeros pasos

1. Instala y abre la aplicación de tu plataforma, o entra en el reproductor web.
2. Elige **Xtream Codes** e introduce la dirección del servidor, el usuario y la contraseña de tu proveedor, o abre **Menú › Mis listas** para añadir una lista M3U.
3. Abre una categoría y selecciona un canal, película o episodio.
4. Guarda canales en favoritos para encontrarlos rápidamente. En **Vistos recientemente** puedes volver a una reproducción anterior.

Necesitas una fuente propia y autorizada. Ivory37 IPTV no incluye canales, listas, cuentas ni contenido audiovisual.

## Privacidad y seguridad

Las credenciales se envían al servidor de IPTV que configures y la aplicación puede conservar datos de sesión y enlaces de reproducción en el dispositivo para mantener la lista y el historial. En conexiones HTTP, esos datos no van cifrados durante el transporte; usa HTTPS cuando el proveedor lo admita. En el navegador, las listas solo se guardan si marcas la opción de recordarlas. El control parental evita accesos accidentales, pero no cifra los datos. En un dispositivo compartido, cierra la sesión y borra la lista guardada antes de dejarlo.

## Verificación de descargas

La publicación estable incluye `SHA256SUMS`. Puedes contrastar la suma del instalador descargado con [el archivo publicado en el repositorio](descargas/SHA256SUMS). El [catálogo de descargas](descargas/catalogo.json) contiene los nombres y enlaces de los paquetes vigentes.

## Desarrollo

### Web y recursos portátiles

Requisitos: Node.js y Python 3.

```bash
npm ci
python3 build.py
```

El código web se reparte en `core.js` (lógica sin interfaz), `extra.js` (red, fuentes y catálogos), `library.js` (perfiles, historial, fichas y búsqueda), `guide.js` (guía y avisos), `player.js` (reproductor) y `tools.js` (menú, copias, diagnóstico y mando).

Pruebas, con [Playwright](https://playwright.dev) disponible:

```bash
node --test tests/*.test.cjs   # lógica
node tests/e2e.cjs             # recorrido completo en Chromium
node tests/android.cjs         # interfaz Android con el puente simulado
node tests/pairing.cjs         # emparejamiento por QR; requiere un JDK
```

El script prepara los recursos de `docs` y el HTML portátil. Para previsualizar la web localmente, sirve el directorio `docs` con cualquier servidor estático compatible con rutas relativas.

### Aplicación de escritorio

El proyecto Electron se encuentra en `app/`. Para preparar y abrir la aplicación en desarrollo:

```bash
cd app
npm ci
npm start
```

La configuración de empaquetado está en `app/package.json`. El flujo de publicación verifica la ventana de Electron y genera instaladores Windows NSIS y Linux AppImage, DEB y RPM. Consulta [multiplataforma/README.md](multiplataforma/README.md) para el proceso de publicación.

### Android

El código nativo está en `android/`. El script de compilación requiere el SDK de Android, Build Tools, un JDK o ECJ y una clave privada de firma. Configura `ANDROID_JAR`, `BUILD_TOOLS` e `IPTV_SIGNING_DIR`; `ECJ_JAR` es opcional si tienes un JDK. La versión sale de `AndroidManifest.xml` y el script actualiza `app/android.json` con el APK firmado. Con `IPTV_OUT=ruta.apk` genera una compilación de prueba sin tocar el repositorio. Mantén el almacén de claves fuera del repositorio.

## Licencias

node-forge (BSD-3-Clause) y qrcode-generator (MIT) se usan en el envío por QR de Android. Las licencias de bibliotecas, fuentes e iconos incluidos se encuentran junto a sus recursos en este repositorio. Las ilustraciones y sus fuentes se documentan en [`assets/characters/SOURCES.md`](assets/characters/SOURCES.md).

[Repositorio](https://github.com/Ivory37goku/ivory37-iptv) · [Última release](https://github.com/Ivory37goku/ivory37-iptv/releases/latest) · [Descargas en Creaciones](https://creaciones.widelemon6.chatgpt.site/?app=ivory37-iptv)
