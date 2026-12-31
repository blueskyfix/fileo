"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Download, Share, SquarePlus } from "lucide-react";
import { trackEvent } from "@/core/config/analytics";

type InstallMode = "none" | "prompt" | "ios" | "android";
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
  const mode = useInstallMode();
  const [showSteps, setShowSteps] = useState(false);

  if (mode === "none") return null;

  async function install() {
    trackEvent("app_install_clicked", { mode });
    if (await showPrompt()) onPrompted?.();
    else setShowSteps(true);
  }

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
