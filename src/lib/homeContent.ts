// Textes de la page d'accueil, modifiables dans Paramètres du site → Accueil (settings.home_content).
export const HOME_FIELDS = [
  { key: "hero_title", label: "Grand titre", group: "En haut de page", def: "Qu’est-ce qui vous amène ?", max: 60 },
  { key: "hero_text", label: "Texte sous le titre", group: "En haut de page", def: "Dites-nous ce que vous vivez. On vous montre qui, au centre, peut vous aider, et quand.", max: 180, long: true },
  { key: "disciplines_title", label: "Titre des disciplines", group: "Disciplines", def: "Le corps, la tête, et tout ce qu’il y a entre les deux.", max: 90 },
  { key: "courses_kicker", label: "Surtitre des cours", group: "Cours", def: "Prochainement au centre", max: 40 },
  { key: "courses_title", label: "Titre des cours", group: "Cours", def: "Venez pour un soin, revenez pour un cours.", max: 80 },
  { key: "centre_title", label: "Titre du bloc centre", group: "Le centre", def: "Un centre à taille humaine, à deux pas d’Ath.", max: 80 },
  { key: "centre_text", label: "Texte du bloc centre", group: "Le centre", def: "25 rue de la Procession, 7822 Meslin-l’Évêque. Grand parking sur place, cabinets de plain-pied, ouvert en soirée et le week-end.", max: 220, long: true },
  { key: "pros_kicker", label: "Surtitre praticiens", group: "Encart praticiens", def: "Vous êtes praticien ?", max: 40 },
  { key: "pros_title", label: "Titre praticiens", group: "Encart praticiens", def: "Un cabinet dès 7 € de l’heure. Et des patients qui vous trouvent.", max: 90 },
  { key: "pros_text", label: "Texte praticiens", group: "Encart praticiens", def: "À l’heure, au forfait ou privatisé. Vos demandes arrivent dans votre cockpit, votre fiche passe sur l’écran de l’accueil.", max: 220, long: true },
] as const;

export type HomeKey = (typeof HOME_FIELDS)[number]["key"];
export type HomeContent = Record<HomeKey, string>;

export const HOME_DEFAULTS = Object.fromEntries(HOME_FIELDS.map((f) => [f.key, f.def])) as HomeContent;

export const normalizeHome = (v: unknown): HomeContent => {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const out = { ...HOME_DEFAULTS };
  HOME_FIELDS.forEach((f) => {
    const s = typeof o[f.key] === "string" ? (o[f.key] as string).trim() : "";
    if (s) out[f.key] = s;
  });
  return out;
};

// Espace insécable avant ? ! : pour éviter les retours à la ligne disgracieux
export const nbsp = (s: string) => s.replace(/ ([?!:;€])/g, "\u00A0$1").replace(/(\d) €/g, "$1\u00A0€");
