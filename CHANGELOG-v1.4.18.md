# PLUGIN MATCH v1.4.18 — Module Sharing

## Objetivo
Permitir compartir cualquier módulo directamente desde su página sin modificar Studio, el catálogo ni el modelo de datos.

## Cambios
- Nuevo botón `COMPARTIR` junto a Descargar y Guardar en cada módulo.
- Hoja de compartir responsive integrada con el lenguaje visual de PLUGIN MATCH.
- Uso del menú nativo del dispositivo mediante Web Share API cuando el navegador lo soporta.
- Copia directa del enlace del módulo al portapapeles con feedback `LINK COPIADO ✓`.
- Accesos directos para WhatsApp, X y Facebook.
- Código QR basado en la URL exacta del módulo actual.
- El panel se puede cerrar mediante backdrop, botón de cierre o tecla Escape.
- En móvil se presenta como bottom sheet; en escritorio como diálogo centrado.
- Sin nuevos campos de Studio, sin migración JSON y sin cambios al sistema de módulos.

## Nota sobre QR
La imagen QR se genera bajo demanda con un servicio web externo usando únicamente la URL pública del módulo. Si el servicio no está disponible, las demás opciones de compartir continúan funcionando normalmente.

## Compatibilidad
Conserva Smart Search, plugins guardados, vistos recientemente, catálogo pulido, navegación relacionada, miniaturas personalizadas, videos, iconos SVG y estabilidad de preview de v1.4.11–v1.4.17.
