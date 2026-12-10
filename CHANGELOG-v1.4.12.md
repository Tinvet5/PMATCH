# PLUGIN MATCH v1.4.12 — Card Icon Design System

## Objetivo
Pulir visualmente las tarjetas **Ideal para** y **Cualidades** sin modificar su comportamiento, estructura de datos ni flujo de edición/publicación.

## Cambios
- Reemplazo visual de emoji por iconos SVG monocromos y consistentes con la interfaz de PLUGIN MATCH.
- Nuevo sistema compartido `pm-icons.js`, sin dependencias externas.
- Compatibilidad retroactiva con los emoji usados en versiones anteriores.
- Compatibilidad con identificadores semánticos (`mic`, `drum`, `guitar`, `bolt`, `tape`, etc.).
- Selección automática de icono cuando una tarjeta no tiene uno asignado explícitamente.
- Inferencia para usos frecuentes: voces, batería, bajo, guitarra, piano, sintetizador, cuerdas, metales, mezcla y mastering.
- Inferencia para cualidades frecuentes: ataque rápido, saturación, sidechain, estéreo, EQ, modulación, tape, delay, reverb, automatización y precisión.
- Picker de Studio ampliado con instrumentos, usos y cualidades adicionales.
- Vista previa SVG en vivo junto al selector de icono en Studio.
- Los iconos elegidos manualmente siempre tienen prioridad sobre la selección automática.
- Se conserva el formato de tarjetas `icono | título | descripción`; las tarjetas sin icono continúan siendo válidas.

## Compatibilidad
No requiere migración. Los módulos existentes, JSON publicados y tarjetas creadas en versiones anteriores continúan funcionando.
