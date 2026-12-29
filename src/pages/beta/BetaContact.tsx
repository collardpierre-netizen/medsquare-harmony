import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, Clock, Loader2, Mail, MapPin, Phone } from "lucide-react";
import BetaLayout from "@/components/beta/BetaLayout";
import PrivacyNote from "@/components/legal/PrivacyNote";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

// Contact : on oriente d'abord (patient, praticien, location), puis un vrai formulaire qui arrive dans la boîte du centre.

const TOPICS = [
  { id: "rdv", label: "Je cherche un praticien", hint: "Les rendez-vous se prennent avec le praticien lui-même.", to: "/beta/orientation", cta: "Trouver la bonne personne" },
  { id: "espace", label: "Je veux louer un espace", hint: "Disponibilités et tarifs en ligne, visite sur demande.", to: "/beta/louer", cta: "Voir les espaces" },
  { id: "cours", label: "Un cours ou un atelier", hint: "Inscription en ligne, avec ou sans compte.", to: "/beta/activites", cta: "Voir l’agenda" },
  { id: "autre", label: "Autre chose", hint: "Écrivez-nous, on vous répond rapidement.", to: null, cta: null },
] as const;

const field = "w-full h-12 rounded-xl border border-[#D8DDD5] bg-white px-4 text-[15px] outline-none focus:border-[#084734] focus:ring-4 focus:ring-[#7FD6A8]/30";

