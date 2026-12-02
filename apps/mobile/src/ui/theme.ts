// Native values mirror the semantic web tokens in src/shared/design-system/tokens.css.
export const colors = {
  paper: "#FFFFFF",
  surface: "#FFFFFF",
  subtle: "#ECEEF0",
  ink: "#101214",
  muted: "#50565C",
  border: "#C9CDD1",
  divider: "#DFE2E4",
  borderStrong: "#9CA2A8",
  blue: "#4B57F2",
  blueSoft: "#EEF0FF",
  coral: "#FF5A47",
  green: "#168044",
  greenSoft: "#EAFBF2",
  danger: "#C92F42",
  dangerSoft: "#FFF0F2",
} as const;

export const fonts = { display: "FitaiDisplay", body: "FitaiBody" } as const;
export const space = { xs: 4, sm: 8, compact: 12, md: 16, gutter: 20, lg: 24, xl: 32 } as const;
export const radius = { input: 10, surface: 14, hero: 20, round: 999 } as const;
