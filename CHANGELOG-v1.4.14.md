# PLUGIN MATCH v1.4.14 — Catalogue Card Polish + Smart Badges

## Catálogo
- Rework visual no destructivo de las tarjetas públicas.
- Badges inteligentes generados a partir de campos que ya existen en cada módulo:
  - `GRATIS` cuando el módulo se identifica como gratuito.
  - `RECOMENDADO` cuando la valoración editorial es 4.5 o superior.
  - `INTERACTIVO` cuando existen controles/hotspots configurados.
  - `VIDEO` cuando el módulo tiene videos asociados.
- Máximo de tres badges por tarjeta para evitar saturación.
- Indicador compacto de cantidad de controles y videos.
- Valoración editorial visible cuando está disponible.
- Nuevo cue visual de apertura y microinteracciones de hover.

## Filtros
- Los filtros activos ahora también aparecen de forma persistente en escritorio.
- Cada chip puede eliminarse individualmente.
- Se añade `LIMPIAR TODO` para restablecer búsqueda y filtros de una vez.
- El comportamiento móvil existente se conserva.

## Compatibilidad
- No se añaden campos obligatorios.
- No hay migración de JSON ni de IndexedDB.
- Studio, navegación anterior/siguiente, relacionados, iconos de tarjetas, thumbnail framing y preview stability se conservan sin cambios funcionales.
