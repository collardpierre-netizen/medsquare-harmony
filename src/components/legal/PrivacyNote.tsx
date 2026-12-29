import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

// Mention courte sous les formulaires qui collectent des données personnelles.
const PrivacyNote = ({ health = false, className }: { health?: boolean; className?: string }) => (
  <p className={cn("text-xs text-muted-foreground leading-relaxed", className)}>
    {health && "Inutile de détailler votre état de santé ici : vous en parlerez directement avec le praticien. "}
    Vos coordonnées servent uniquement à traiter cette demande.{" "}
    <Link to="/confidentialite" className="underline underline-offset-2">
      Politique de confidentialité
    </Link>
  </p>
);

export default PrivacyNote;
