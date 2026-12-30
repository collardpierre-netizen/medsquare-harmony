/** Bêta « grille par jour » de la vue Occupation : désactivée par défaut, mémorisée par navigateur. */
const KEY = "medsquare.beta.occupancyGrid";

export const isOccupancyBetaOn = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};

export const setOccupancyBeta = (on: boolean) => {
  try {
    if (on) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    // stockage indisponible : le choix vaut pour la page en cours
  }
};
