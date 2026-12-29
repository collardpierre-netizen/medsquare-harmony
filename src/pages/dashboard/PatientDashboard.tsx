import { Link, NavLink, useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import NotificationBell from "@/components/dashboard/NotificationBell";
import { cn } from "@/lib/utils";
import { ReactNode } from "react";

// Espace patient : même en-tête et même pied de page que le site public, avec trois onglets.
const TABS = [
  { label: "Mon espace", href: "/dashboard" },
  { label: "Mes inscriptions", href: "/dashboard/registrations" },
  { label: "Mon profil", href: "/dashboard/profile" },
];

const PatientDashboardLayout = ({ children }: { children: ReactNode }) => {
  const { signOut } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#F6F5F0] text-[#0B1F17] flex flex-col">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#E3E5DE]">
        <div className="mx-auto max-w-[1180px] px-5 md:px-8 h-[72px] flex items-center gap-4">
          <Link to="/beta" aria-label="MedSquare, accueil" className="shrink-0">
            <img src="/logo-medsquare-tight.png" alt="MedSquare" className="h-8 md:h-9 w-auto object-contain" />
          </Link>
          <nav aria-label="Site" className="hidden md:flex items-center gap-1 text-[15px] ml-4 text-[#3F5148]">
            <Link to="/beta/orientation" className="px-3 py-2 rounded-full hover:bg-[#F6F5F0]">
              Trouver un soin
            </Link>
            <Link to="/beta/praticiens" className="px-3 py-2 rounded-full hover:bg-[#F6F5F0]">
              Praticiens
            </Link>
            <Link to="/beta/activites" className="px-3 py-2 rounded-full hover:bg-[#F6F5F0]">
              Cours & ateliers
            </Link>
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <NotificationBell />
            <button
              type="button"
              onClick={async () => {
                await signOut();
                navigate("/beta");
              }}
              className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm text-[#3F5148] hover:bg-[#F6F5F0]"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Se déconnecter</span>
            </button>
          </div>
        </div>
        <div className="mx-auto max-w-[1180px] px-5 md:px-8">
          <nav aria-label="Mon espace" className="flex gap-1 overflow-x-auto -mb-px">
            {TABS.map((t) => (
              <NavLink
                key={t.href}
                to={t.href}
                end
                className={({ isActive }) =>
                  cn(
                    "shrink-0 px-4 py-3 text-[15px] border-b-2 transition-colors",
                    isActive ? "border-[#084734] text-[#084734] font-semibold" : "border-transparent text-[#3F5148] hover:text-[#084734]",
                  )
                }
              >
                {t.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <div className="mx-auto max-w-[1180px] px-5 md:px-8 py-8 md:py-12">{children}</div>
      </main>

      <footer className="border-t border-[#E3E5DE] bg-white">
        <div className="mx-auto max-w-[1180px] px-5 md:px-8 py-6 flex flex-wrap justify-between gap-3 text-sm text-[#3F5148]">
          <p>MedSquare SRL · 25 rue de la Procession, 7822 Meslin-l’Évêque · +32 498 64 41 30</p>
          <div className="flex gap-4">
            <Link to="/confidentialite" className="hover:text-[#084734]">
              Confidentialité
            </Link>
            <Link to="/beta/contact" className="hover:text-[#084734]">
              Contact
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default PatientDashboardLayout;
