# 工V龱尺ㄚ㇌7 IPTV

<!-- inicio estable -->
**[Última versión estable · v1.0.10](https://github.com/Ivory37goku/ivory37-iptv/releases/latest)**

[APK](https://github.com/Ivory37goku/ivory37-iptv/releases/download/v1.0.10/Ivory37-IPTV-1.0.10.apk) · [EXE](https://github.com/Ivory37goku/ivory37-iptv/releases/download/v1.0.10/ivory37-iptv-1.0.10-x64.exe) · [DEB](https://github.com/Ivory37goku/ivory37-iptv/releases/download/v1.0.10/ivory37-iptv-1.0.10-x64.deb) · [RPM](https://github.com/Ivory37goku/ivory37-iptv/releases/download/v1.0.10/ivory37-iptv-1.0.10-x64.rpm) · [AppImage](https://github.com/Ivory37goku/ivory37-iptv/releases/download/v1.0.10/ivory37-iptv-1.0.10-x64.AppImage)
<!-- fin estable -->

En Windows y Linux, la aplicación se abre en su propia ventana con la interfaz incluida. Elige EXE para Windows x64. Para Linux x64 tienes DEB, RPM y AppImage.

![Aplicación de escritorio](capturas/escritorio.png)



[Descargar APK para Android](https://github.com/Ivory37goku/ivory37-iptv/releases/download/v1.0.10/Ivory37-IPTV-1.0.10.apk) · Android 7 o posterior con WebView actualizado. La APK 1.0.10 usa cuentas Xtream Codes como único método para cargar canales. Muestra un diagnóstico de reproducción debajo del reproductor e identifica HLS incluso cuando el servidor entrega flujos con dirección `.ts`.

[Abre el reproductor](https://ivory37goku.github.io/ivory37-iptv/) · [Descarga el ZIP portátil](https://ivory37goku.github.io/ivory37-iptv/Ivory37.zip) · [Descargas en Creaciones](https://creaciones.widelemon6.chatgpt.site/?app=ivory37-iptv)

Conecta una cuenta Xtream Codes, filtra canales por categoría y guarda los favoritos con el corazón. La pantalla inicial muestra escenas de demostración. Necesitas una fuente propia para ver televisión.



## Descargas por plataforma · 1.0.10

[Web instalable](https://ivory37goku.github.io/ivory37-iptv/)

La APK y los cuatro formatos de escritorio incluyen el mismo icono, reproductor HLS y soporte MPEG-TS. En Android el acceso Xtream usa la conexión nativa de la aplicación para evitar que WebView las bloquee por CORS. La reproducción depende de los códecs del equipo. El botón VLC permite abrir el canal en VLC si lo tienes instalado.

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
