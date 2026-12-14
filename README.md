# 工V龱尺ㄚ㇌7 IPTV

Reproductor web para listas propias M3U, M3U8 y TV en directo de Xtream Codes. No incluye suscripciones ni señales comerciales.

[Abre el reproductor](https://ivory37goku.github.io/ivory37-iptv/)

## Instalación
En Chrome o Edge, usa Instalar aplicación. En Safari para iPhone o iPad, usa Compartir y Añadir a pantalla de inicio. En televisores se necesita un navegador moderno compatible con HLS o MediaSource. La instalación depende del dispositivo.

## Fuentes
En Xtream Codes indica la URL base HTTPS del proveedor, incluido el puerto si procede. Solo se recuerda el servidor. La contraseña y los enlaces de Xtream se usan en memoria hasta cerrar sesión o recargar. El proveedor recibe los datos de acceso y puede registrarlos. Usa solo servidores de confianza.

Las listas M3U importadas se guardan en el almacenamiento local del navegador y pueden incluir credenciales. Evita equipos compartidos. El sitio requiere que la fuente permita CORS y HTTPS. No se usa un proxy. La aplicación recuerda sus ajustes en cada dispositivo y origen por separado.

## Desarrollo
Ejecuta npm ci y python3 build.py para generar la web en docs y el HTML portátil. Sirve docs en localhost. Los cambios en la aplicación requieren actualizar la versión de caché en sw.js.

Los componentes de terceros conservan sus licencias en los archivos de texto de este repositorio.
