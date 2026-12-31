export interface Card {
  to: string;
  from: string;
  message: string;
}

export const MAX_NAME = 40;
export const MAX_MESSAGE = 160;

/** De juillet à décembre on souhaite l'année suivante, ensuite l'année en cours. */
export function greetingYear(date: Date): number {
  return date.getFullYear() + (date.getMonth() >= 6 ? 1 : 0);
}

/**
 * La carte voyage dans le fragment (#...) : le navigateur ne l'envoie pas au serveur.
 * Le message par défaut est omis, pour un lien court : #to=Amina&from=Horatio
 */
export function cardToHash({ to, from, message }: Card, defaultMessage: string): string {
  const params = new URLSearchParams({ to: to.trim(), from: from.trim() });
  if (message !== defaultMessage) params.set("message", message);
  return `#${params}`;
}

/** Le fragment vient d'un lien externe : longueurs bornées. */
export function cardFromHash(hash: string, defaultMessage: string): Card | null {
  const params = new URLSearchParams(hash.slice(1));
  if (!["to", "from", "message"].some((key) => params.get(key))) return null;

  const read = (key: string, max: number) => (params.get(key) ?? "").trim().slice(0, max);
  return {
    to: read("to", MAX_NAME),
    from: read("from", MAX_NAME),
    message: params.has("message") ? read("message", MAX_MESSAGE) : defaultMessage,
  };
}
