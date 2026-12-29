import { useCallback, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Cookie } from "lucide-react";
import { cn } from "@/lib/utils";
import { readConsent, saveConsent, useConsent, useOpenCookieSettings } from "@/lib/consent";

// Bandeau de consentement. « Tout refuser » et « Tout accepter » ont le même poids visuel.
const CookieBanner = () => {
  const { pathname } = useLocation();
  const consent = useConsent();
  const [forced, setForced] = useState(false);
  const [details, setDetails] = useState(false);
  const [external, setExternal] = useState(() => readConsent()?.external ?? false);

  const reopen = useCallback(() => {
    setExternal(readConsent()?.external ?? false);
    setDetails(true);
    setForced(true);
  }, []);
  useOpenCookieSettings(reopen);

  // Pas de bandeau sur les écrans de la salle d'attente (Balooh) : ils n'intègrent aucun contenu tiers.
  if (pathname.startsWith("/widget/")) return null;
  if (consent && !forced) return null;

  const choose = (v: boolean) => {
    saveConsent(v);
    setForced(false);
    setDetails(false);
  };

  const btn = "rounded-full px-5 py-3 text-sm font-semibold border transition-colors";

  return (
    <>
    <div aria-hidden="true" className="fixed inset-0 z-[99] bg-gradient-to-t from-[#020F0A]/75 via-[#020F0A]/45 to-[#020F0A]/20 backdrop-blur-[2px] motion-safe:animate-in motion-safe:fade-in duration-300" />
    <div role="dialog" aria-modal="true" aria-labelledby="cookie-title" className="fixed inset-x-0 bottom-0 z-[100] p-3 sm:p-5 pointer-events-none">
      <div className="pointer-events-auto mx-auto max-w-[720px] rounded-[24px] bg-white text-[#0B1F17] shadow-[0_12px_40px_rgba(5,46,33,0.18)] border border-[#E3E5DE] p-5 sm:p-6 flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-3">
            <span className="h-11 w-11 shrink-0 rounded-full bg-[#DCE8E0] text-[#084734] grid place-items-center" aria-hidden="true">
              <Cookie className="h-6 w-6" strokeWidth={1.75} />
            </span>
            <p id="cookie-title" className="font-display text-xl font-semibold text-[#084734]">
              Un mot sur les cookies
            </p>
          </div>
          <p className="text-sm text-[#3F5148] leading-relaxed">
            Le site n’utilise ni mesure d’audience ni publicité. Il garde seulement ce qui est nécessaire pour fonctionner, comme votre connexion à l’espace
            locataire. Les cartes Google Maps et les vidéos intégrées viennent de services tiers qui peuvent déposer leurs propres cookies : elles ne
            s’affichent qu’avec votre accord.{" "}
            <Link to="/cookies" className="underline underline-offset-2 text-[#084734]">
              En savoir plus
            </Link>
          </p>
        </div>

        {details && (
          <div className="flex flex-col gap-2.5 rounded-2xl bg-[#F6F5F0] p-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-semibold text-sm">Nécessaires</p>
                <p className="text-xs text-[#3F5148]">Connexion, sécurité, mémorisation de ce choix. Toujours actifs.</p>
              </div>
              <span className="text-xs font-semibold text-[#084734] shrink-0 mt-0.5">Toujours actifs</span>
            </div>
            <label className="flex items-start justify-between gap-4 cursor-pointer">
              <span>
                <span className="block font-semibold text-sm">Contenus externes</span>
                <span className="block text-xs text-[#3F5148]">Cartes Google Maps et vidéos intégrées (Google, YouTube ou autre hébergeur).</span>
              </span>
              <input
                type="checkbox"
                role="switch"
                aria-checked={external}
                checked={external}
                onChange={(e) => setExternal(e.target.checked)}
                className="mt-1 h-5 w-9 shrink-0 appearance-none rounded-full bg-[#C9D3CC] checked:bg-[#084734] relative cursor-pointer transition-colors before:content-[''] before:absolute before:top-0.5 before:left-0.5 before:h-4 before:w-4 before:rounded-full before:bg-white before:transition-transform checked:before:translate-x-4"
              />
            </label>
          </div>
        )}

        <div className="flex flex-wrap gap-2.5 justify-end">
          {details ? (
            <button type="button" onClick={() => choose(external)} className={cn(btn, "bg-[#084734] border-[#084734] text-white")}>
              Enregistrer mon choix
            </button>
          ) : (
            <>
              <button type="button" onClick={() => setDetails(true)} className={cn(btn, "border-transparent text-[#084734] underline underline-offset-4 px-2 mr-auto")}>
                Personnaliser
              </button>
              <button type="button" onClick={() => choose(false)} className={cn(btn, "border-[#084734] text-[#084734] bg-white")}>
                Tout refuser
              </button>
              <button type="button" onClick={() => choose(true)} className={cn(btn, "border-[#084734] bg-[#084734] text-white")}>
                Tout accepter
              </button>
            </>
          )}
        </div>
      </div>
    </div>
    </>
  );
};

export default CookieBanner;
