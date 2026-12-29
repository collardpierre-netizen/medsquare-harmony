import { IframeHTMLAttributes } from "react";
import { MapPin, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import { saveConsent, useConsent } from "@/lib/consent";

// Affiche un contenu tiers (carte, vidéo) seulement après accord ; sinon un encart pour l'activer.
type Props = IframeHTMLAttributes<HTMLIFrameElement> & { kind?: "map" | "video"; placeholderClassName?: string };

const ConsentEmbed = ({ kind = "map", placeholderClassName, className, style, ...iframe }: Props) => {
  const consent = useConsent();
  if (consent?.external) return <iframe className={className} style={style} {...iframe} />;

  const Icon = kind === "map" ? MapPin : Play;
  return (
    <div
      className={cn("flex flex-col items-center justify-center gap-3 bg-[#DCE8E0] text-[#084734] text-center p-6", className, placeholderClassName)}
      style={style}
    >
      <Icon className="h-8 w-8" aria-hidden />
      <p className="text-sm max-w-[340px] text-[#3F5148]">
        {kind === "map"
          ? "La carte est fournie par Google Maps, qui peut déposer des cookies."
          : "La vidéo est hébergée par un service tiers, qui peut déposer des cookies."}
      </p>
      <button type="button" onClick={() => saveConsent(true)} className="rounded-full bg-[#084734] text-white px-5 py-2.5 text-sm font-semibold">
        {kind === "map" ? "Afficher la carte" : "Afficher la vidéo"}
      </button>
      {kind === "map" && (
        <a
          href="https://www.google.com/maps/dir/?api=1&destination=25+rue+de+la+Procession+7822+Meslin-l%27%C3%89v%C3%AAque"
          target="_blank"
          rel="noreferrer"
          className="text-xs underline underline-offset-2"
        >
          Ou ouvrir l’itinéraire dans Google Maps
        </a>
      )}
    </div>
  );
};

export default ConsentEmbed;
