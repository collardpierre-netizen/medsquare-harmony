// Consentement cookies et contenus externes.
// Le site ne dépose aucun cookie de mesure d'audience ni de publicité.
// Seuls les contenus intégrés de tiers (Google Maps, vidéos) demandent un accord.

import { useEffect, useState } from "react";

export const CONSENT_KEY = "ms_consent_v1";
export const CONSENT_VERSION = 1;
const EVENT = "ms-consent-change";
const OPEN_EVENT = "ms-consent-open";

export interface Consent {
  version: number;
  external: boolean; // cartes Google Maps, vidéos intégrées
  date: string;
}

export const readConsent = (): Consent | null => {
  try {
    const raw = localStorage.getItem(CONSENT_KEY);
    if (!raw) return null;
    const c = JSON.parse(raw) as Consent;
    return c.version === CONSENT_VERSION ? c : null;
  } catch {
    return null;
  }
};

export const saveConsent = (external: boolean) => {
  const c: Consent = { version: CONSENT_VERSION, external, date: new Date().toISOString() };
  try {
    localStorage.setItem(CONSENT_KEY, JSON.stringify(c));
  } catch {
    /* navigation privée : le choix vaut pour la session */
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: c }));
};

/** Rouvre le panneau de choix (lien « Gérer les cookies »). */
export const openCookieSettings = () => window.dispatchEvent(new Event(OPEN_EVENT));

export const useConsent = () => {
  const [c, setC] = useState<Consent | null>(() => (typeof window === "undefined" ? null : readConsent()));
  useEffect(() => {
    const on = (e: Event) => setC((e as CustomEvent<Consent>).detail);
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return c;
};

export const useOpenCookieSettings = (cb: () => void) => {
  useEffect(() => {
    window.addEventListener(OPEN_EVENT, cb);
    return () => window.removeEventListener(OPEN_EVENT, cb);
  }, [cb]);
};
