// Photos à la taille d'un écran : les originaux du téléphone (jusqu'à 5712 × 4284, 3,5 Mo) mettaient plusieurs secondes à s'afficher sur le boîtier.
const COTE_MAX = 1920;
export const photoEcran = (url: string): string =>
  url.includes("/storage/v1/object/public/")
    ? url.replace("/storage/v1/object/public/", "/storage/v1/render/image/public/") + (url.includes("?") ? "&" : "?") + `width=${COTE_MAX}&height=${COTE_MAX}&resize=contain&quality=80`
    : url;

// Charge et décode une photo d'avance, pour qu'elle s'affiche d'un coup
export const preparer = (src: string | null) => {
  if (!src) return;
  const i = new Image();
  i.src = photoEcran(src);
  i.decode?.().catch(() => {});
};
