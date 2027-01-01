"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Download, Share, SquarePlus, X } from "lucide-react";
import { trackEvent } from "@/core/config/analytics";

type InstallMode = "none" | "prompt" | "ios" | "android";
type InstallPlace = "page" | "dialog" | "bar";
type InstallPromptEvent = Event & { prompt: () => Promise<unknown> };

// Chrome n'émet l'événement qu'une fois par chargement : il est gardé hors des composants.
let promptEvent: InstallPromptEvent | null = null;
let isInstalled = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    promptEvent = event as InstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    isInstalled = true;
    trackEvent("app_installed");
    notify();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getMode(): InstallMode {
  if (isInstalled || window.matchMedia("(display-mode: standalone)").matches) return "none";
  if (promptEvent) return "prompt";
  const { userAgent, maxTouchPoints } = navigator;
  // Un iPad récent se présente comme un Mac, mais tactile.
  if (/iPhone|iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return "ios";
  return /Android/.test(userAgent) ? "android" : "none";
}

/**
 * Ouvre l'invite du navigateur, utilisable une seule fois. Renvoie false si elle est indisponible.
 * Hors du composant : le React Compiler relirait `promptEvent` après sa remise à null.
 */
async function showPrompt(): Promise<boolean> {
  const event = promptEvent;
  if (!event) return false;
  promptEvent = null;
  try {
    await event.prompt();
    return true;
  } catch {
    return false;
  } finally {
    notify();
  }
}

export function useInstallMode() {
  return useSyncExternalStore(subscribe, getMode, () => "none" as const);
}

/** `place` : où la proposition est affichée, pour savoir laquelle fonctionne. */
export function trackInstallOffer(place: InstallPlace) {
  trackEvent("app_install_offered", { mode: getMode(), place });
}

function useInstall(place: InstallPlace, onPrompted?: () => void) {
  const mode = useInstallMode();
  const [showSteps, setShowSteps] = useState(false);

  async function install() {
    trackEvent("app_install_clicked", { mode, place });
    if (await showPrompt()) onPrompted?.();
    else setShowSteps(true);
  }

  return { mode, showSteps, install };
}

/**
 * Bouton d'installation, avec `children` au-dessus. Rien si l'app est installée ou non installable.
 * `onPrompted` : appelé une fois l'invite du navigateur refermée.
 * `stepsFirst` : sur iPhone, où aucun bouton ne peut installer, montre tout de suite les étapes.
 */
export function InstallApp({
  children,
  onPrompted,
  stepsFirst = false,
}: {
  children?: ReactNode;
  onPrompted?: () => void;
  stepsFirst?: boolean;
}) {
  const t = useTranslations("Install");
  const { mode, showSteps, install } = useInstall(stepsFirst ? "dialog" : "page", onPrompted);

  if (mode === "none") return null;

  if (mode === "ios" && (stepsFirst || showSteps)) {
    return (
      <div>
        {children}
        <IosSteps />
      </div>
    );
  }

  return (
    <div>
      {children}
      <button
        type="button"
        onClick={install}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-primary bg-elevated px-5 py-3 text-sm font-medium text-primary transition-colors hover:bg-primary/10"
      >
        <Download className="h-4 w-4" aria-hidden="true" />
        {t("button")}
      </button>
      <p role="status" className="mt-2 max-w-sm text-sm text-foreground">
        {showSteps && mode === "android" && t("android")}
      </p>
    </div>
  );
}

const BAR_DELAY_MS = 3000;
// Fermée une fois, la barre ne revient pas avant le prochain chargement de la page.
let isBarDismissed = false;
let isBarTracked = false;

/** Barre en bas de l'écran d'un téléphone, affichée après quelques secondes pour laisser voir la page. */
export function InstallBar() {
  const t = useTranslations("Install");
  const { mode, showSteps, install } = useInstall("bar");
  const [isVisible, setIsVisible] = useState(false);
  const isInstallable = mode !== "none";

  useEffect(() => {
    if (!isInstallable || isBarDismissed || !window.matchMedia("(pointer: coarse)").matches) return;
    const timer = setTimeout(() => {
      setIsVisible(true);
      if (!isBarTracked) trackInstallOffer("bar");
      isBarTracked = true;
    }, BAR_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isInstallable]);

  if (!isInstallable || !isVisible) return null;

  function close() {
    isBarDismissed = true;
    setIsVisible(false);
  }

  return (
    <aside
      aria-label={t("button")}
      className="fixed inset-x-2 bottom-2 z-40 mx-auto max-w-md rounded-xl border border-border bg-elevated p-3 shadow-lg"
    >
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 text-sm font-medium text-foreground">{t("barText")}</p>
        {!showSteps && (
          <button
            type="button"
            onClick={install}
            className="inline-flex min-h-11 shrink-0 items-center rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            {t("barButton")}
          </button>
        )}
        <button
          type="button"
          onClick={close}
          aria-label={t("close")}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-foreground-muted transition-colors hover:text-foreground"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <div role="status">
        {showSteps && mode === "ios" && <IosSteps />}
        {showSteps && mode === "android" && <p className="mt-2 text-sm text-foreground">{t("android")}</p>}
      </div>
    </aside>
  );
}

/** Les étapes d'Apple, avec les mêmes symboles que sur l'iPhone. */
function IosSteps() {
  const t = useTranslations("Install");
  const steps = [
    { icon: Share, text: t("iosShare"), hint: t("iosShareHint") },
    { icon: SquarePlus, text: t("iosHome"), hint: t("iosHomeHint") },
    { icon: null, text: t("iosAdd"), hint: null },
  ];

  return (
    <ol className="flex flex-col gap-3 text-left">
      {steps.map(({ icon: Icon, text, hint }, index) => (
        <li key={text} className="flex items-center gap-3 rounded-lg bg-unelevated p-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-elevated text-base font-bold text-primary">
            {Icon ? <Icon className="h-6 w-6" aria-hidden="true" /> : <span aria-hidden="true">OK</span>}
          </span>
          <span className="text-base font-medium text-foreground">
            {index + 1}. {text}
            {hint && <span className="block text-sm font-normal text-foreground-muted">{hint}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}
