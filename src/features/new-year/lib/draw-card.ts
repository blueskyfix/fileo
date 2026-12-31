export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

const LEFT = 150;
const TEXT_WIDTH = 780;
const MAX_LINES = 5;

const BLUE = "#2666eb";
const LIGHT_BLUE = "#7fb0ff";
const NIGHT = "#0f172a";
const WHITE = "#ffffff";

export interface CardText {
  to: string;
  title: string;
  year: number;
  message: string;
  from: string;
}

export interface CardAssets {
  logo: HTMLImageElement;
  displayFont: string;
  textFont: string;
}

export function drawCard(ctx: CanvasRenderingContext2D, text: CardText, assets: CardAssets) {
  drawBackground(ctx);
  drawFireworks(ctx);
  drawText(ctx, text, assets);
}

export function drawBackground(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = NIGHT;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
}

/** `progress` (0 à 1) fait apparaître les blocs de texte l'un après l'autre. */
export function drawText(
  ctx: CanvasRenderingContext2D,
  text: CardText,
  { logo, displayFont, textFont }: CardAssets,
  progress = 1,
) {
  ctx.save();
  const reveal = (index: number) => {
    ctx.globalAlpha = Math.min(1, Math.max(0, progress * 2.5 - index * 0.5));
  };

  // Réduit la taille jusqu'à ce que la ligne tienne dans la largeur utile.
  const line = (value: string, y: number, size: number, weight: number, font: string) => {
    ctx.font = `${weight} ${size}px ${font}`;
    const width = ctx.measureText(value).width;
    if (width > TEXT_WIDTH) ctx.font = `${weight} ${(size * TEXT_WIDTH) / width}px ${font}`;
    ctx.fillText(value, LEFT, y);
  };

  ctx.textAlign = "left";
  reveal(0);
  ctx.fillStyle = LIGHT_BLUE;
  line(text.to, 365, 54, 600, textFont);
  ctx.fillStyle = WHITE;
  line(text.title, 485, 124, 800, displayFont);
  reveal(1);
  ctx.fillStyle = LIGHT_BLUE;
  line(String(text.year), 765, 350, 800, displayFont);

  ctx.fillStyle = WHITE;
  reveal(2);
  let size = 40;
  let lines: string[];
  do {
    ctx.font = `400 ${size}px ${textFont}`;
    lines = wrapText(text.message, (value) => ctx.measureText(value).width <= TEXT_WIDTH);
    size -= 2;
  } while (lines.length > MAX_LINES && size > 16);
  lines.forEach((value, index) => ctx.fillText(value, LEFT, 850 + index * 52));

  reveal(3);
  line(text.from, 1130, 42, 600, textFont);

  ctx.drawImage(logo, LEFT - 8, 1168, 56, 56);
  ctx.font = `600 30px ${textFont}`;
  ctx.fillText("fileopdf.com", LEFT + 56, 1207);
  ctx.restore();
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

/** Éclats en carrés, comme les blocs du logo. */
export function drawFireworks(ctx: CanvasRenderingContext2D, progress = 1) {
  const colors = [WHITE, LIGHT_BLUE, BLUE];
  const bursts = [
    { x: 800, y: 190, radius: 190 },
    { x: 330, y: 150, radius: 120 },
    { x: 960, y: 1150, radius: 170 },
  ];
  for (const { x, y, radius } of bursts) {
    for (let ray = 0; ray < 12; ray++) {
      for (let step = 1; step <= 4; step++) {
        const angle = (ray * Math.PI) / 6;
        const distance = (radius * step * progress) / 4;
        const side = (5 + step * 4) * progress;
        ctx.fillStyle = colors[(ray + step) % colors.length] ?? WHITE;
        ctx.fillRect(
          x + Math.cos(angle) * distance - side / 2,
          y + Math.sin(angle) * distance - side / 2,
          side,
          side,
        );
      }
    }
  }
}
