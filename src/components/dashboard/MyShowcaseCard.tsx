import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Copy, Download, ExternalLink, Inbox } from "lucide-react";
import QRCode from "qrcode";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

// Carte « Ma vitrine » du portail locataire : demandes reçues via la page publique, lien et QR à partager.

const SITE = "https://www.medsquare.be";

const MyShowcaseCard = ({ practitionerId, firstName }: { practitionerId: string; firstName: string }) => {
  const [leads, setLeads] = useState<number | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const url = `${SITE}/praticiens/${practitionerId}`;

  useEffect(() => {
    const since = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
    supabase
      .from("practitioner_notifications")
      .select("id", { count: "exact", head: true })
      .eq("practitioner_id", practitionerId)
      .eq("type", "lead")
      .gte("created_at", since)
      .then(({ count }) => setLeads(count ?? 0));
    QRCode.toDataURL(url, { width: 600, margin: 1, color: { dark: "#084734", light: "#ffffff" } }).then(setQr);
  }, [practitionerId, url]);

  const copy = async () => {
    await navigator.clipboard?.writeText(url);
    toast.success("Lien de votre page copié");
  };

  return (
    <div className="rounded-3xl bg-[#052E21] text-white p-6 md:p-7 grid md:grid-cols-[1fr_auto] gap-6 items-center">
      <div>
        <p className="text-sm font-semibold text-[#7FD6A8] mb-2">Ma vitrine sur medsquare.be</p>
        <div className="flex items-baseline gap-3 mb-2">
          <span className="font-display text-5xl font-semibold leading-none">{leads ?? "—"}</span>
          <span className="text-white/75 flex items-center gap-1.5"><Inbox className="h-4 w-4" />demande{leads === 1 ? "" : "s"} reçue{leads === 1 ? "" : "s"} ces 30 derniers jours</span>
        </div>
        <p className="text-sm text-white/70 max-w-xl mb-5">
          Les patients vous écrivent depuis votre page, la demande arrive dans votre boîte mail. Plus votre page circule
          (signature mail, réseaux, salle d'attente), plus vous recevez de demandes, {firstName}.
        </p>
        <div className="flex flex-wrap gap-2">
          <Link to={`/praticiens/${practitionerId}`} target="_blank">
            <Button className="rounded-full bg-white text-[#052E21] hover:bg-white/90"><ExternalLink className="h-4 w-4 mr-2" />Voir ma page</Button>
          </Link>
          <Button variant="outline" className="rounded-full bg-transparent border-[#7FD6A8] text-[#7FD6A8] hover:bg-white/10 hover:text-[#7FD6A8]" onClick={copy}>
            <Copy className="h-4 w-4 mr-2" />Copier le lien
          </Button>
          <Link to="/dashboard/profile">
            <Button variant="ghost" className="rounded-full text-white hover:bg-white/10 hover:text-white">Améliorer ma fiche</Button>
          </Link>
        </div>
      </div>
      {qr && (
        <div className="flex flex-col items-center gap-2">
          <img src={qr} alt="QR code vers votre page MedSquare" className="h-32 w-32 rounded-2xl bg-white p-2" />
          <a href={qr} download="qr-ma-page-medsquare.png" className="text-xs text-[#7FD6A8] inline-flex items-center gap-1 hover:underline">
            <Download className="h-3.5 w-3.5" />QR à imprimer
          </a>
        </div>
      )}
    </div>
  );
};

export default MyShowcaseCard;
