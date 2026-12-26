# 工V龱尺ㄚ㇌7 IPTV 2.1.0 · edición de prueba

El paquete com.ivory37.tvapp conserva la firma de la 2.0.3 y usa el código 210. Antes de actualizar, exporta la copia cifrada de la biblioteca y guarda las listas M3U originales. La APK de prueba no se ha ejecutado en un teléfono ni en una TV. Para volver a una versión anterior, Android podría exigir desinstalar y borrar datos.

## Manejo

- Pulsa ✦ en el borde derecho. Se esconde solo a los 3 segundos y vuelve al tocar la pantalla. Puedes arrastrarlo hacia arriba o abajo. Una pulsación de más de 850 ms lo oculta hasta recrear la pantalla.
- En Inicio, el panel muestra hasta diez títulos de Seguir viendo del perfil activo, con carátulas cuando se encuentran en caché. Toca una tarjeta para preparar la búsqueda o consultar tráilers en YouTube.
- Dicta el título con Buscar por voz y pulsa la lupa antes de 90 segundos. Android gestiona el reconocimiento de voz con el servicio instalado.
- Durante la reproducción individual se muestran resolución, frecuencia de fotogramas, bitrate declarado y búfer cuando Media3 facilita los datos. PiP requiere Android 8 o posterior y permiso del sistema. El selector de orientación se aplica al vídeo en móviles. La opción de enviar pantalla abre el selector del sistema. La duplicación depende del receptor y del fabricante.
- Los perfiles de búfer se aplican al abrir otra emisión que use el control de carga personalizado. Automático usa la red móvil y la estimación de ancho de banda de Android. Original conserva los parámetros de 2.0.3.
- La prueba descarga hasta 5 MB de Cloudflare tras confirmar. La consulta de versiones accede a GitHub manualmente o al iniciar la app si has activado el aviso diario. La instalación es manual. Los temas OLED, colores y tamaño de letra se aplican al panel.
- Para pasar favoritos e historial, pulsa Transferir favoritos y progreso en el dispositivo de origen. Exporta un archivo .iv37 con contraseña de 12 caracteres o más y guárdalo en una ubicación accesible desde ambos equipos. En el otro dispositivo abre el perfil de destino con la misma cuenta IPTV, importa tu archivo y vuelve a abrir el perfil. Requiere Android 8 o posterior. El archivo puede contener enlaces privados. Conserva la contraseña aparte. La opción Continuar en otro dispositivo también permite enviar solo el título y el minuto.
- Pendientes de prueba real: arranque, navegación con mando, encuadre con cámara a cada lado, giro, reproducción prolongada, voz, PiP y transferencia entre dispositivos. No se incluyen Chromecast nativo, sincronización en segundo plano ni instalación automática de APK.

## Compilación

Este ZIP contiene el código de los cambios sobre la APK 2.0.3. El repositorio de distribución no contiene los fuentes originales de la interfaz Compose. Las clases internas y los recursos antiguos mantienen sus identificadores para conservar la compatibilidad. Quedan fuera del ZIP las credenciales, las claves de firma y los binarios.

Coloca la 2.0.3 como base.apk junto a compilar.sh. Usa Linux, Python 3, OpenJDK 21, Android SDK 35, Build Tools 35.0.0, dexlib2 2.5.2 y Guava 31.1-jre. Configura ANDROID_HOME y DEXLIB_CP. Ejecuta bash compilar.sh. Para firmar con apksigner, indica KEYSTORE con la ruta de la llave. Solo la firma original permite actualizar la instalación anterior. Cambiar de versión base exige revisar los puntos de integración.
