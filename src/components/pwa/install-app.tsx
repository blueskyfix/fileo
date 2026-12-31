"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Download } from "lucide-react";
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
 */
export function InstallApp({
  children,
  onPrompted,
}: {
  children?: ReactNode;
  onPrompted?: () => void;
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
        {showSteps && mode !== "prompt" && t(mode)}
      </p>
    </div>
  );
}
