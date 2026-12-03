---
name: bare-react-native
description: 'Use when changing apps/mobile: shop-floor screens, Carbon mobile tokens, OTA updates, or the mobile auth service.'
metadata:
  namespace: cobbl-erp
---

# Bare React Native Shop Floor

`apps/mobile` is standard (bare) React Native 0.76.6. Do **not** convert it to Expo managed or introduce Expo Router.

## Constraints

- Allowed Expo packages: `expo-updates` and `expo-modules-core` only.
- Keep `AppRegistry.registerComponent` in `apps/mobile/index.js`.
- Keep the bare `metro.config.js`, `babel.config.js`, and native `ios/`/`android/` projects.
- Do not import `@carbon/react`; use the local Carbon token module instead.

## Carbon mobile tokens

- `apps/mobile/src/theme/carbon.ts` provides `CarbonThemes` (`g100`, `white`), `CarbonSpacing`, `CarbonTypography`, `CarbonThemeProvider`, and `useCarbonTheme`.
- Apply colors inline from `colors` and layout from spacing/typography tokens; no Tailwind/NativeWind.
- Keep the Gray 100 shop-floor default.

## Auth and API

- `apps/mobile/src/services/auth.ts` is a hand-rolled bearer-token client against the web app's `/api/auth/*`.
- It sends `Authorization: Bearer <token>` and `x-organization-id` for tenant scoping.
- Android emulator base URL uses `10.0.2.2`; iOS uses `localhost`.
- Tokens are currently in-memory only; do not assume persistence across app restarts.

## Screens

- `AuthScreen`: password, Email OTP, sign-up, password reset.
- `SettingsScreen`: profile, password, organization switching, sign out.
- `App.tsx`: production floor work orders, stage filters, OTA check, API health ping.
- Use `__DEV__` guards around `expo-updates` calls so simulator development is unaffected.

## Verify

```bash
pnpm --filter @repo/mobile check-types
pnpm --filter @repo/mobile lint
```
