// Taille et forme de la zone d'affichage (écran entier ou zone d'un skin Balooh).
// Le widget mesure sa propre fenêtre : dans un skin, c'est la zone, pas l'écran.
//   haut   (portrait, 9:16…)       : largeur / hauteur < 0,78
//   carré  (de 4:5 à ~4:3)          : 0,78 à 1,4
//   large  (16:10, 16:9…)           : 1,4 à 2,3
//   bandeau (32:9, 21:9 étroit…)    : au-delà de 2,3
// --u est l'unité de mise en page : on dessine chaque forme sur un canevas fixe (en u) qui remplit la zone.
import { useEffect, useState } from "react";

export type Shape = "tall" | "sq" | "wide" | "ban";
export interface Zone {
  shape: Shape;
  u: number;
  w: number;
  h: number;
}

// Bêta : les formes carré et bandeau ne s'appliquent qu'avec ?zones=1 dans l'adresse du widget.
// Sans ce paramètre, comportement d'avant : paysage ou portrait selon l'orientation.
export const zonesBeta = () => {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("zones") === "1";
};

export const zoneOf = (w: number, h: number, beta = zonesBeta()): Zone => {
  const r = w / Math.max(h, 1);
  if (!beta) return h >= w ? { shape: "tall", u: Math.min(w / 80, h / 142.86), w, h } : { shape: "wide", u: Math.min(w / 100, h / 56.25), w, h };
  if (r < 0.78) return { shape: "tall", u: Math.min(w / 80, h / 142.86), w, h };
  if (r < 1.4) return { shape: "sq", u: Math.min(w / 80, h / 80), w, h };
  if (r < 2.3) return { shape: "wide", u: Math.min(w / 100, h / 56.25), w, h };
  return { shape: "ban", u: Math.min(w / 160, h / 42), w, h };
};

export const currentZone = (): Zone =>
  typeof window === "undefined" ? { shape: "wide", u: 19.2, w: 1920, h: 1080 } : zoneOf(window.innerWidth, window.innerHeight);

export const applyZone = (z: Zone = currentZone()) => {
  if (typeof document === "undefined") return z;
  const el = document.documentElement;
  el.dataset.shape = z.shape;
  el.style.setProperty("--zu", `${z.u}px`);
  return z;
};

export const useZone = (): Zone => {
  const [z, setZ] = useState<Zone>(() => applyZone());
  useEffect(() => {
    const on = () => setZ(applyZone());
    on();
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return z;
};
