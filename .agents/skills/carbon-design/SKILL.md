---
name: carbon-design
description: 'Use when building or changing any CobblERP UI in apps/web, apps/website, or apps/mobile. Covers IBM Carbon components, tokens, theming, UI Shell, module navigation, and known Carbon pitfalls.'
metadata:
  namespace: cobbl-erp
---

# CobblERP Carbon Design

Carbon is mandatory for every UI surface. Do not introduce Tailwind, Shadcn, or ad-hoc design systems.

## Surfaces

| App | Stack | Styling |
| --- | --- | --- |
| `apps/web` | Next.js 15 App Router, React 19 | `@carbon/react`, `@carbon/icons-react`, SCSS |
| `apps/website` | Next.js 15 marketing site | same Carbon stack |
| `apps/mobile` | bare React Native 0.76+ | hand-rolled Carbon tokens in `src/theme/carbon.ts` |

## Web rules

- Import components from `@carbon/react` and icons from `@carbon/icons-react`.
- SCSS files start with:
  ```scss
  @use '@carbon/react/scss/spacing' as *;
  @use '@carbon/react/scss/theme' as *;
  @use '@carbon/react/scss/type' as *;
  @use '@carbon/react/scss/breakpoint' as *;
  @use '@carbon/react';
  ```
- Use Carbon tokens (`$spacing-*`, `var(--cds-text-primary)`, `@include type-style(...)`) instead of raw colors/sizes.
- Reuse existing `.cobbl-*` classes in `apps/web/src/app/globals.scss` before adding new ones.
- Prefer Carbon primitives: `Grid`/`Column`, `Tile`/`ClickableTile`, `Button`, `Tag`, `Table`/`DataTable`, `InlineNotification`, `Stack`, `Toggle`, `TextInput`/`PasswordInput`, `TextArea`, `Select`, `Tabs`.
- Pages that use hooks, session, or interactive Carbon components need `'use client'`.
- Verify icon export names with the Carbon MCP (`code_search`, `asset_type: "icon"`) before importing. Do not guess icon names.

## Theming

- Gray 100 is the default (`g100`), White is the light theme.
- `ThemeProvider` sets `data-carbon-theme` and wraps children in Carbon `<Theme>`.
- Read theme with `useAppTheme()`; persist via `user.preferredTheme`.
- In SCSS, prefer `var(--cds-*)` for values that must change with the theme.

## UI Shell and navigation

- `AppShell` uses a controlled `Header` + `SideNav`; the sidebar is persistent with `isRail` collapse.
- **Never** reintroduce Carbon `HeaderContainer` render-prop composition: it remounts the whole subtree on every render and causes input focus loss. Use controlled `Header`/`SideNav` state.
- Content offsets for the rail/persistent sidebar live in `globals.scss` under `.cobbl-shell`.
- Nested navigation uses `SideNavMenu` + `SideNavMenuItem`; active module menus auto-expand.
- Module metadata is centralized in `apps/web/src/lib/modules.tsx`.

## Known SCSS pitfall

Carbon fluid type styles need the fluid flag:

```scss
@include type-style('display-03', true);
```

Using `display-03` without `true` fails the Sass build with a breakpoint-map error.

## Mobile rules

- Bare React Native only; do not convert to Expo managed.
- Allowed Expo packages: `expo-updates` and `expo-modules-core`.
- Style with `CarbonThemes`, `CarbonSpacing`, `CarbonTypography` from `apps/mobile/src/theme/carbon.ts`.
- Do not import `@carbon/react` in mobile code.

## Verify

```bash
pnpm --filter @repo/web check-types
pnpm --filter @repo/web lint
pnpm --filter @repo/web test
pnpm --filter @repo/web build
```
