# PLUGIN MATCH v1.8.0 — Stacks / Signal Chains

## New: Stacks

PLUGIN MATCH now supports ordered production chains built from catalogue plugins.

### Public discovery
- New `stacks.html` directory.
- Official PLUGIN MATCH and Community Stack filters.
- Category and text filtering.
- Saved Stacks filter for signed-in users.
- New `stack.html?slug=...` public detail page.
- Ordered signal-flow presentation with per-step production notes.
- Plugin Quick Preview, Compare and direct Module navigation from each Stack step.

### Stack Builder
- New authenticated `stack-builder.html` workspace.
- Create private Stack drafts.
- Search the live plugin catalogue and add plugins to the chain.
- Reorder steps with drag-and-drop or ↑ / ↓ controls.
- The same plugin may appear more than once when the workflow needs it.
- Add an explanatory note to every processing stage.
- Publish / republish / unpublish / delete.
- Published Stacks keep a frozen public snapshot while draft edits remain private.
- Studio Admins can mark Stacks as `PLUGIN MATCH OFFICIAL`.

### Community workflows
- Save / unsave published Stacks.
- Share a Stack with Web Share or copied URL.
- `CREAR MI VERSIÓN` forks a published Stack into a new private draft while preserving order and notes.
- Forks retain attribution to the original Stack.

### Plugin integration
- Plugin modules now include `USADO EN STACKS` when applicable.
- Cards expose the Stack category, author, step position and contextual note for that plugin.

### Article integration
- Article Studio now supports ordered `STACKS RELACIONADOS`.
- Published articles render associated Stack cards.
- Only published Stacks are shown publicly.
- Article-to-Stack relationships are indexed on article publication; drafts do not leak.

### Navigation / responsive
- STACKS added to desktop and mobile primary navigation.
- Existing v1.7.0.3 mobile drawer behavior is retained.
- Primary navigation expanded safely to five items on desktop.

## Architecture
- `stacks`: owner, status, official/community flag, private `draft_content`, frozen `published_content`.
- `stack_items`: published plugin-position index used for reverse module discovery.
- `saved_stacks`: per-account Stack library.
- `article_stacks`: published Article ↔ Stack index.
- All public reads use published snapshots only.
- Official status is enforced server-side through existing `studio_admins` authorization.

## Deliberately deferred
v1.8.0 uses a linear signal chain (`A → B → C → D`). Parallel sends, true branching and sidechain-routing graphs are intentionally deferred until the core Stack workflow has been proven in production.
