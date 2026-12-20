/** Shared geometry for the on-page brand and browser-tab icon. */
export const FORWARDX_LOGO = {
  viewBox: "0 0 120 120",
  radius: 30,
  body: "M19 88V32H32L51 56L70 32H83L57 67H45L33 52V88Z",
  chevron: "M59 88L76 64L67 52L75 41L84 53L94 39H109L92 64L109 88H93L84 75L75 88Z",
} as const;

export function logoSecondaryColor(primary: string) {
  return `color-mix(in srgb, ${primary} 70%, #0d9488)`;
}

function xmlAttribute(value: string) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function defaultLogoSvg(primary: string) {
  const color = primary.trim() || "#236de9";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${FORWARDX_LOGO.viewBox}" width="120" height="120" fill="none"><defs><linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${xmlAttribute(color)}"/><stop offset="100%" stop-color="${xmlAttribute(logoSecondaryColor(color))}"/></linearGradient><linearGradient id="accent" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#d1fae5"/><stop offset="100%" stop-color="#a7f3d0"/></linearGradient><filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="rgba(0,0,0,0.18)"/></filter></defs><rect width="120" height="120" rx="${FORWARDX_LOGO.radius}" fill="url(#bg)"/><g filter="url(#glow)"><path d="${FORWARDX_LOGO.body}" fill="#ffffff"/><path d="${FORWARDX_LOGO.chevron}" fill="url(#accent)" fill-opacity="0.95"/></g></svg>`;
}
