import { PALETTES } from "./draw-card";

const KEY = "new-year-color";

/** Couleur de la carte en préparation, tirée une seule fois : recharger la page redonne la même. */
export function draftColor(): number {
  const drawn = Math.floor(Math.random() * PALETTES.length);
  try {
    const stored = Number(localStorage.getItem(KEY) ?? NaN);
    if (PALETTES[stored]) return stored;
    localStorage.setItem(KEY, String(drawn));
  } catch {
    // Stockage bloqué : la couleur reste fixe tant que la page est ouverte.
  }
  return drawn;
}

/** À appeler quand la carte est partagée ou enregistrée : la suivante aura son propre tirage. */
export function clearDraftColor() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Rien n'a pu être gardé.
  }
}
