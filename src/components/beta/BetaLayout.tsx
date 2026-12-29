import { ReactNode, useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Facebook, Globe, Instagram, Linkedin, Menu, Twitter, X, Youtube } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { openCookieSettings } from "@/lib/consent";

const NAV = [
  { to: "/orientation", label: "Trouver un soin" },
  { to: "/praticiens", label: "Praticiens" },
  { to: "/activites", label: "Cours & ateliers" },
  { to: "/centre", label: "Le centre" },
  { to: "/louer", label: "Pour les praticiens" },
];

export const BetaLogo = ({ className, light = true }: { className?: string; light?: boolean }) => (
  <img
    src={light ? "/logo-medsquare-white.png" : "/logo-medsquare-tight.png"}
    alt="MedSquare"
    className={cn("h-9 w-auto self-start object-contain object-left", className)}
  />
);

const SOCIALS = [
  ["facebook", Facebook, "Facebook"],
  ["instagram", Instagram, "Instagram"],
  ["linkedin", Linkedin, "LinkedIn"],
  ["twitter", Twitter, "X"],
  ["youtube", Youtube, "YouTube"],
  ["website", Globe, "Site web"],
] as const;

// Réseaux sociaux réglés dans Paramètres du site → Réseaux
const useSocials = () => {
  const [v, setV] = useState<Record<string, string>>({});
  useEffect(() => {
    supabase
      .from("settings")
      .select("value")
      .eq("key", "medsquare_socials")
      .maybeSingle()
      .then(({ data }) => data?.value && setV(data.value as Record<string, string>));
  }, []);
  return v;
};

