# PLUGIN MATCH — v1.4 Content Integration

Esta versión parte de v1.3 Responsive UI y actualiza el catálogo con el nuevo workbook del equipo y los paquetes de imágenes de Arturia y Baby Audio.

## Qué integra

- Nuevo `Plugins.xlsx` con 113 filas fuente.
- 111 módulos únicos cargados al catálogo público y Studio.
- 4 desarrolladores: Arturia, Baby Audio, Acustica audio y FabFilter.
- 35 tipos y 40 subgrupos.
- Nuevos campos estructurados:
  - FORMATOS
  - SISTEMAS OPERATIVOS
  - URL oficial / descarga
- 61 imágenes reales integradas:
  - 39 Arturia
  - 22 Baby Audio

## Imágenes pendientes

Los paquetes recibidos no incluyen una imagen separada para:
- Baby Audio — Transit (V1)
- Baby Audio — Smooth Operator (V1)
- Baby Audio — I Heart NY (V1)

Esos módulos siguen usando el visual de categoría hasta recibir un archivo propio.

Los módulos de Acustica audio y FabFilter se integran con toda su información del Excel, pero continúan con visual de categoría porque en esta entrega no se incluyeron paquetes de imágenes para esas marcas.

## Cambios de catálogo

El workbook nuevo reemplaza al anterior como fuente autoritativa. Algunas versiones antiguas desaparecen y aparecen versiones nuevas; además se incorpora FabFilter.

Studio vuelve a sembrar el catálogo usando la clave de migración v1.4, de modo que una instalación que ya haya ejecutado v1.3 también reciba el nuevo contenido.

## Flujo

```text
Plugins.xlsx
   ↓
Catálogo inicial v1.4
   ↓
Studio + sitio público
   ↓
Imagen real cuando está disponible
   ↓
Fallback de familia cuando aún no existe imagen
```

## Ejecutar

Usa VS Code + Live Server o:

```bash
python -m http.server 8080
```

Luego abre:

```text
http://localhost:8080/
```

## Nota

Esta iteración no rediseña todavía el menú interno de módulos. Ese rework queda separado para la siguiente etapa, tal como se acordó.


## v1.4.1 — Visual rework
- Reorganiza la portada para una lectura más clara.
- Limpia la navegación pública eliminando `PLUGINS/VST` y `PM-GAME`.
- Añade un bloque visual con una onda estilizada integrada en la home.


## v1.4.2
- Hero sin wave.
- Emoji/icon selector en Studio para tarjetas de descripción.
- Navegación visual del catálogo con mosaico superior y tabs de exploración.


## v1.4.4
- Nuevos "Plugins del mes".
- Reemplazo completo de imágenes de familias del catálogo con el nuevo paquete visual.


## v1.4.5
- Corrección de escala para Plugins del Mes.
- Logos corporativos en la pestaña MARCA del catálogo.


## v1.4.6
- Fix visual para imágenes de familias del catálogo.
- Fix visual para logos de marcas.
- Eliminación de la barra blanca del hero de portada.


## v1.4.7 — YouTube + Instagram
- Galería de 6 videos en portada.
- Videos por módulo editables desde Studio.
- Sección de Instagram enlazada a `@pluginmatch`.


## v1.4.8 — publicación estática de módulos
Los módulos finalizados que deben ser visibles para todos viven en `data/published-modules/` y sus imágenes en `assets/published/`.
El archivo `data/published-modules/index.json` actúa como manifiesto público. El sitio los carga automáticamente y los mezcla con el catálogo base.

Incluidos en esta versión:
- Chorus JUN-6 — Arturia
- El Rey 2 — Acustica Audio
