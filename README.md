# 工V龱尺ㄚ㇌7 IPTV

**[Descargar la última versión estable](https://github.com/Ivory37goku/ivory37-iptv/releases/latest)** · [Todas las plataformas](https://creaciones.widelemon6.chatgpt.site/?app=ivory37-iptv)

[Descargar APK para Android](https://ivory37goku.github.io/ivory37-iptv/Ivory37-IPTV-1.0.0.apk) · Android 7 o posterior con WebView actualizado. El paquete incluye el reproductor. Para usarlo necesitas tu propia fuente HTTPS compatible con CORS.

[Abre el reproductor](https://ivory37goku.github.io/ivory37-iptv/) · [Descarga el ZIP portátil](https://ivory37goku.github.io/ivory37-iptv/Ivory37.zip) · [Descargas en Creaciones](https://creaciones.widelemon6.chatgpt.site/?app=ivory37-iptv)

Reproduce tus listas M3U y M3U8, filtra canales por categoría y guarda los favoritos con el corazón. La pantalla inicial muestra escenas de demostración. Necesitas una fuente propia para ver televisión.

![Reproductor, buscador y canales de ejemplo](capturas/iptv.jpg)

## Descargas por plataforma · 1.0.0

[APK](https://ivory37goku.github.io/ivory37-iptv/Ivory37-IPTV-1.0.0.apk) · [EXE](https://github.com/Ivory37goku/ivory37-iptv/raw/refs/heads/main/descargas/ivory37-iptv-1.0.0-x64.exe) · [DEB](https://github.com/Ivory37goku/ivory37-iptv/raw/refs/heads/main/descargas/ivory37-iptv-1.0.0-x64.deb) · [RPM](https://github.com/Ivory37goku/ivory37-iptv/raw/refs/heads/main/descargas/ivory37-iptv-1.0.0-x64.rpm) · [AppImage](https://github.com/Ivory37goku/ivory37-iptv/raw/refs/heads/main/descargas/ivory37-iptv-1.0.0-x64.AppImage) · [Web instalable](https://ivory37goku.github.io/ivory37-iptv/)

La edición local de escritorio incluye la interfaz y el reproductor. El proveedor debe permitir HTTPS, CORS y los formatos de vídeo de tu navegador.

En iPhone o iPad, abre la web en Safari y elige **Compartir → Añadir a pantalla de inicio**. En Linux x86-64, usa DEB para Debian o Ubuntu y RPM para Fedora. Para AppImage, activa el permiso de ejecución y abre el archivo. Los lanzadores portátiles de escritorio abren la aplicación en el navegador predeterminado mediante un servicio local limitado a 127.0.0.1. Necesitan un navegador moderno y, en Linux, xdg-open. Los EXE portátiles no llevan firma Authenticode.

[Sumas SHA-256 de los paquetes de esta carpeta](descargas/SHA256SUMS) · [Catálogo de versiones](descargas/catalogo.json) · [Compilación de escritorio](multiplataforma/README.md)

## Cómo empezar

| Si tienes… | Pulsa | A continuación |
| --- | --- | --- |
| Archivo M3U o M3U8 | Añadir lista | Elige el archivo y pulsa Importar |
| Enlace HTTPS | Añadir lista | Pega la dirección y da un nombre a la lista |
| Cuenta Xtream Codes | Xtream Codes | Indica el servidor la primera vez y entra con usuario y contraseña |
| ZIP portátil | Extraer todo | Abre Ivory37.html en un navegador moderno |

<img src="capturas/iptv-movil.jpg" alt="Formulario de acceso de Xtream Codes" width="300">

**Vistos recientemente** permite volver al último canal de la lista. Usa **Limpiar historial** para vaciar la fila. En personalización puedes cambiar el nombre y el logo o restaurar la marca original.

## Instalación
En Chrome o Edge, usa Instalar aplicación. En Safari para iPhone o iPad, usa Compartir y Añadir a pantalla de inicio. En televisores se necesita un navegador moderno compatible con HLS o MediaSource. La instalación depende del dispositivo.

## Fuentes
En Xtream Codes indica la URL base HTTPS del proveedor, incluido el puerto si procede. Solo se recuerda el servidor. La contraseña y los enlaces de Xtream se usan en memoria hasta cerrar sesión o recargar. El proveedor recibe los datos de acceso y puede registrarlos. Usa solo servidores de confianza.

Las listas M3U importadas se guardan en el almacenamiento local del navegador y pueden incluir credenciales. Evita equipos compartidos. El sitio requiere que la fuente permita CORS y HTTPS. No se usa un proxy. La aplicación recuerda sus ajustes en cada dispositivo y origen por separado.

## Desarrollo
Con Node.js, Python 3 y Pillow disponibles, ejecuta `npm ci` y `python3 build.py` para generar la web en docs y el HTML portátil. Sirve `docs` en localhost. Publica el contenido de `docs` en `gh-pages` junto a `Ivory37.zip`, que contiene el HTML portátil. Los cambios en la aplicación requieren actualizar la versión de caché en sw.js.

Los componentes de terceros conservan sus licencias en los archivos de texto de este repositorio.
