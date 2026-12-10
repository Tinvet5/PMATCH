# PLUGIN MATCH v1.4.16 — Favorites / Saved Plugins

## Nueva biblioteca local

- Añade guardado local de plugins mediante `localStorage`, sin cuenta ni backend.
- El historial de módulos vistos y los plugins guardados permanecen como estados independientes.
- Los guardados almacenan únicamente el ID del módulo y la fecha de guardado; el catálogo sigue siendo la fuente de verdad para nombre, imagen y metadatos.

## Catálogo

- Añade control de bookmark en cada tarjeta para guardar/quitar plugins sin abrir el módulo.
- Añade vista `GUARDADOS` en el explorador superior.
- Añade filtro `SOLO GUARDADOS` con contador en la barra lateral.
- Soporta enlaces directos con `plugins.html?guardados=1`.
- El estado se actualiza al volver con Back/Forward y entre pestañas mediante eventos de storage.

## Módulo

- Añade botón `GUARDAR / GUARDADO` junto a `DESCARGAR`.
- El estado se sincroniza con el catálogo y la página principal.
- Mantiene intactos hotspots, iconos SVG, vídeos, navegación anterior/siguiente y plugins relacionados.

## Home

- Nueva sección `TUS PLUGINS GUARDADOS`, oculta hasta que exista al menos un favorito.
- Muestra hasta 8 plugins guardados con el encuadre de miniatura configurado en Studio.
- Permite quitar plugins individualmente o borrar toda la biblioteca local.
- Incluye acceso directo al catálogo filtrado por guardados.

## Compatibilidad

- No modifica el esquema de módulos ni requiere migraciones.
- No añade campos obligatorios a Studio.
- Conserva las funciones de v1.4.15 y el sistema de preview estable.
