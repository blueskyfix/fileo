import {
  CARD_HEIGHT,
  drawBackground,
  drawFireworks,
  drawText,
  WHITE,
  type CardAssets,
  type CardText,
} from "./draw-card";

export const OPENING_SECONDS = 5;

/** Durée de montée d'une fusée, en secondes. */
export const RISE = 0.7;
const BLOOM = 2;
const SPARKS = 110;
const TRAIL = 6;
const GOLDEN_ANGLE = 2.39996;

interface Shell {
  x: number;
  y: number;
  start: number;
  radius: number;
}

export const shells: Shell[] = [
  { x: 540, y: 430, start: 0, radius: 400 },
  { x: 250, y: 330, start: 0.45, radius: 300 },
  { x: 830, y: 300, start: 0.75, radius: 340 },
  { x: 400, y: 640, start: 1.15, radius: 320 },
  { x: 760, y: 560, start: 1.45, radius: 420 },
];

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const easeOut = (value: number) => 1 - (1 - clamp(value)) ** 3;

/** Une image de l'ouverture. À la fin, le résultat est identique à la carte fixe. */
export function drawOpening(
  ctx: CanvasRenderingContext2D,
  seconds: number,
  text: CardText,
  assets: CardAssets,
) {
  const { strong, light } = assets.palette;
  drawBackground(ctx, assets.palette);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  shells.forEach((shell, index) =>
    drawShell(ctx, shell, index % 2 === 0 ? [WHITE, light] : [light, strong], seconds - shell.start),
  );
  ctx.restore();
  drawFireworks(ctx, assets.palette, easeOut((seconds - 2.7) / 1.6));
  drawText(ctx, text, assets, clamp((seconds - 2.2) / 2));
}

export function drawShell(
  ctx: CanvasRenderingContext2D,
  shell: Shell,
  colors: [string, string],
  seconds: number,
) {
  if (seconds < 0 || seconds > RISE + BLOOM) return;

  if (seconds < RISE) {
    for (let step = 0; step < 14; step++) {
      const progress = easeOut((seconds - step * 0.018) / RISE);
      const side = 12 - step * 0.7;
      ctx.globalAlpha = 1 - step / 14;
      ctx.fillStyle = colors[0];
      ctx.fillRect(shell.x - side / 2, CARD_HEIGHT + (shell.y - CARD_HEIGHT) * progress, side, side);
    }
    return;
  }

  const age = seconds - RISE;
  drawFlash(ctx, shell, colors, age);
  for (let spark = 0; spark < SPARKS; spark++) {
    const angle = spark * GOLDEN_ANGLE;
    const reach = shell.radius * Math.sqrt((spark + 8) / (SPARKS + 8));
    // Fin de vie : les étincelles scintillent au lieu de s'éteindre toutes ensemble.
    const twinkle = age > 1 ? 0.55 + 0.45 * Math.sin(age * 28 + spark * 1.7) : 1;
    const life = clamp((BLOOM - age) / 1.1) * twinkle;
    ctx.fillStyle = colors[spark % 2 === 0 ? 0 : 1];
    for (let step = 0; step < TRAIL; step++) {
      const time = age - step * 0.035;
      if (time < 0) break;
      const distance = reach * (1 - Math.exp(-3.2 * time));
      const side = (spark % 3 === 0 ? 13 : 9) * (1 - step / (TRAIL + 1));
      ctx.globalAlpha = life * (1 - step / TRAIL);
      ctx.fillRect(
        shell.x + Math.cos(angle) * distance - side / 2,
        shell.y + Math.sin(angle) * distance + 45 * time * time - side / 2,
        side,
        side,
      );
    }
  }
}

function drawFlash(
  ctx: CanvasRenderingContext2D,
  { x, y, radius }: Shell,
  colors: [string, string],
  age: number,
) {
  const strength = clamp(1 - age / 0.9);
  if (strength === 0) return;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, colors[0]);
  glow.addColorStop(0.15, colors[1]);
  glow.addColorStop(1, `${colors[1]}00`);
  ctx.globalAlpha = strength * 0.55;
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}
