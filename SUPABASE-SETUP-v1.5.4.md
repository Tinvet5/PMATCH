# Supabase — PLUGIN MATCH v1.5.4

Este build parte de v1.5.3.1 estable.

## Migración
1. Abre Supabase → SQL Editor → New query.
2. Copia y ejecuta `supabase-schema-v1.5.4.sql` completo.
3. Debe finalizar con `Success. No rows returned.`

No vuelvas a ejecutar migraciones antiguas si tu proyecto ya está actualizado.

## Prueba recomendada
1. Abre un módulo sin iniciar sesión: debe mostrarse el promedio comunitario y al pulsar una estrella debe abrirse el inicio de sesión.
2. Inicia sesión y selecciona 1–5 estrellas.
3. Recarga la página: `TU VALORACIÓN` debe persistir.
4. Cambia la puntuación y confirma que el promedio se actualiza.
5. Pulsa `QUITAR` y confirma que la valoración personal desaparece.
6. Abre Catálogo y Vista Rápida: deben mostrar `PM ★` y, cuando haya votos, `COM ★`.
7. Abre Comparar con 2–3 plugins: debe existir una fila separada `VALORACIÓN COMUNIDAD`.
8. Inicia sesión con la misma cuenta en otro navegador/dispositivo: la valoración personal debe recuperarse desde Supabase.
