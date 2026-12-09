// One accent per site, from config. The text inks are derived so that any accent
// stays readable (4.5:1) on the light panels and on the dark bands.
type Rgb = [number, number, number];

const HEX = /^#[0-9A-Fa-f]{6}$/;
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const hex = (c: Rgb) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
const mix = (from: string, to: string, amount: number) => {
  const [a, b] = [rgb(from), rgb(to)];
  return hex(a.map((v, i) => v + (b[i]! - v) * amount) as Rgb);
};

function luminance(colour: string): number {
  const [r, g, b] = rgb(colour).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

function readable(accent: string, towards: string, grounds: string[]): string {
  for (let step = 0; step <= 20; step++) {
    const colour = mix(accent, towards, step / 20);
    if (grounds.every((ground) => contrast(colour, ground) >= 4.5)) return colour;
  }
  return towards;
}

export function accentInks(accent: string) {
  return {
    // The darkest light grounds: the grey panel, and a hovered card (18% accent over near-white).
    light: readable(accent, "#000000", ["#EEF2F6", mix(accent, "#FCFDFD", 0.82)]),
    // The lightest dark grounds: the dark panel, and a hovered tile (18% accent over it).
    dark: readable(accent, "#FFFFFF", ["#0B1D2D", mix(accent, "#0B1D2D", 0.82)]),
  };
}

export function themeCss(accent: string): string {
  if (!HEX.test(accent)) throw new Error("accent must be #RRGGBB");
  const { light, dark } = accentInks(accent);
  return `:root{--accent:${accent};--accent-ink-light:${light};--accent-ink-dark:${dark};--accent-title:${mix(accent, "#FFFFFF", 0.72)};}\n`;
}
