# PLUGIN MATCH v1.4.13 — Related Plugins + Previous / Next Navigation

## Objetivo
Conectar mejor los módulos entre sí sin modificar Studio, el modelo de datos ni el flujo de publicación.

## Cambios
- Nueva navegación **Anterior / Siguiente** en la parte superior de cada módulo.
- El orden sigue el catálogo público estable (familia + nombre), por lo que la navegación es predecible.
- Indicador de posición dentro del catálogo (`n / total`).
- Nueva sección **Plugins relacionados** con hasta 4 recomendaciones.
- El ranking prioriza, en este orden aproximado: mismo subgrupo, mismo tipo, misma familia y mismo desarrollador.
- Si no hay suficientes coincidencias directas, se completan los espacios con módulos cercanos del catálogo para evitar una sección vacía.
- Cada recomendación muestra la razón principal de la relación.
- Las tarjetas relacionadas respetan el encuadre de miniatura configurado en Studio.
- Diseño responsive específico para escritorio, tablet y móvil.

## Compatibilidad
No requiere migración ni nuevos campos. Los módulos y JSON de v1.4.12 continúan funcionando sin cambios.
