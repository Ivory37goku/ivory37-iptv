<img src="presentacion.png" width="100%" alt="工V龱尺ㄚ㇌7 · IPTV · Televisión · Películas · Series">

# IPTV

Abre tu lista M3U o conecta tu cuenta de Xtream Codes para ver televisión, películas y series. Si tu proveedor ofrece guía de programación, puedes consultar qué se emite y crear avisos.

**Necesitas una fuente propia autorizada.** La aplicación no incluye canales, credenciales ni suscripciones.

[Descargas](#descargas-actuales) · [Instalación](#instalar-o-actualizar-en-android) · [Verificación y privacidad](#verificación-y-privacidad)

**[Descargar la APK para Android](https://raw.githubusercontent.com/Ivory37goku/ivory37-iptv/main/descargas/Ivory37-IPTV-2.2.5.apk)** · [Escuchar la entrada](branding/entrada-android.wav) · [Historial de versiones](https://github.com/Ivory37goku/ivory37-iptv/releases)

## Descargas actuales

<!-- inicio estable -->
**[Última versión estable · v2.0.3](https://github.com/Ivory37goku/ivory37-iptv/releases/latest)**

[APK](https://github.com/Ivory37goku/ivory37-iptv/releases/download/v2.0.3/Ivory37-IPTV-2.0.3.apk) · [EXE](https://github.com/Ivory37goku/ivory37-iptv/releases/download/v2.0.3/ivory37-iptv-1.0.15-x64.exe) · [DEB](https://github.com/Ivory37goku/ivory37-iptv/releases/download/v2.0.3/ivory37-iptv-1.0.15-x64.deb) · [RPM](https://github.com/Ivory37goku/ivory37-iptv/releases/download/v2.0.3/ivory37-iptv-1.0.15-x64.rpm) · [AppImage](https://github.com/Ivory37goku/ivory37-iptv/releases/download/v2.0.3/ivory37-iptv-1.0.15-x64.AppImage)
<!-- fin estable -->

| Plataforma | Versión | Instalación |
| --- | --- | --- |
| Android, Android TV y TV Box | 2.2.5 | [APK universal](https://raw.githubusercontent.com/Ivory37goku/ivory37-iptv/main/descargas/Ivory37-IPTV-2.2.5.apk) · Android 6.0 o posterior |
| Windows x64 | 1.0.15 | [Instalador EXE](https://github.com/Ivory37goku/ivory37-iptv/releases/download/v2.0.3/ivory37-iptv-1.0.15-x64.exe) |
| Linux x64 | 1.0.15 | [DEB](https://github.com/Ivory37goku/ivory37-iptv/releases/download/v2.0.3/ivory37-iptv-1.0.15-x64.deb) · [RPM](https://github.com/Ivory37goku/ivory37-iptv/releases/download/v2.0.3/ivory37-iptv-1.0.15-x64.rpm) · [AppImage](https://github.com/Ivory37goku/ivory37-iptv/releases/download/v2.0.3/ivory37-iptv-1.0.15-x64.AppImage) |
| Navegador | Web | [Abrir reproductor](https://ivory37goku.github.io/ivory37-iptv/) |

## Instalar o actualizar en Android

1. Descarga el archivo APK y ábrelo desde Descargas. En Android TV puedes transferir el archivo por USB.
2. Si ya tienes la versión 2.0.3 con la misma firma, instala encima para conservar los datos. Si vienes de la edición 1.x, ambas aplicaciones pueden convivir. Guarda tus listas y comprueba la nueva edición antes de borrar la anterior. Los datos no se trasladan automáticamente.
3. En **Mis listas**, añade una lista M3U por URL o archivo, o configura Xtream Codes. En televisión también puedes usar el QR desde el móvil en una red de confianza.

## Android 2.2.5

Las nuevas copias se guardan en `Download/IVORY37` con extensión `.ivory37`. Puedes seguir restaurando copias anteriores.

El reproductor usa la pantalla completa y conserva la proporción del vídeo. Un fondo ambiental cubre el espacio restante cuando los formatos difieren.

En ✦ → Diagnóstico de listas puedes consultar las últimas respuestas HTTP. Se corrigieron rutas duplicadas en peticiones Xtream.

### Funciones desde Android 2.1.0

[Guía del panel y código de los cambios](android-2.1.0/).

## Novedades de Android 2.0.3

- **Pantalla completa.** En móviles compatibles se usa el área de la cámara al reproducir en horizontal. Si no guardaste otro formato, se aplica **Ampliar**. Puede recortar los bordes. Elige **Ajustar** para ver el encuadre completo o **Rellenar** para ocupar la pantalla estirando la imagen.
- **Portada.** La entrada, la cabecera y el icono comparten el diseño de 工V龱尺ㄚ㇌7. Puedes desactivar la entrada y su sonido en los ajustes visuales.
- **Reproducción.** Media3, pistas de audio, subtítulos, calidad y multivista según el dispositivo y la emisión.
- **Guía TV.** Programación, búsqueda, avisos y repeticiones cuando el proveedor ofrece EPG y archivo.
- **Biblioteca.** Perfiles, favoritos, historial, recomendaciones, descargas y copias cifradas. Exporta una copia fuera de la aplicación antes de desinstalar. Guarda también los archivos M3U originales.

## Verificación y privacidad

La APK usa el identificador `com.ivory37.tvapp` y el código de versión 225. Usa la firma Ivory37 de la 2.1.0 de Creaciones. La edición antigua Ivory37-Test tiene otra firma. Se verificaron la firma y los recursos del paquete. Queda pendiente la validación en dispositivos físicos. Las funciones de Android pueden diferir de las ediciones web y de escritorio.

[Sumas SHA-256 de los instaladores](descargas/SHA256SUMS). Para verificar la APK en Linux, ejecuta `sha256sum Ivory37-IPTV-2.2.5.apk`. En Windows utiliza `Get-FileHash .\Ivory37-IPTV-2.2.5.apk -Algorithm SHA256`.

Usa fuentes autorizadas y HTTPS siempre que sea posible. Las listas pueden contener credenciales. Evita publicar enlaces privados, copias de seguridad o capturas con contraseñas.

## Desarrollo y procedencia

La distribución Android 2.x es una adaptación binaria de El Burlón IPTV 0.95.0. El directorio `android/` corresponde a la edición anterior basada en WebView y no genera la APK 2.x. El repositorio conserva el historial de instaladores en [descargas](descargas/).

Para la web, ejecuta `python3 build.py` y sirve `docs/` con `python3 -m http.server 8000 --directory docs`. Para Electron, entra en `app/`, ejecuta `npm ci` y después `npm start`. Consulta la [guía de publicación](multiplataforma/README.md).

Las licencias de bibliotecas, fuentes e iconos se conservan junto a los recursos. Las [ilustraciones de la edición web](assets/characters/SOURCES.md) tienen sus propias referencias.
