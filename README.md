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

- Inicio de sesión en Xtream Codes y carga de listas M3U.
- Catálogos separados para canales en directo, películas y series, con filtros por categoría.
- Temporadas y episodios para series compatibles con Xtream Codes.
- Favoritos e historial de reproducción reciente.
- Reproducción HLS y MPEG-TS, con intentos alternativos cuando el proveedor ofrece más de un formato.
- En Android, conexión de red y reproducción nativas para mejorar la compatibilidad con proveedores; películas o episodios no admitidos por WebView pueden abrirse en el reproductor multimedia del dispositivo.
- Pantalla completa en Android y reconexión de canales en directo después de cortes.
- Aplicaciones de escritorio con ventana propia, icono y recursos integrados.
- Web instalable como PWA. En iPhone y iPad se puede añadir a la pantalla de inicio desde Safari.

La reproducción depende del formato, los códecs del dispositivo y las restricciones del proveedor. Algunas fuentes M3U en navegador requieren HTTPS y permisos CORS del servidor. En Android y escritorio, la conexión nativa cubre casos que el navegador bloquea.

## Primeros pasos

1. Instala y abre la aplicación de tu plataforma, o entra en el reproductor web.
2. Elige **Xtream Codes** e introduce la dirección del servidor, el usuario y la contraseña que te haya proporcionado tu proveedor. También puedes cargar una lista M3U si la aplicación ofrece esa opción.
3. Abre una categoría y selecciona un canal, película o episodio.
4. Guarda canales en favoritos para encontrarlos rápidamente. En **Vistos recientemente** puedes volver a una reproducción anterior.

Necesitas una fuente propia y autorizada. Ivory37 IPTV no incluye canales, listas, cuentas ni contenido audiovisual.

## Privacidad y seguridad

Las credenciales se envían al servidor de IPTV que configures y la aplicación puede conservar datos de sesión y enlaces de reproducción en el dispositivo para mantener la lista y el historial. En conexiones HTTP, esos datos no van cifrados durante el transporte; usa HTTPS cuando el proveedor lo admita. En un dispositivo compartido, cierra la sesión y borra la lista guardada antes de dejarlo.

## Verificación de descargas

La publicación estable incluye `SHA256SUMS`. Puedes contrastar la suma del instalador descargado con [el archivo publicado en el repositorio](descargas/SHA256SUMS). El [catálogo de descargas](descargas/catalogo.json) contiene los nombres y enlaces de los paquetes vigentes.

## Desarrollo

### Web y recursos portátiles

Requisitos: Node.js y Python 3.

```bash
npm ci
python3 build.py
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

El código nativo está en `android/`. El script de compilación requiere el SDK de Android, Build Tools, ECJ y una clave privada de firma. Configura `ANDROID_JAR`, `BUILD_TOOLS`, `ECJ_JAR` e `IPTV_SIGNING_DIR` según las instrucciones del script. Mantén el almacén de claves fuera del repositorio.

## Licencias

Las licencias de bibliotecas, fuentes e iconos incluidos se encuentran junto a sus recursos en este repositorio. Las ilustraciones y sus fuentes se documentan en [`assets/characters/SOURCES.md`](assets/characters/SOURCES.md).

[Repositorio](https://github.com/Ivory37goku/ivory37-iptv) · [Última release](https://github.com/Ivory37goku/ivory37-iptv/releases/latest) · [Descargas en Creaciones](https://creaciones.widelemon6.chatgpt.site/?app=ivory37-iptv)
