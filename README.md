# 工V龱尺ㄚ㇌7 IPTV

<!-- inicio estable -->
**[Última versión estable · v1.0.15](https://github.com/Ivory37goku/ivory37-iptv/releases/latest)**

[APK](https://github.com/Ivory37goku/ivory37-iptv/releases/download/v1.0.15/Ivory37-IPTV-1.0.25.apk) · [EXE](https://github.com/Ivory37goku/ivory37-iptv/releases/download/v1.0.15/ivory37-iptv-1.0.15-x64.exe) · [DEB](https://github.com/Ivory37goku/ivory37-iptv/releases/download/v1.0.15/ivory37-iptv-1.0.15-x64.deb) · [RPM](https://github.com/Ivory37goku/ivory37-iptv/releases/download/v1.0.15/ivory37-iptv-1.0.15-x64.rpm) · [AppImage](https://github.com/Ivory37goku/ivory37-iptv/releases/download/v1.0.15/ivory37-iptv-1.0.15-x64.AppImage)
<!-- fin estable -->

En Windows y Linux, la aplicación se abre en su propia ventana con la interfaz incluida. Elige EXE para Windows x64. Para Linux x64 tienes DEB, RPM y AppImage.

![Aplicación de escritorio](capturas/escritorio.png)



[APK · v1.0.15](https://github.com/Ivory37goku/ivory37-iptv/releases/download/v1.0.15/Ivory37-IPTV-1.0.25.apk) · Android 7 o posterior con WebView actualizado. Xtream Codes organiza el catálogo en televisión en vivo, películas y series; las series incluyen temporadas y episodios.

[Abre el reproductor](https://ivory37goku.github.io/ivory37-iptv/) · [Descarga el ZIP portátil](https://ivory37goku.github.io/ivory37-iptv/Ivory37.zip) · [Descargas en Creaciones](https://creaciones.widelemon6.chatgpt.site/?app=ivory37-iptv)

Conecta una cuenta Xtream Codes para cargar televisión en vivo, películas y series. Filtra cada catálogo por categoría y guarda favoritos. Las tarjetas de inicio muestran imágenes distintas de Goku, Vegeta y Gohan. Si la app encuentra una caché anterior sin películas/series, al tocar esa sección te pide reconectar Xtream para actualizarla. Android prueba el catálogo global, luego categorías y, si falta VOD, recupera películas/episodios desde M3U Plus. Las referencias de las imágenes están documentadas en [assets/characters/SOURCES.md](assets/characters/SOURCES.md). Necesitas una fuente propia y autorizada para reproducir contenido.



## Descargas por plataforma · 1.0.15

[Web instalable](https://ivory37goku.github.io/ivory37-iptv/)

La APK y los cuatro formatos de escritorio incluyen el mismo icono, reproductor HLS y soporte MPEG-TS. En Android, Xtream y los streams usan la conexión nativa para evitar los bloqueos CORS; la conexión no tiene timeout de lectura, la pantalla permanece activa y el canal en vivo se reconecta tras cortes hasta que pulses pausa o cambies de canal. Si un canal Xtream falla en MPEG-TS, el reproductor prueba también su dirección HLS; Android usa reproducción HLS nativa cuando está disponible. Para películas y episodios que WebView no admite, intenta abrir el archivo con el reproductor multimedia nativo de Android. La pantalla completa nativa oculta las barras del sistema y las muestra brevemente al tocar la pantalla. Las tarjetas de inicio muestran solo las ilustraciones de Goku, Vegeta y Gohan. La lista inicial ya no muestra canales de demostración. La reproducción depende de los códecs del dispositivo. Puedes abrir streams compatibles con VLC si lo tienes instalado.

En iPhone o iPad, abre la web en Safari y elige **Compartir → Añadir a pantalla de inicio**. En Linux x86-64, usa DEB para Debian o Ubuntu y RPM para Fedora. Para AppImage, activa el permiso de ejecución y abre el archivo.

[Sumas SHA-256 de los paquetes publicados](descargas/SHA256SUMS) · [Catálogo de versiones](descargas/catalogo.json) · [Compilación de escritorio](multiplataforma/README.md)

## Cómo empezar

| Si tienes… | Pulsa | A continuación |
| --- | --- | --- |
| Cuenta Xtream Codes | Xtream Codes | Indica el servidor la primera vez y entra con usuario y contraseña |
| ZIP portátil | Extraer todo | Abre Ivory37.html en un navegador moderno |

<img src="capturas/xtream-android.png" alt="Formulario de acceso de Xtream Codes" width="300">

**Vistos recientemente** permite volver al último canal de la lista. Usa **Limpiar historial** para vaciar la fila. En personalización puedes cambiar el nombre y el logo o restaurar la marca original.

## Instalación y privacidad

En Android instala la APK. Las versiones nuevas conservan la firma de la aplicación para actualizarla. En Windows ejecuta el instalador y abre Ivory37 IPTV desde Inicio. En Linux, instala el paquete de tu distribución o da permiso de ejecución al AppImage.

En Xtream indica la dirección del servidor con el puerto la primera vez. Usa HTTPS siempre que puedas. Con HTTP el tráfico y las claves viajan sin cifrar. El proveedor recibe los datos de acceso. La caché de canales puede guardar enlaces con credenciales en el dispositivo. Para borrar la caché de Xtream selecciona la lista, pulsa **Cerrar sesión** y confirma. Evita guardar cuentas en dispositivos compartidos.

La versión web opcional requiere HTTPS y que el proveedor permita CORS. Para iPhone y iPad se ofrece la instalación desde Safari.

## Desarrollo

Ejecuta `npm ci` y `python3 build.py` desde la raíz para generar los recursos compartidos de `docs` y el HTML portátil. Los iconos están en `branding`. Consulta [las instrucciones de escritorio](multiplataforma/README.md). En Android, ejecuta `android/build.sh` con ANDROID_JAR, BUILD_TOOLS y ECJ_JAR configurados y tu almacén privado en IPTV_SIGNING_DIR. Conserva las claves de firma fuera del repositorio.

La prueba de escritorio usa un proveedor simulado de ocho categorías, comprueba el acceso a un segmento HLS y verifica el borrado de la sesión. GitHub comprueba la firma de la APK y contrasta sus recursos con los de escritorio.

Los componentes de terceros conservan sus licencias en los archivos de texto de este repositorio.
