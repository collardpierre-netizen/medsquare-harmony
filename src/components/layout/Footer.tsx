import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Phone, Mail, MapPin, Facebook, Instagram, Linkedin, Twitter, Globe, Youtube } from "lucide-react";
import { openCookieSettings } from "@/lib/consent";
import { supabase } from "@/integrations/supabase/client";

interface MedsquareSocials {
  facebook?: string;
  instagram?: string;
  linkedin?: string;
  twitter?: string;
  youtube?: string;
  website?: string;
}

const SOCIAL_ITEMS: { key: keyof MedsquareSocials; icon: React.ElementType; label: string }[] = [
  { key: "facebook", icon: Facebook, label: "Facebook" },
  { key: "instagram", icon: Instagram, label: "Instagram" },
  { key: "linkedin", icon: Linkedin, label: "LinkedIn" },
  { key: "twitter", icon: Twitter, label: "Twitter / X" },
  { key: "youtube", icon: Youtube, label: "YouTube" },
  { key: "website", icon: Globe, label: "Site web" },
];

const Footer = () => {
  const [socials, setSocials] = useState<MedsquareSocials>({});

  useEffect(() => {
    supabase
      .from("settings")
      .select("value")
      .eq("key", "medsquare_socials")
      .maybeSingle()
      .then(({ data }) => {
        if (data?.value) setSocials(data.value as MedsquareSocials);
      });
  }, []);

  const activeSocials = SOCIAL_ITEMS.filter(({ key }) => socials[key]);

  return (
    <footer className="bg-foreground text-background">
      <div className="container mx-auto px-4 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Brand */}
          <div>
            <img src="/logo-medsquare.png" alt="Medsquare" className="h-12 w-auto mb-4 brightness-0 invert" />
            <p className="text-background/70 text-sm leading-relaxed mb-6">
              Centre paramédical pluridisciplinaire à Meslin-l'Évêque (Ath) :
              cabinets de consultation, salle polyvalente et cours collectifs.
            </p>
            {/* Social Links */}
            <div>
              <p className="text-sm text-background/50 mb-3">
                Suivez-nous
              </p>
              <div className="flex items-center gap-2 flex-wrap">
                {activeSocials.length > 0 ? (
                  activeSocials.map(({ key, icon: Icon, label }) => (
                    <a
                      key={key}
                      href={socials[key]}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center h-9 w-9 rounded-full bg-background/10 hover:bg-background/20 text-background/80 hover:text-background transition-all"
                      aria-label={label}
                    >
                      <Icon className="h-4 w-4" />
                    </a>
                  ))
                ) : (
                  <>
                    <span className="flex items-center justify-center h-9 w-9 rounded-full bg-background/10 text-background/30"><Facebook className="h-4 w-4" /></span>
                    <span className="flex items-center justify-center h-9 w-9 rounded-full bg-background/10 text-background/30"><Instagram className="h-4 w-4" /></span>
                    <span className="flex items-center justify-center h-9 w-9 rounded-full bg-background/10 text-background/30"><Linkedin className="h-4 w-4" /></span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Navigation */}
          <div>
            <h4 className="font-sans text-sm font-normal tracking-normal text-background/50 mb-4">Navigation</h4>
            <ul className="space-y-2">
              {[
                { label: "Accueil", href: "/" },
                { label: "Le Centre", href: "/centre" },
                { label: "Praticiens", href: "/praticiens" },
                { label: "Espaces", href: "/espaces" },
                { label: "Activités", href: "/activites" },
                { label: "Contact", href: "/contact" },
                { label: "Espace praticien", href: "/login" },
              ].map((link) => (
                <li key={link.href}>
                  <Link
                    to={link.href}
                    className="text-background/70 hover:text-background text-sm transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="font-sans text-sm font-normal tracking-normal text-background/50 mb-4">Contact</h4>
            <ul className="space-y-3">
              <li className="flex items-start gap-3 text-sm text-background/70">
                <Phone className="h-4 w-4 mt-0.5 shrink-0" />
                <a href="tel:+32498644130" className="hover:text-background transition-colors">+32 498 64 41 30</a>
              </li>
              <li className="flex items-start gap-3 text-sm text-background/70">
                <Mail className="h-4 w-4 mt-0.5 shrink-0" />
                <a href="mailto:medsquare7822@gmail.com" className="hover:text-background transition-colors break-all">medsquare7822@gmail.com</a>
              </li>
              <li className="flex items-start gap-3 text-sm text-background/70">
                <MapPin className="h-4 w-4 mt-0.5 shrink-0" />
                <span>25 rue de la Procession, 7822 Meslin-l'Évêque</span>
              </li>
            </ul>
          </div>

          {/* Horaires */}
          <div>
            <h4 className="font-sans text-sm font-normal tracking-normal text-background/50 mb-4">Horaires</h4>
            <ul className="space-y-2 text-sm text-background/70">
              <li className="flex justify-between">
                <span>Lun - Ven</span>
                <span>08h00 - 22h00</span>
              </li>
              <li className="flex justify-between">
                <span>Sam - Dim</span>
                <span>09h00 - 21h00</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-background/10 flex flex-col sm:flex-row justify-between gap-2">
          <p className="text-background/50 text-sm">
            © {new Date().getFullYear()} MedSquare SRL · BCE 1023.173.618 · non assujettie à la TVA
          </p>
          <p className="text-background/50 text-sm flex flex-wrap gap-x-4 gap-y-1">
            <Link to="/mentions-legales" className="hover:text-background">Mentions légales</Link>
            <Link to="/confidentialite" className="hover:text-background">Confidentialité</Link>
            <Link to="/cookies" className="hover:text-background">Cookies</Link>
            <button type="button" onClick={openCookieSettings} className="hover:text-background underline underline-offset-2">Gérer les cookies</button>
          </p>
          <p className="text-background/50 text-sm">25 rue de la Procession, 7822 Meslin-l'Évêque</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
