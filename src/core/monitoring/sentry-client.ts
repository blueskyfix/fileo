import type * as SentryModule from "@sentry/nextjs";

// Le SDK Sentry pese pres de 180 Ko compresse, soit un tiers d'une premiere visite :
// il n'est telecharge que lorsqu'une erreur survient. Contrepartie : pas de mesure
// de performance cote navigateur pour les visites sans erreur.
let sentry: Promise<typeof SentryModule> | undefined;

function loadSentry() {
  sentry ??= import("@sentry/nextjs").then((Sentry) => {
    Sentry.init({
      dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
      tracesSampleRate: process.env.NODE_ENV === "development" ? 1.0 : 0.1,
      enabled: process.env.NODE_ENV === "production",
    });
    // Sentry ecoute desormais lui-meme les erreurs suivantes.
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onRejection);
    return Sentry;
  });
  return sentry;
}

export async function captureClientError(error: unknown) {
  try {
    (await loadSentry()).captureException(error);
  } catch {
    sentry = undefined; // telechargement echoue : nouvel essai a la prochaine erreur
  }
}

function onError(event: ErrorEvent) {
  if (event.error) void captureClientError(event.error);
}

function onRejection(event: PromiseRejectionEvent) {
  void captureClientError(event.reason);
}

export function listenForErrors() {
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);
}

export function onRouterTransitionStart(
  ...args: Parameters<typeof SentryModule.captureRouterTransitionStart>
) {
  void sentry?.then((Sentry) => Sentry.captureRouterTransitionStart(...args)).catch(() => {});
}
