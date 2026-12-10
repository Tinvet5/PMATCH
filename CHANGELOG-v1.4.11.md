# PLUGIN MATCH v1.4.11 — Preview Stability

## Objetivo
Eliminar las recargas espontáneas observadas durante la vista previa local en Home, Catálogo y Studio sin alterar el comportamiento del sitio publicado.

## Cambios
- Nuevo `preview-stability.js`, cargado al inicio de todas las páginas HTML.
- En hosts locales/privados neutraliza WebSocket y EventSource locales usados por herramientas de hot reload como Live Server/Live Preview.
- No bloquea `fetch`, imágenes, JSON, YouTube ni conexiones WebSocket remotas.
- Studio omite el diálogo nativo `beforeunload` únicamente durante vista previa local, evitando el aviso repetido “Reload site?”.
- Se mantiene la protección `beforeunload` cuando Studio se ejecuta en un host publicado/no local.
- Se incluye `START-STABLE-PREVIEW.bat` para ejecutar la web mediante `python -m http.server`, sin hot reload.

## Compatibilidad
No modifica el catálogo, los módulos publicados, los filtros, el sistema de imágenes, los hotspots ni la estructura JSON de módulos.
