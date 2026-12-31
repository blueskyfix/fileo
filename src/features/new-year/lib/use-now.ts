import { useSyncExternalStore } from "react";

function subscribeToClock(onTick: () => void) {
  const timer = setInterval(onTick, 1000);
  return () => clearInterval(timer);
}

/** null au rendu serveur, qui ne connaît pas l'heure du téléphone. */
export function useNow(): Date | null {
  const seconds = useSyncExternalStore(
    subscribeToClock,
    () => Math.floor(Date.now() / 1000),
    () => 0,
  );
  return seconds ? new Date(seconds * 1000) : null;
}
