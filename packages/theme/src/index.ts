export * from "./tokens";

import { fontSizes, fontWeights, palette, radii, spacing } from "./tokens";

/**
 * Bentuk `theme.extend` Tailwind dari token. Dipakai kedua app:
 * - web: Tailwind v4 (`@theme`/CSS vars di globals.css)
 * - mobile: tailwind.config.js (NativeWind) — butuh nilai bersatuan px.
 */
export const tailwindThemeExtend = {
  colors: {
    primary: palette.primary,
    neutral: palette.neutral,
    success: palette.success,
    warning: palette.warning,
    danger: palette.danger,
    info: palette.info,
  },
  borderRadius: Object.fromEntries(
    Object.entries(radii).map(([k, v]) => [k, typeof v === "number" ? `${v}px` : v]),
  ),
  spacing: Object.fromEntries(Object.entries(spacing).map(([k, v]) => [k, `${v}px`])),
  fontSize: Object.fromEntries(Object.entries(fontSizes).map(([k, v]) => [k, `${v}px`])),
  fontWeight: fontWeights,
} as const;
