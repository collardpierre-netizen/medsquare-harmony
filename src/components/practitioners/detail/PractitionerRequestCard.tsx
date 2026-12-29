import { useState } from "react";
import { Check, ExternalLink, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import PrivacyNote from "@/components/legal/PrivacyNote";
import { cn } from "@/lib/utils";

interface Props {
  practitionerId: string;
  firstName: string;
  acceptsNewPatients: boolean;
  externalBookingUrl: string | null;
  hasCourses: boolean;
  className?: string;
}

const REASONS = [
  { value: "rdv", label: "Un rendez-vous" },
  { value: "info", label: "Une question" },
  { value: "cours", label: "Un cours" },
];

const MOMENTS = ["Matin", "Après-midi", "Soir", "Week-end"];

const Chip = ({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={cn(
      "rounded-full px-3.5 py-2 text-sm font-medium border transition-colors",
      active ? "bg-primary text-primary-foreground border-primary" : "bg-background text-primary border-border hover:border-primary/40",
    )}
  >
    {children}
  </button>
);

const PractitionerRequestCard = ({ practitionerId, firstName, acceptsNewPatients, externalBookingUrl, hasCourses, className }: Props) => {
  const reasons = hasCourses ? REASONS : REASONS.filter((r) => r.value !== "cours");
  const [reason, setReason] = useState("rdv");
  const [moments, setMoments] = useState<string[]>([]);
  const [form, setForm] = useState({ name: "", email: "", phone: "", message: "", website: "" });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const toggleMoment = (m: string) => setMoments((ms) => (ms.includes(m) ? ms.filter((x) => x !== m) : [...ms, m]));
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.name.trim().length < 2) return toast.error("Indiquez votre nom.");
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return toast.error("Adresse e-mail invalide.");
    if (form.message.trim().length < 10) return toast.error("Quelques mots de plus dans votre message (10 caractères minimum).");

    setSending(true);
    const { error } = await supabase.functions.invoke("contact-practitioner", {
      body: {
        practitioner_id: practitionerId,
        reason,
        preferred_slot: moments.join(", "),
        sender_name: form.name.trim(),
        sender_email: form.email.trim(),
        sender_phone: form.phone.trim() || undefined,
        message: form.message.trim(),
        website: form.website,
      },
    });
    setSending(false);
    if (error) {
      toast.error("L'envoi n'a pas abouti. Réessayez dans un instant ou contactez l'accueil du centre.");
      return;
    }
    setSent(true);
  };

  return (
    <div id="demande" className={cn("rounded-3xl border border-border bg-card p-6 scroll-mt-24", className)}>
      {sent ? (
        <div className="py-6 text-center">
          <div className="mx-auto h-12 w-12 rounded-full bg-secondary text-primary grid place-items-center mb-4">
            <Check className="h-6 w-6" />
          </div>
          <h3 className="font-display text-2xl font-semibold mb-2">Demande envoyée</h3>
          <p className="text-muted-foreground text-sm">
            {firstName} reçoit votre message directement et vous répond par e-mail ou par téléphone.
          </p>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-2 mb-1">
            <span className={cn("h-2 w-2 rounded-full", acceptsNewPatients ? "bg-emerald-500" : "bg-amber-500")} />
            <span className="text-xs font-medium text-muted-foreground">
              {acceptsNewPatients ? "Accepte de nouveaux patients" : "Liste d'attente pour les nouveaux patients"}
            </span>
          </div>
          <h2 className="font-display text-2xl font-semibold mb-4">Écrire à {firstName}</h2>

          {externalBookingUrl && (
            <a href={externalBookingUrl} target="_blank" rel="noopener noreferrer" className="block mb-4">
              <Button size="lg" className="w-full rounded-full h-12">
                <ExternalLink className="h-4 w-4 mr-2" />
                Réserver en ligne
              </Button>
            </a>
          )}

          <form onSubmit={submit} className="space-y-4" noValidate>
            <fieldset>
              <legend className="text-sm font-medium mb-2">Vous souhaitez</legend>
              <div className="flex flex-wrap gap-2">
                {reasons.map((r) => (
                  <Chip key={r.value} active={reason === r.value} onClick={() => setReason(r.value)}>{r.label}</Chip>
                ))}
              </div>
            </fieldset>
            {reason !== "info" && (
              <fieldset>
                <legend className="text-sm font-medium mb-2">Vos disponibilités</legend>
                <div className="flex flex-wrap gap-2">
                  {MOMENTS.map((m) => (
                    <Chip key={m} active={moments.includes(m)} onClick={() => toggleMoment(m)}>{m}</Chip>
                  ))}
                </div>
              </fieldset>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 space-y-1.5">
                <label htmlFor="rq-name" className="text-sm font-medium">Nom et prénom</label>
                <Input id="rq-name" value={form.name} onChange={set("name")} autoComplete="name" />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="rq-email" className="text-sm font-medium">E-mail</label>
                <Input id="rq-email" type="email" value={form.email} onChange={set("email")} autoComplete="email" />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="rq-phone" className="text-sm font-medium">Téléphone</label>
                <Input id="rq-phone" type="tel" value={form.phone} onChange={set("phone")} autoComplete="tel" />
              </div>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="rq-msg" className="text-sm font-medium">Votre message</label>
              <Textarea
                id="rq-msg"
                rows={3}
                value={form.message}
                onChange={set("message")}
                placeholder={reason === "info" ? "Votre question…" : "En quelques mots, ce qui vous amène…"}
              />
            </div>
            <div aria-hidden="true" className="absolute -left-[9999px] h-0 overflow-hidden">
              <label htmlFor="rq-website">Site web</label>
              <input id="rq-website" tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} />
            </div>
            <Button type="submit" size="lg" variant={externalBookingUrl ? "outline" : "default"} className="w-full rounded-full h-12" disabled={sending}>
              {sending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
              Envoyer ma demande
            </Button>
            <PrivacyNote health />
            <p className="text-xs text-muted-foreground text-center">
              Votre message part directement chez {firstName}. Pas de compte à créer.
            </p>
          </form>
        </>
      )}
    </div>
  );
};

export default PractitionerRequestCard;
