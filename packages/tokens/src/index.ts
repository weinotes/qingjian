export const colors = {
  inkTeal: "#0F3D3A",
  paper: "#F7F3E8",
  cinnabar: "#D0654B",
  bamboo: "#2F7D6C",
} as const;

export const radii = {
  sm: "6px",
  md: "10px",
  lg: "16px",
  full: "999px",
} as const;

export const fontStacks = {
  serif: "'Songti SC','STSong','Noto Serif CJK SC','Source Han Serif SC',serif",
  sans: "-apple-system,'Segoe UI','Helvetica Neue',Arial,sans-serif",
} as const;

export type BrandColor = keyof typeof colors;