const BetaLayout = ({ children, dark = true, banner = false }: { children: ReactNode; dark?: boolean; banner?: boolean }) => {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const socials = useSocials();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  // Menu mobile ouvert : on bloque le défilement de la page derrière
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const h = document.querySelector("header")?.getBoundingClientRect().bottom;
    if (h) document.documentElement.style.setProperty("--hdr", `${Math.round(h)}px`);
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <div className="min-h-screen bg-[#F6F5F0] text-[#0B1F17]">
      {banner && (
      <div className="bg-[#7FD6A8] text-[#052E21] text-center text-sm py-2 px-4">
          Vous visitez la nouvelle version du site, en test.{" "}
          <Link to="/" className="font-semibold underline">
            Revenir au site actuel
          </Link>
        </div>
      )}
      <header className={cn("sticky top-0 z-50 transition-shadow", scrolled && "shadow-[0_6px_24px_rgba(5,46,33,0.12)]", dark ? "bg-[#052E21] text-white" : "bg-white/95 backdrop-blur text-[#0B1F17] border-b border-[#E3E5DE]")}>
        <div className="mx-auto max-w-[1320px] px-5 md:px-8 py-4 flex items-center justify-between gap-4">
          <Link to="/" aria-label="MedSquare, accueil">
            <BetaLogo light={dark} />
          </Link>
          <nav aria-label="Navigation principale" className="hidden lg:flex items-center gap-1 text-[15px]">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                className={({ isActive }) =>
                  cn("px-3.5 py-2.5 rounded-full transition-colors", isActive ? (dark ? "bg-[#0D3D2E]" : "bg-[#DCE8E0]") : "hover:opacity-80")
                }
              >
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/login" className={cn("hidden md:inline px-2 py-2.5 text-[15px]", dark ? "text-[#C9DDD2]" : "text-[#3F5148]")}>
              Espace locataire
            </Link>
            <Link
              to="/orientation"
              className="rounded-full bg-[#7FD6A8] text-[#052E21] px-4 md:px-5 py-2.5 md:py-3 text-[15px] font-semibold whitespace-nowrap"
            >
              <span className="sm:hidden">Rendez-vous</span>
              <span className="hidden sm:inline">Prendre rendez-vous</span>
            </Link>
            <button
              type="button"
              className="lg:hidden h-11 w-11 rounded-full grid place-items-center"
              aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
        {open && (
          <nav
            aria-label="Menu mobile"
            className={cn(
              "lg:hidden fixed inset-x-0 bottom-0 top-[var(--hdr,76px)] overflow-y-auto px-5 pt-2 pb-8 flex flex-col",
              dark ? "bg-[#052E21] text-white" : "bg-white text-[#0B1F17]",
            )}
          >
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                className={({ isActive }) =>
                  cn("py-4 text-2xl font-display font-semibold border-b", dark ? "border-white/10" : "border-[#E3E5DE]", isActive && "text-[#7FD6A8]")
                }
              >
                {n.label}
              </NavLink>
            ))}
            <div className="mt-6 flex flex-col gap-3">
              <Link to="/orientation" className="rounded-full bg-[#7FD6A8] text-[#052E21] py-4 text-center font-semibold">
                Prendre rendez-vous
              </Link>
              <Link to="/login" className={cn("rounded-full border py-4 text-center font-semibold", dark ? "border-[#2C6B55]" : "border-[#C9D3CC]")}>
                Espace locataire
              </Link>
              <a href="tel:+32498644130" className={cn("text-center py-2 text-sm", dark ? "text-[#C9DDD2]" : "text-[#3F5148]")}>
                +32 498 64 41 30 · 25 rue de la Procession, Meslin-l’Évêque
              </a>
            </div>
          </nav>
        )}
      </header>
      <main>{children}</main>
      <footer className="bg-[#052E21] text-[#C9DDD2]">
        <div className="mx-auto max-w-[1320px] px-5 md:px-8 pt-14 pb-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-4 flex flex-col gap-4 items-start">
              <BetaLogo className="h-10" />
              <p className="text-sm leading-relaxed max-w-[320px]">
                Centre paramédical pluridisciplinaire à Meslin-l’Évêque (Ath) : cabinets de consultation, salle polyvalente et cours collectifs.
              </p>
              {SOCIALS.some(([k]) => socials[k]) && (
                <div className="flex gap-2">
                  {SOCIALS.filter(([k]) => socials[k]).map(([k, Icon, label]) => (
                    <a key={k} href={socials[k]} target="_blank" rel="noreferrer" aria-label={label} className="h-10 w-10 rounded-full border border-[#1E5C48] grid place-items-center hover:bg-[#0D3D2E] hover:text-white">
                      <Icon className="h-4 w-4" />
                    </a>
                  ))}
                </div>
              )}
            </div>
            <div className="lg:col-span-3 flex flex-col gap-2.5 text-sm">
              <p className="text-[#7FD6A8] font-semibold">Nous trouver</p>
              <p className="leading-relaxed">
                MedSquare SRL · BCE 1023.173.618 · non assujettie à la TVA
                <br />
                25 rue de la Procession
                <br />
                7822 Meslin-l’Évêque (Ath)
              </p>
              <a
                href="https://www.google.com/maps/dir/?api=1&destination=25+rue+de+la+Procession+7822+Meslin-l%27%C3%89v%C3%AAque"
                target="_blank"
                rel="noreferrer"
                className="text-white underline underline-offset-4"
              >
                Itinéraire
              </a>
            </div>
            <div className="lg:col-span-3 flex flex-col gap-2.5 text-sm">
              <p className="text-[#7FD6A8] font-semibold">Contact</p>
              <a href="tel:+32498644130" className="hover:text-white">+32 498 64 41 30</a>
              <a href="mailto:medsquare7822@gmail.com" className="hover:text-white break-all">medsquare7822@gmail.com</a>
              <p className="text-[#7FD6A8] font-semibold mt-3">Horaires</p>
              <p>Lun – ven · 08h00 – 22h00</p>
              <p>Sam – dim · 09h00 – 21h00</p>
            </div>
            <nav aria-label="Pied de page" className="lg:col-span-2 flex flex-col gap-2.5 text-sm">
              <p className="text-[#7FD6A8] font-semibold">Le site</p>
              <Link to="/orientation" className="hover:text-white">Trouver un soin</Link>
              <Link to="/praticiens" className="hover:text-white">Praticiens</Link>
              <Link to="/activites" className="hover:text-white">Cours & ateliers</Link>
              <Link to="/louer" className="hover:text-white">Louer un espace</Link>
              <Link to="/login" className="hover:text-white">Espace locataire</Link>
              <Link to="/contact" className="hover:text-white">Contact</Link>
            </nav>
          </div>
          <div className="mt-12 pt-6 border-t border-[#1E5C48] flex flex-wrap justify-between gap-3 text-xs text-[#A9C9B8]">
            <p>© {new Date().getFullYear()} MedSquare SRL · 25 rue de la Procession, 7822 Meslin-l’Évêque</p>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              <Link to="/mentions-legales" className="hover:text-white">Mentions légales</Link>
              <Link to="/confidentialite" className="hover:text-white">Confidentialité</Link>
              <Link to="/cookies" className="hover:text-white">Cookies</Link>
              <button type="button" onClick={openCookieSettings} className="hover:text-white underline underline-offset-2">Gérer les cookies</button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default BetaLayout;
