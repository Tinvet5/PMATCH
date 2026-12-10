# PLUGIN MATCH v1.4.17 — Smart Search

## Objetivo
Convertir la búsqueda pública en una capa de descubrimiento rápida y tolerante a errores sin modificar el modelo de datos, Studio ni el flujo de publicación.

## Cambios
- Nuevo `smart-search.js` compartido entre Home, Catálogo y páginas de módulo.
- Sugerencias en vivo agrupadas por:
  - Plugins
  - Desarrolladores
  - Tipos
  - Subgrupos
- Resultados de plugin con miniatura y encuadre configurado desde Studio.
- Navegación completa por teclado: flechas, Enter y Escape.
- Acceso directo desde una sugerencia al módulo o filtro correspondiente.
- Historial local de hasta 6 búsquedas recientes, con control independiente para eliminarlo.
- Matching tolerante a errores tipográficos pequeños y transposiciones comunes.
- El filtro principal del catálogo usa el mismo matching inteligente, evitando resultados vacíos por errores menores.
- Los términos exactos se resaltan dentro de las tarjetas del catálogo.
- La búsqueda de Home conserva el filtrado de familias, ahora con tolerancia a errores.
- Sin cambios de esquema JSON, sin migración de módulos y sin campos nuevos en Studio.

## Compatibilidad
Todo lo incorporado entre v1.4.11 y v1.4.16 se conserva: estabilidad de preview, iconos SVG, navegación relacionada, catálogo pulido, historial de vistos y plugins guardados.