const BetaContact = () => {
  const [topic, setTopic] = useState<(typeof TOPICS)[number]["id"]>("autre");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  useEffect(() => {
    document.title = "Contact — MedSquare";
  }, []);
  const t = TOPICS.find((x) => x.id === topic)!;

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState("sending");
    const { error } = await supabase.functions.invoke("rental-inquiry", {
      body: { kind: "contact", name: f.get("name"), email: f.get("email"), phone: f.get("phone"), subject: t.label, message: f.get("message"), website: f.get("website") },
    });
    setState(error ? "error" : "sent");
  };

  return (
    <BetaLayout>
      <section className="bg-[#052E21] text-white">
        <div className="mx-auto max-w-[1320px] px-5 md:px-8 pt-10 pb-12 flex flex-col gap-5">
          <p className="text-sm font-semibold tracking-[0.08em] uppercase text-[#7FD6A8]">Contact</p>
          <h1 className="font-display text-[44px] md:text-[72px] font-semibold leading-[0.95] tracking-[-0.045em] max-w-[860px]">Une question ? On vous répond.</h1>
          <p className="text-[17px] text-[#C9DDD2] max-w-[600px]">Dites-nous ce que vous cherchez : souvent, la réponse est à un clic.</p>
        </div>
      </section>

      <div className="mx-auto max-w-[1320px] px-5 md:px-8 py-12 grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 flex flex-col gap-6">
          <div className="grid sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Votre demande">
            {TOPICS.map((x) => (
              <button
                key={x.id}
                type="button"
                role="radio"
                aria-checked={topic === x.id}
                onClick={() => setTopic(x.id)}
                className={cn(
                  "text-left rounded-[20px] border p-4 transition-colors",
                  topic === x.id ? "bg-[#052E21] border-[#052E21] text-white" : "bg-white border-[#E3E5DE] hover:border-[#084734]",
                )}
              >
                <p className="font-display text-lg font-semibold">{x.label}</p>
                <p className={cn("text-sm mt-1", topic === x.id ? "text-[#C9DDD2]" : "text-[#3F5148]")}>{x.hint}</p>
              </button>
            ))}
          </div>

          {t.to && (
            <Link to={t.to} className="rounded-[20px] bg-[#7FD6A8] text-[#052E21] p-5 flex items-center justify-between gap-4 font-semibold">
              <span>{t.cta}</span>
              <ArrowRight className="h-5 w-5" />
            </Link>
          )}

          <div className="rounded-[24px] bg-white border border-[#E3E5DE] p-6 md:p-7">
            <h2 className="font-display text-2xl font-semibold text-[#084734]">{t.to ? "Ou écrivez-nous" : "Écrivez-nous"}</h2>
            {state === "sent" ? (
              <div className="mt-5 flex gap-3 items-start rounded-2xl bg-[#DCE8E0] p-5 text-[#084734]">
                <Check className="h-5 w-5 mt-0.5 shrink-0" />
                <p>
                  <b>Message envoyé.</b> On vous répond par e-mail, en général sous 48 h.
                </p>
              </div>
            ) : (
              <form onSubmit={submit} className="mt-5 grid sm:grid-cols-2 gap-4">
                <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  Nom
                  <input name="name" required minLength={2} maxLength={120} className={field} autoComplete="name" />
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  E-mail
                  <input name="email" type="email" required maxLength={200} className={field} autoComplete="email" />
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-medium sm:col-span-2">
                  Téléphone <span className="font-normal text-[#3F5148]">(facultatif)</span>
                  <input name="phone" type="tel" maxLength={40} className={field} autoComplete="tel" />
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-medium sm:col-span-2">
                  Message
                  <textarea name="message" required minLength={5} maxLength={2000} rows={5} className={cn(field, "h-auto py-3 resize-y")} />
                </label>
                {state === "error" && <p className="sm:col-span-2 text-sm text-[#8A2B1E]">L’envoi n’a pas abouti. Réessayez, ou appelez-nous au +32 498 64 41 30.</p>}
                <button type="submit" disabled={state === "sending"} className="sm:col-span-2 rounded-full bg-[#084734] text-white py-4 font-semibold inline-flex justify-center items-center gap-2">
                  {state === "sending" && <Loader2 className="h-4 w-4 animate-spin" />}
                  Envoyer le message
                </button>
                <PrivacyNote className="sm:col-span-2 text-center" />
              </form>
            )}
          </div>
        </div>

        <aside className="lg:col-span-5 flex flex-col gap-4 lg:sticky lg:top-28">
          <div className="rounded-[24px] bg-[#052E21] text-white p-6 flex flex-col gap-4">
            <h2 className="font-display text-2xl font-semibold">MedSquare</h2>
            {[
              [Phone, "+32 498 64 41 30", "tel:+32498644130"],
              [Mail, "medsquare7822@gmail.com", "mailto:medsquare7822@gmail.com"],
              [MapPin, "Rue de la Procession 25, 7822 Meslin-l’Évêque", "https://www.google.com/maps/dir/?api=1&destination=25+rue+de+la+Procession+7822+Meslin-l%27%C3%89v%C3%AAque"],
              [Clock, "Lun – ven 08h00 – 22h00 · sam – dim 09h00 – 21h00", null],
            ].map(([Icon, label, href]: any) =>
              href ? (
                <a key={label} href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="flex gap-3 items-start text-[#C9DDD2] hover:text-white break-all">
                  <Icon className="h-5 w-5 text-[#7FD6A8] shrink-0 mt-0.5" aria-hidden />
                  {label}
                </a>
              ) : (
                <p key={label} className="flex gap-3 items-start text-[#C9DDD2]">
                  <Icon className="h-5 w-5 text-[#7FD6A8] shrink-0 mt-0.5" aria-hidden />
                  {label}
                </p>
              ),
            )}
          </div>
          <div className="rounded-[24px] bg-[#DCE8E0] p-6 text-[15px] text-[#1F3329] flex flex-col gap-2">
            <h3 className="font-display text-xl font-semibold text-[#084734]">Bon à savoir</h3>
            <p>Chaque praticien gère ses rendez-vous et ses tarifs : écrivez-lui directement depuis sa fiche.</p>
            <p>Parking gratuit sur place, cabinets de plain-pied.</p>
          </div>
        </aside>
      </div>
    </BetaLayout>
  );
};

export default BetaContact;
