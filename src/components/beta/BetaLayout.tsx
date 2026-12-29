import { ReactNode, useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";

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
    className={cn("h-9 w-auto", className)}
  />
);

const BetaLayout = ({ children, dark = true }: { children: ReactNode; dark?: boolean }) => {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="min-h-screen bg-[#F6F5F0] text-[#0B1F17]">
      <div className="bg-[#7FD6A8] text-[#052E21] text-center text-sm py-2 px-4">
        Vous visitez la nouvelle version du site, en test.{" "}
        <Link to="/" className="font-semibold underline">
          Revenir au site actuel
        </Link>
      </div>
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
            <Link to="/login" className={cn("hidden md:inline px-2 py-2.5 text-[15px]", dark ? "text-[#C9DDD2]" : "text-[#3F5148]")}>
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
            <Link to="/login" className="py-3">
              Espace locataire
            </Link>
          </nav>
        )}
      </header>
      <main>{children}</main>
      <footer className="bg-[#052E21] text-[#C9DDD2]">
        <div className="mx-auto max-w-[1320px] px-5 md:px-8 py-12 flex flex-wrap gap-8 items-end justify-between">
          <div className="flex flex-col gap-3">
            <BetaLogo />
            <p className="text-sm">25 rue de la Procession · 7822 Meslin-l’Évêque (Ath)</p>
          </div>
          <nav aria-label="Pied de page" className="flex flex-wrap gap-6 text-sm">
            <Link to="/praticiens">Praticiens</Link>
            <Link to="/activites">Cours</Link>
            <Link to="/beta/louer">Louer un espace</Link>
            <Link to="/login">Espace locataire</Link>
            <Link to="/contact">Contact</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
};

export default BetaLayout;
