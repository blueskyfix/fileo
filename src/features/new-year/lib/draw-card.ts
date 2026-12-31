export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

const LEFT = 82;
const TEXT_WIDTH = 916;
const MESSAGE_HEIGHT = 310;
const LINE_HEIGHT = 1.24;

import type { Card } from "./card";

export const WHITE = "#ffffff";

/** Fond sombre, couleur vive des éclats, teinte claire des titres. */
export interface Palette {
  night: string;
  strong: string;
  light: string;
}

const BLUE_PALETTE: Palette = { night: "#0f172a", strong: "#2666eb", light: "#7fb0ff" };

export const PALETTES: Palette[] = [
  BLUE_PALETTE,
  { night: "#17120a", strong: "#c8921a", light: "#f6cf6b" }, // doré
  { night: "#0a1f1a", strong: "#0f9f6e", light: "#6ee7b0" }, // émeraude
  { night: "#1d1033", strong: "#8b3ff0", light: "#cda6ff" }, // violet
  { night: "#2a0f1c", strong: "#e0357f", light: "#ff9fc6" }, // rose
  { night: "#280e10", strong: "#dc2f3c", light: "#ff9a94" }, // rubis
  { night: "#26140a", strong: "#ea6a12", light: "#ffb57a" }, // orange
  { night: "#07202a", strong: "#0b9fc0", light: "#74e0f5" }, // turquoise
];

/**
 * Couleur imprévisible mais propre à chaque carte : l'aperçu et le lien donnent la même.
 * Espaces retirés comme dans `cardFromHash`, sinon les deux pourraient différer.
 */
export function cardPalette({ to, from, message }: Pick<Card, "to" | "from" | "message">): Palette {
  const seed = [to, from, message].map((value) => value.trim()).join("\n");
  let hash = 0x811c9dc5;
  for (const char of seed) hash = Math.imul(hash ^ (char.codePointAt(0) ?? 0), 0x01000193);
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
  return PALETTES[((hash ^ (hash >>> 13)) >>> 0) % PALETTES.length] ?? BLUE_PALETTE;
}

export interface CardText {
  /** « Pour », affiché au-dessus du prénom. */
  toLabel: string;
  to: string;
  title: string;
  year: number;
  message: string;
  from: string;
}

export interface CardAssets {
  logo: HTMLImageElement;
  scriptFont: string;
  textFont: string;
  palette: Palette;
}

export function drawCard(ctx: CanvasRenderingContext2D, text: CardText, assets: CardAssets) {
  drawBackground(ctx, assets.palette);
  drawFireworks(ctx, assets.palette);
  drawText(ctx, text, assets);
}

export function drawBackground(ctx: CanvasRenderingContext2D, palette: Palette) {
  ctx.fillStyle = palette.night;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
}

