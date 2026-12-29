import { ReactNode, useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { openCookieSettings } from "@/lib/consent";

const NAV = [
  { to: "/beta/orientation", label: "Trouver un soin" },
  { to: "/praticiens", label: "Praticiens" },
  { to: "/activites", label: "Cours & ateliers" },
  { to: "/centre", label: "Le centre" },
  { to: "/beta/louer", label: "Pour les praticiens" },
];

export const BetaLogo = ({ className, light = true }: { className?: string; light?: boolean }) => (
  <img
    src={light ? "/logo-medsquare-white.png" : "/logo-medsquare-tight.png"}
    alt="MedSquare"
    className={cn("h-9 w-auto self-start object-contain object-left", className)}
  />
);

const BetaLayout = ({ children, dark = true, banner = true }: { children: ReactNode; dark?: boolean; banner?: boolean }) => {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);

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
      <header className={cn(dark ? "bg-[#052E21] text-white" : "bg-white text-[#0B1F17] border-b border-[#E3E5DE]")}>
        <div className="mx-auto max-w-[1320px] px-5 md:px-8 py-4 flex items-center justify-between gap-4">
          <Link to="/beta" aria-label="MedSquare, accueil">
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
            <Link to="/beta/login" className={cn("hidden md:inline px-2 py-2.5 text-[15px]", dark ? "text-[#C9DDD2]" : "text-[#3F5148]")}>
              Espace locataire
            </Link>
            <Link
              to="/beta/orientation"
              className="rounded-full bg-[#7FD6A8] text-[#052E21] px-4 md:px-5 py-3 text-[15px] font-semibold whitespace-nowrap"
            >
              Prendre rendez-vous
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
          <nav aria-label="Menu mobile" className="lg:hidden px-5 pb-5 flex flex-col gap-1 text-lg">
            {NAV.map((n) => (
              <Link key={n.to} to={n.to} className="py-3 border-b border-white/10">
                {n.label}
              </Link>
            ))}
            <Link to="/beta/login" className="py-3">
              Espace locataire
            </Link>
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
            </div>
            <div className="lg:col-span-3 flex flex-col gap-2.5 text-sm">
              <p className="text-[#7FD6A8] font-semibold">Nous trouver</p>
              <p className="leading-relaxed">
                MedSquare SRL · BCE BE 1023.173.618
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
              <Link to="/beta/orientation" className="hover:text-white">Trouver un soin</Link>
              <Link to="/praticiens" className="hover:text-white">Praticiens</Link>
              <Link to="/activites" className="hover:text-white">Cours & ateliers</Link>
              <Link to="/beta/louer" className="hover:text-white">Louer un espace</Link>
              <Link to="/beta/login" className="hover:text-white">Espace locataire</Link>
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
