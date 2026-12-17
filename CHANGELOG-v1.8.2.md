# PLUGIN MATCH v1.8.2 — Stack Intelligence

**Base:** v1.8.1.2 Horizontal Stacks + Navigation Refresh.

## New

- Optional context per Stack stage, without disturbing the horizontal signal flow:
  - **Función en la cadena** — a structured purpose (corrective EQ, compression, de-essing, reverb, etc.).
  - **¿Por qué usarlo aquí?** — producer-authored reasoning.
  - **Consejo de producción** — optional practical suggestion.
  - **Alternativas para esta etapa** — up to three *catalogue-linked suggestions*; they do **not** replace, reorder or change the original signal chain.
- Dedicated context editor below the horizontal Stack Builder track; accessible with **+ AÑADIR CONTEXTO EDUCATIVO / EDITAR CONTEXTO EDUCATIVO** on each stage.
- Public **ENTENDER ESTA CADENA** expandable section using the existing Stack description plus an ordered summary of assigned stage roles.
- Public **ENTENDER ETAPA** action for steps that have educational context; explanation appears below the horizontal chain and stays out of the main card layout.
- Educational context follows each stage when reordered, saved, published and forked.
- Existing notes and all established Stack controls remain intact.

## Compatibility and safety

- No database migration: the existing `p_items` JSONB array supports optional `role`, `why`, `tip`, and `alternatives` keys alongside `pluginId` and `note`.
- Existing Stacks without those keys continue to render and edit normally.
- Changes to a published Stack are private until **PUBLICAR** is used again, as before.
- No changes to comments, authentication, Studio permissions, module pages, catalogue, article integration or navigation.
- Does not overwrite `module.css` or custom module-collage opacity.

## Testing

- JavaScript syntax validation.
- In-browser mocked-Supabase tests at 1440px and 390px: role selection, stage rationale, tip, alternatives, saved payload, public inspector and overview.
- Responsive screenshots reviewed.
- Supabase production integration must still be smoke-tested after deployment.
