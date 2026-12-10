# PLUGIN MATCH v1.4.10 — Studio Stability

## Stability fixes
- Removed the thumbnail-preview load feedback loop introduced in v1.4.9.
- Fixed relative-vs-absolute image URL comparisons that caused the main canvas and thumbnail image source to be reassigned during slider movement.
- Startup rendering can no longer mark Studio as having unsaved changes.
- The beforeunload warning now activates only for genuine user edits after Studio has finished initializing.
- Published modules are only re-seeded when their published timestamp is genuinely newer, avoiding redundant IndexedDB writes on every startup.

## State preservation
- Studio remembers the currently selected module during same-tab reloads.
- Search, developer/type/subgroup filters and active inspector tab are restored after a reload.
- Switching modules or creating a new module now asks before discarding genuine unsaved work.

## Preserved from v1.4.9
- Fixed Tipo / Subgrupo / Desarrollador filter labels.
- Independent catalog thumbnail framing remains fully enabled.
