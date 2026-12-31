export interface Card {
  to: string;
  from: string;
  message: string;
  /** La carte reste fermée jusqu'au 1er janvier de cette année. 0 : ouverte tout de suite. */
  openYear: number;
  /** Position dans PALETTES, tirée au sort à la création. null : lien d'avant le tirage. */
  color: number | null;
}

export const MAX_NAME = 40;
export const MAX_MESSAGE = 160;

/** De juillet à décembre on souhaite l'année suivante, ensuite l'année en cours. */
export function greetingYear(date: Date): number {
  return date.getFullYear() + (date.getMonth() >= 6 ? 1 : 0);
}

/** Secondes avant minuit, à l'heure du téléphone. 0 : la carte peut s'ouvrir. */
export function secondsUntilOpen(openYear: number, now: Date): number {
  if (!openYear) return 0;
  return Math.max(0, Math.ceil((new Date(openYear, 0, 1).getTime() - now.getTime()) / 1000));
}

export function formatCountdown(seconds: number): string {
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

/**
 * La carte voyage dans le fragment (#...) : le navigateur ne l'envoie pas au serveur.
 * Le message par défaut est omis, pour un lien court : #to=Amina&from=Horatio
 */
export function cardToHash({ to, from, message, openYear, color }: Card, defaultMessage: string): string {
  const params = new URLSearchParams({ to: to.trim(), from: from.trim() });
  if (message !== defaultMessage) params.set("message", message);
  if (openYear) params.set("open", String(openYear));
  if (color !== null) params.set("color", String(color));
  return `#${params}`;
}

/** Le fragment vient d'un lien externe : longueurs bornées. */
export function cardFromHash(hash: string, defaultMessage: string): Card | null {
  const params = new URLSearchParams(hash.slice(1));
  if (!["to", "from", "message"].some((key) => params.get(key))) return null;

  const read = (key: string, max: number) => (params.get(key) ?? "").trim().slice(0, max);
  const openYear = read("open", 5);
  const color = read("color", 2);
  return {
    to: read("to", MAX_NAME),
    from: read("from", MAX_NAME),
    message: params.has("message") ? read("message", MAX_MESSAGE) : defaultMessage,
    openYear: /^20\d\d$/.test(openYear) ? Number(openYear) : 0,
    color: /^\d$/.test(color) ? Number(color) : null,
  };
}