/** `progress` (0 à 1) fait apparaître les blocs de texte l'un après l'autre. */
export function drawText(
  ctx: CanvasRenderingContext2D,
  text: CardText,
  { logo, scriptFont, textFont, palette }: CardAssets,
  progress = 1,
) {
  ctx.save();
  const reveal = (index: number) => {
    ctx.globalAlpha = Math.min(1, Math.max(0, progress * 2.5 - index * 0.5));
  };

  // Réduit la taille jusqu'à ce que toutes les lignes tiennent en largeur.
  const setFont = (weight: number, size: number, font: string, lines: string[], maxWidth = TEXT_WIDTH) => {
    ctx.font = `${weight} ${size}px ${font}`;
    const width = Math.max(...lines.map((value) => ctx.measureText(value).width));
    const fitted = width > maxWidth ? (size * maxWidth) / width : size;
    ctx.font = `${weight} ${fitted}px ${font}`;
    return fitted;
  };

  ctx.textAlign = "left";
  ctx.save();
  if (text.to) {
    reveal(0);
    ctx.fillStyle = palette.light;
    setFont(400, 92, scriptFont, [text.toLabel]);
    ctx.fillText(text.toLabel, LEFT, 178);
    ctx.fillStyle = WHITE;
    const nameLines = splitName(text.to);
    const isLong = nameLines.length > 1;
    const nameSize = setFont(800, isLong ? 122 : 190, textFont, nameLines);
    nameLines.forEach((value, index) =>
      ctx.fillText(value, LEFT, (isLong ? 294 : 348) + index * nameSize * 0.98),
    );
  } else {
    ctx.translate(0, -190); // sans prénom, le reste remonte au lieu de laisser un vide
  }

  reveal(1);
  ctx.fillStyle = palette.light;
  setFont(400, 160, scriptFont, [text.title], 840);
  ctx.fillText(text.title, LEFT, 566);
  setFont(800, 230, textFont, [String(text.year)], 560);
  ctx.fillText(String(text.year), LEFT - 8, 752);

  if (text.message) {
    reveal(2);
    ctx.fillStyle = WHITE;
    let size = 64;
    let lines: string[];
    do {
      size -= 2;
      ctx.font = `700 ${size}px ${textFont}`;
      lines = wrapText(`“${text.message}”`, (value) => ctx.measureText(value).width <= TEXT_WIDTH);
    } while (lines.length * size * LINE_HEIGHT > MESSAGE_HEIGHT && size > 24);
    lines.forEach((value, index) => ctx.fillText(value, LEFT, 886 + index * size * LINE_HEIGHT));
  }
  ctx.restore();

  reveal(3);
  ctx.fillStyle = WHITE;
  setFont(600, 36, textFont, [text.from], 620);
  ctx.fillText(text.from, LEFT, 1262);
  ctx.font = `600 27px ${textFont}`;
  const siteLeft = CARD_WIDTH - LEFT - ctx.measureText("fileopdf.com").width;
  ctx.fillText("fileopdf.com", siteLeft, 1260);
  ctx.drawImage(logo, siteLeft - 56, 1226, 48, 48);
  ctx.restore();
}

/** Un prénom composé passe sur deux lignes, plutôt que sur une seule minuscule. */
export function splitName(name: string): string[] {
  if (name.length <= 9) return [name];
  let cut = -1;
  for (let index = 1; index < name.length - 1; index++) {
    const isCloser = cut < 0 || Math.abs(index - name.length / 2) < Math.abs(cut - name.length / 2);
    if (/[ -]/.test(name.charAt(index)) && isCloser) cut = index;
  }
  if (cut < 0) return [name];
  return [name.slice(0, cut + 1).trim(), name.slice(cut + 1).trim()];
}

/** Coupe aux espaces, et au caractère près pour un mot plus long que la ligne. */
export function wrapText(value: string, fits: (line: string) => boolean): string[] {
  const lines: string[] = [];
  let current = "";
  for (const word of value.split(/\s+/).filter(Boolean)) {
    const joined = current ? `${current} ${word}` : word;
    if (fits(joined)) {
      current = joined;
      continue;
    }
    if (current) lines.push(current);
    current = "";
    for (const char of word) {
      if (current && !fits(current + char)) {
        lines.push(current);
        current = "";
      }
      current += char;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/** Éclats en carrés, comme les blocs du logo, estompés derrière le texte. */
export function drawFireworks(ctx: CanvasRenderingContext2D, palette: Palette, progress = 1) {
  const colors = [WHITE, palette.light, palette.strong];
  const bursts = [
    { x: 860, y: 260, radius: 300 },
    { x: 180, y: 110, radius: 170 },
    { x: 960, y: 1040, radius: 240 },
  ];
  ctx.save();
  ctx.globalAlpha = 0.28;
  for (const { x, y, radius } of bursts) {
    for (let ray = 0; ray < 12; ray++) {
      for (let step = 1; step <= 4; step++) {
        const angle = (ray * Math.PI) / 6;
        const distance = (radius * step * progress) / 4;
        const side = ((5 + step * 4) * radius * progress) / 190;
        const left = x + Math.cos(angle) * distance - side / 2;
        const top = y + Math.sin(angle) * distance - side / 2;
        if (top > 1170 && left > 700) continue; // rien derrière le logo
        ctx.fillStyle = colors[(ray + step) % colors.length] ?? WHITE;
        ctx.fillRect(left, top, side, side);
      }
    }
  }
  ctx.restore();
}
