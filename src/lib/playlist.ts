// Réglages de la playlist de la salle d'attente (écrans Balooh), stockés dans settings.balooh_playlist.

export const PLAYLIST_SCREENS: { id: string; label: string }[] = [
  { id: "aujourdhui", label: "Aujourd’hui au centre" },
  { id: "praticien", label: "Praticien à la une (tourne entre tous)" },
  { id: "activite", label: "Activité à la une (tourne entre toutes)" },
  { id: "locaux", label: "Les locaux en photos" },
  { id: "orientation", label: "Qu’est-ce qui vous amène ?" },
  { id: "semaine", label: "Cette semaine au centre" },
  { id: "louer", label: "Espaces à louer" },
  { id: "infos", label: "Infos pratiques, heure et météo" },
  { id: "respiration", label: "Une minute pour respirer" },
  { id: "calme", label: "Merci de garder le calme" },
  { id: "chiffres", label: "Le centre en chiffres" },
];

export interface FeaturedSlot {
  id: string;
  activity_id: string;
  days: number[]; // 1 = lundi … 7 = dimanche
  from: string; // "17:00"
  to: string; // "19:30"
  mode: "alternate" | "only"; // un écran sur deux, ou uniquement cette activité
}

export interface PlaylistConfig {
  slideSeconds: number;
  screens: string[]; // ordre de passage
  night: { enabled: boolean; from: number; to: number };
  countdown: boolean; // compte à rebours une heure avant chaque cours
  featured: FeaturedSlot[];
}

export const DEFAULT_PLAYLIST: PlaylistConfig = {
  slideSeconds: 15,
  screens: ["aujourdhui", "praticien", "activite", "orientation", "locaux", "semaine", "praticien", "louer", "infos", "activite", "respiration", "calme", "chiffres"],
  night: { enabled: true, from: 22, to: 7 },
  countdown: true,
  featured: [],
};

export const normalizePlaylist = (v: unknown): PlaylistConfig => {
  const c = (v && typeof v === "object" ? v : {}) as Partial<PlaylistConfig>;
  return {
    slideSeconds: Math.min(60, Math.max(5, Number(c.slideSeconds) || DEFAULT_PLAYLIST.slideSeconds)),
    screens: Array.isArray(c.screens) && c.screens.length ? c.screens.filter((s) => PLAYLIST_SCREENS.some((p) => p.id === s)) : DEFAULT_PLAYLIST.screens,
    night: { ...DEFAULT_PLAYLIST.night, ...(c.night || {}) },
    countdown: c.countdown ?? true,
    featured: Array.isArray(c.featured) ? c.featured : [],
  };
};

const brParts = (d: Date) => {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Brussels", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
  const get = (t: string) => p.find((x) => x.type === t)?.value || "";
  const wd = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[get("weekday")] || 1;
  return { wd, mins: Number(get("hour")) * 60 + Number(get("minute")) };
};
const toMins = (s: string) => {
  const [h, m] = s.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

/** Mises en avant actives à cet instant (heure de Bruxelles). */
export const activeFeatured = (c: PlaylistConfig, now = new Date()) => {
  const { wd, mins } = brParts(now);
  return c.featured.filter((f) => f.activity_id && f.days.includes(wd) && mins >= toMins(f.from) && mins < toMins(f.to));
};

export const isNight = (c: PlaylistConfig, now = new Date()) => {
  if (!c.night.enabled) return false;
  const h = brParts(now).mins / 60;
  const { from, to } = c.night;
  return from > to ? h >= from || h < to : h >= from && h < to;
};
