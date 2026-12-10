# Supabase setup — PLUGIN MATCH v1.5.0

Este build espera un proyecto Supabase con Email/Password Auth activo, confirmación de email y los redirects locales autorizados.

## Desarrollo local

- Site URL: `http://127.0.0.1:8080`
- Redirect: `http://127.0.0.1:8080/**`
- Redirect: `http://localhost:8080/**`

Antes de publicar el sitio, actualiza **Site URL** al dominio público de PLUGIN MATCH y agrega ese dominio a Redirect URLs.

## Seguridad

El frontend solo puede contener el Project URL y la publishable key (`sb_publishable_...`). **Nunca** agregues una key `sb_secret_...` ni una service_role key a archivos del sitio.

La tabla `public.profiles` debe tener Row Level Security activado; lectura pública para identidad comunitaria y update restringido al propio `auth.uid()`.
