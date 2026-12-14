export interface OsuDifficultyStyle {
  bg: string;
  text: string;
  border?: string;
}

const SPECTRUM_STOPS: Array<{ star: number; rgb: [number, number, number] }> = [
  { star: 0.1, rgb: [66, 144, 251] },   // #4290FB
  { star: 1.25, rgb: [79, 192, 255] },  // #4FC0FF Easy
  { star: 2.0, rgb: [79, 255, 213] },   // #4FFFD5 Easy-Normal
  { star: 2.5, rgb: [124, 255, 79] },   // #7CFF4F Normal
  { star: 3.3, rgb: [246, 240, 92] },   // #F6F05C Hard
  { star: 4.2, rgb: [255, 128, 104] },  // #FF8068 Hard-Insane
  { star: 4.9, rgb: [255, 78, 111] },   // #FF4E6F Insane
  { star: 5.8, rgb: [198, 69, 184] },   // #C645B8 Expert
  { star: 6.7, rgb: [101, 99, 222] },   // #6563DE Expert+
  { star: 7.7, rgb: [24, 21, 142] },    // #18158E
];

function toHex(n: number): string {
  return Math.max(0, Math.min(255, Math.round(n)))
    .toString(16)
    .padStart(2, '0');
}

function rgbToHex([r, g, b]: [number, number, number]): string {
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

export function getOsuDifficultyStyle(rawStars: number): OsuDifficultyStyle {
  const stars = Number.isFinite(rawStars) ? Math.max(0, rawStars) : 0;

  if (stars >= 8.0) {
    return {
      bg: '#111111',
      text: '#ffd966',
      border: '#ffd966',
    };
  }

  if (stars <= SPECTRUM_STOPS[0].star) {
    const rgb = SPECTRUM_STOPS[0].rgb;
    return { bg: rgbToHex(rgb), text: '#ffffff' };
  }

  for (let i = 0; i < SPECTRUM_STOPS.length - 1; i++) {
    const a = SPECTRUM_STOPS[i];
    const b = SPECTRUM_STOPS[i + 1];
    if (stars >= a.star && stars <= b.star) {
      const t = (stars - a.star) / (b.star - a.star);
      const rgb: [number, number, number] = [
        a.rgb[0] + (b.rgb[0] - a.rgb[0]) * t,
        a.rgb[1] + (b.rgb[1] - a.rgb[1]) * t,
        a.rgb[2] + (b.rgb[2] - a.rgb[2]) * t,
      ];
      const lum = relativeLuminance(rgb);
      return {
        bg: rgbToHex(rgb),
        text: lum > 0.42 ? '#111827' : '#ffffff',
      };
    }
  }

  const last = SPECTRUM_STOPS[SPECTRUM_STOPS.length - 1].rgb;
  return { bg: rgbToHex(last), text: '#ffffff' };
}
