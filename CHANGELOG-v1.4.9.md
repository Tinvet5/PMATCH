# PLUGIN MATCH v1.4.9

## Filter fix
- Fixed public catalog Tipo, Subgrupo and Desarrollador dropdowns showing numeric array indexes.
- Values remain unique, alphabetically sorted, and compatible with existing URL filters.
- Added dark native option styling for more consistent dropdown rendering.

## Thumbnail framing
- Added a separate catalog-thumbnail editor to Studio.
- Controls: fit (contain/cover), zoom, horizontal offset, vertical offset, reset.
- Thumbnail settings are stored under `image.thumbnail` and travel with JSON export/import and static published modules.
- Existing module image framing and hotspots are unaffected.
- Existing v1.4.8 modules without thumbnail settings fall back to contain / 100% / centered.
