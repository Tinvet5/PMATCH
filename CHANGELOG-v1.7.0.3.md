# PLUGIN MATCH v1.7.0.3 — Mobile Navigation Stability Hotfix

- Fixes the mobile/tablet side navigation drawer refusing to collapse.
- Adds an explicit `[hidden]` rule so CSS media queries cannot override the closed state.
- Fixes pointer/touch stacking so close, backdrop and navigation controls remain clickable.
- Adds close-on-navigation behavior and proper backdrop dismissal.
- Adds Escape-key close and focus containment for keyboard users.
- Restores the page correctly after browser back/forward navigation.
- Automatically closes the mobile drawer when returning to desktop width.
- Adds safe-area padding, internal drawer scrolling and overscroll containment on mobile devices.
- No Supabase/database migration required.
