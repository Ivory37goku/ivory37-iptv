# Aplicación de escritorio

La carpeta `app` contiene la aplicación Electron. Con Node 24, ejecuta `npm ci` en esa carpeta y, si existe, `node prepare.cjs`. Abre la aplicación con `npx electron .`. El paquete carga sus recursos incluidos mediante un protocolo local y conserva el aislamiento del proceso de interfaz.

El flujo de publicación prueba la ventana antes de construir el instalador NSIS para Windows y los paquetes DEB, RPM y AppImage. En Python, Windows mantiene su lanzador nativo. El flujo valida las sumas de los cinco formatos antes de publicar la versión estable.
