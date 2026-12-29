import { ReactNode, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

// Mise en page commune aux écrans de connexion : panneau vert avec une vraie photo du centre, contenu à droite.
const AuthShell = ({ children }: { children: ReactNode }) => {
  const [photo, setPhoto] = useState<string | null>(null);
  useEffect(() => {
    supabase
      .from("rooms")
      .select("photos, capacity")
      .order("capacity", { ascending: false })
      .limit(1)
      .then(({ data }) => setPhoto((data as any[])?.[0]?.photos?.[0] || null));
  }, []);
  return (
    <div className="min-h-screen bg-[#F6F5F0] text-[#0B1F17] grid lg:grid-cols-2">
      <aside className="relative hidden lg:flex flex-col justify-between bg-[#052E21] text-white p-12 overflow-hidden">
        {photo && <img src={photo} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />}
        <div className="absolute inset-0 bg-gradient-to-b from-[#052E21]/40 via-[#052E21]/70 to-[#052E21]" />
        <Link to="/beta" className="relative">
          <img src="/logo-medsquare-white.png" alt="MedSquare" className="h-10 w-auto max-w-none object-contain" />
        </Link>
        <div className="relative flex flex-col gap-4 max-w-[480px]">
          <p className="text-xs font-semibold tracking-[0.08em] uppercase text-[#7FD6A8]">Espace locataire</p>
          <h1 className="font-display text-5xl font-semibold leading-[0.95] tracking-[-0.04em]">Vos salles, vos patients, vos cours. Au même endroit.</h1>
        </div>
        <p className="relative text-sm text-[#A9C9B8]">MedSquare SRL · 25 rue de la Procession, 7822 Meslin-l’Évêque</p>
      </aside>
      <main className="flex flex-col">
        <div className="flex items-center justify-between px-6 md:px-10 h-20">
          <Link to="/beta" className="lg:hidden">
            <img src="/logo-medsquare-tight.png" alt="MedSquare" className="h-8 w-auto max-w-none object-contain" />
          </Link>
          <Link to="/beta" className="ml-auto text-sm text-[#3F5148] hover:text-[#084734]">
            ← Retour au site
          </Link>
        </div>
        <div className="flex-1 flex items-center justify-center px-6 pb-16">
          <div className="w-full max-w-[440px] [&_input]:h-12 [&_input]:rounded-xl [&_input]:bg-white [&_button[type=submit]]:h-12 [&_button[type=submit]]:rounded-full">{children}</div>
        </div>
      </main>
    </div>
  );
};

export default AuthShell;
