# PLUGIN MATCH v1.5.0 — Account Foundation

## Qué incorpora

- Integración del sitio público con Supabase Auth.
- Registro mediante correo + contraseña.
- Confirmación de correo mediante redirect permitido.
- Inicio y cierre de sesión.
- Sesión persistente entre recargas del navegador.
- Recuperación de contraseña y flujo para establecer una nueva contraseña.
- Perfil público base (`username`, `display_name`, `avatar_url`) conectado a `public.profiles`.
- Edición del username y nombre visible desde la propia interfaz.
- Estado de cuenta compartido entre Home, Catálogo, Módulo y Comparación.
- El botón de cuenta del header muestra iniciales del usuario autenticado.
- Menú de cuenta con Perfil, Mis guardados y Cerrar sesión.

## Importante

- Los plugins guardados y vistos recientemente siguen siendo locales en v1.5.0. No se migran todavía a Supabase.
- Los visitantes pueden seguir usando PLUGIN MATCH sin crear una cuenta.
- `auth-config.js` contiene únicamente el Project URL y la **publishable key**. Nunca debe incluirse una secret/service_role key en el frontend.
- Studio permanece separado del Auth público en esta versión.
