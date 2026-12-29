import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowRight, Check, Loader2, Phone } from "lucide-react";
import { toast } from "sonner";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import {
  AvailabilityBooking,
  RoomFreeSummary,
  isRoomRentableNow,
  summarizeRoomAvailability,
} from "@/lib/roomAvailability";

interface PricingItem {
  label: string;
  price: number;
}

interface Room {
  id: string;
  name: string;
  description: string | null;
  capacity: number | null;
  surface_area: number | null;
  floor: string | null;
  hourly_rate: number | null;
  equipment: string[] | null;
  photos: string[] | null;
  pricing: PricingItem[] | null;
  opening_hours: any;
  privatized_from: string | null;
  privatized_until: string | null;
  assigned_practitioner_id: string | null;
}

type Formula = "heure" | "forfait";

const FORMULAS = [
  "À l'heure, pour essayer",
  "Quelques heures par semaine",
  "1 à 5 jours par semaine",
  "Privatisation d'un cabinet",
  "Je ne sais pas encore",
];

const PHONE = "+32 498 64 41 30";

const floorLabel = (f: string | null) => (!f ? null : f === "RDC" ? "rez-de-chaussée" : `${f} étage`);

const Louer = () => {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [bookings, setBookings] = useState<AvailabilityBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [formula, setFormula] = useState<Formula>("heure");

  // Formulaire de visite
  const [form, setForm] = useState({
    name: "",
    profession: "",
    email: "",
    phone: "",
    space: "",
    formula: FORMULAS[0],
    message: "",
    website: "",
  });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    document.title = "Louer un cabinet à Ath — MedSquare";
    (async () => {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const end = new Date(start.getTime() + 8 * 24 * 3600 * 1000);
      const [r, b] = await Promise.all([
        supabase
          .from("rooms")
          .select(
            "id, name, description, capacity, surface_area, floor, hourly_rate, equipment, photos, pricing, opening_hours, privatized_from, privatized_until, assigned_practitioner_id",
          )
          .eq("is_available", true)
          .order("name"),
        supabase
          .from("bookings")
          .select("room_id, start_time, end_time")
          .gte("end_time", start.toISOString())
          .lte("start_time", end.toISOString())
          .in("status", ["confirmed", "pending"]),
      ]);
      setRooms(((r.data as unknown as Room[]) || []).filter(isRoomRentableNow));
      setBookings((b.data as AvailabilityBooking[]) || []);
      setLoading(false);
    })();
  }, []);

  const withAvailability = useMemo(() => {
    const list = rooms.map((room) => ({ room, free: summarizeRoomAvailability(room, bookings) as RoomFreeSummary }));
    return list.sort((a, b) => b.free.freeHours - a.free.freeHours);
  }, [rooms, bookings]);

  const minHourly = useMemo(() => {
    const rates = rooms.map((r) => r.hourly_rate).filter((x): x is number => !!x && x > 0);
    return rates.length ? Math.min(...rates) : null;
  }, [rooms]);

  const location = useLocation();
  useEffect(() => {
    if (!loading && location.hash) {
      document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [loading, location.hash]);

  const totalFree = withAvailability.reduce((s, x) => s + x.free.freeHours, 0);

  const pickSpace = (name: string) => {
    setForm((f) => ({ ...f, space: name }));
    document.getElementById("visite")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.name.trim().length < 2 || !/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      toast.error("Indiquez votre nom et une adresse e-mail valide.");
      return;
    }
    setSending(true);
    const { error } = await supabase.functions.invoke("rental-inquiry", { body: form });
    setSending(false);
    if (error) {
      toast.error(`Envoi impossible pour le moment. Appelez-nous au ${PHONE}.`);
      return;
    }
    setSent(true);
  };

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <Layout>
      {/* En-tête */}
      <section className="bg-[#052E21] text-white">
        <div className="container mx-auto px-4 py-16 md:py-20 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7">
            <p className="text-sm font-semibold text-[#7FD6A8] mb-4 tracking-wide">POUR LES PRATICIENS, THÉRAPEUTES ET ANIMATEURS</p>
            <h1 className="font-display font-semibold text-4xl md:text-6xl leading-[1.02] tracking-tight mb-6 text-balance">
              Votre cabinet à Ath, dès la semaine prochaine.
            </h1>
            <p className="text-lg text-white/75 leading-relaxed max-w-xl mb-8">
              À l'heure pour tester, au forfait pour vous installer. Réservation en ligne, parking pour vos patients,
              et une vitrine sur medsquare.be qui vous envoie directement les demandes de rendez-vous.
            </p>
            <div className="flex flex-wrap gap-3">
              <a href="#dispo">
                <Button size="lg" className="h-12 px-6 rounded-full bg-[#7FD6A8] text-[#052E21] hover:bg-[#9BE2BC]">
                  Voir ce qui est libre
                </Button>
              </a>
              <a href="#visite">
                <Button size="lg" variant="outline" className="h-12 px-6 rounded-full border-[#7FD6A8] text-[#7FD6A8] bg-transparent hover:bg-white/10 hover:text-[#7FD6A8]">
                  Planifier une visite
                </Button>
              </a>
            </div>
          </div>
          <dl className="lg:col-span-5 grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-white/[0.07] p-4 md:p-5">
              <dd className="font-display text-3xl md:text-4xl font-semibold text-[#7FD6A8]">{loading ? "—" : withAvailability.length}</dd>
              <dt className="text-xs md:text-sm text-white/70 mt-1">espaces avec des heures libres</dt>
            </div>
            <div className="rounded-2xl bg-white/[0.07] p-4 md:p-5">
              <dd className="font-display text-3xl md:text-4xl font-semibold text-[#7FD6A8]">{minHourly ? `${minHourly} €` : "—"}</dd>
              <dt className="text-xs md:text-sm text-white/70 mt-1">de l'heure, dès (HTVA)</dt>
            </div>
            <div className="rounded-2xl bg-white/[0.07] p-4 md:p-5">
              <dd className="font-display text-3xl md:text-4xl font-semibold text-[#7FD6A8]">{loading ? "—" : `${totalFree} h`}</dd>
              <dt className="text-xs md:text-sm text-white/70 mt-1">libres ces 7 prochains jours</dt>
            </div>
          </dl>
        </div>
      </section>

      {/* Disponibilités */}
      <section id="dispo" className="container mx-auto px-4 py-16 md:py-20 scroll-mt-20">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-5 mb-10">
          <div>
            <h2 className="font-display font-semibold text-3xl md:text-5xl tracking-tight mb-3">Libre cette semaine</h2>
            <p className="text-muted-foreground">Calculé en direct à partir de l'agenda du centre. Tarifs HTVA.</p>
          </div>
          <div role="group" aria-label="Formule" className="inline-flex bg-card rounded-full p-1 self-start border border-border">
            {(["heure", "forfait"] as Formula[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFormula(f)}
                aria-pressed={formula === f}
                className={cn(
                  "rounded-full px-4 py-2 text-sm transition-colors",
                  formula === f ? "bg-primary text-primary-foreground" : "text-primary hover:bg-muted",
                )}
              >
                {f === "heure" ? "À l'heure" : "Forfaits"}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-[520px] rounded-3xl bg-muted animate-pulse" />
            ))}
          </div>
        ) : withAvailability.length === 0 ? (
          <p className="text-muted-foreground">Tous les espaces sont occupés en ce moment. Laissez-nous vos coordonnées ci-dessous, on vous prévient dès qu'une place se libère.</p>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {withAvailability.map(({ room, free }) => {
              const pct = free.openHours ? Math.round((free.freeHours / free.openHours) * 100) : 0;
              const packages = (room.pricing || []).filter((p) => p && p.price > 0);
              const cheapest = packages.length ? packages.reduce((a, b) => (b.price < a.price ? b : a)) : null;
              const meta = [floorLabel(room.floor), room.surface_area ? `${room.surface_area} m²` : null, room.capacity ? `${room.capacity} pers.` : null]
                .filter(Boolean)
                .join(" · ");
              return (
                <article key={room.id} className="bg-card rounded-3xl overflow-hidden flex flex-col border border-border/60">
                  <Link to={`/espaces/${room.id}`} className="block aspect-[4/3] bg-muted overflow-hidden">
                    {room.photos?.[0] && (
                      <img src={room.photos[0]} alt={room.name} className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-700" loading="lazy" />
                    )}
                  </Link>
                  <div className="p-6 flex flex-col gap-4 flex-1">
                    <div>
                      <div className="flex items-baseline justify-between gap-3">
                        <h3 className="font-display text-2xl font-semibold text-primary">{room.name}</h3>
                        <span className="text-xs text-muted-foreground text-right">{meta}</span>
                      </div>
                      {room.description && <p className="text-sm text-muted-foreground mt-2 line-clamp-2">{room.description}</p>}
                    </div>

                    {(room.equipment || []).length > 0 && (
                      <ul className="flex flex-wrap gap-1.5">
                        {(room.equipment || []).slice(0, 4).map((eq) => (
                          <li key={eq} className="text-xs rounded-full border border-border px-2.5 py-1">{eq}</li>
                        ))}
                      </ul>
                    )}

                    <div>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="font-semibold text-primary">{free.freeHours} h libres sur 7 jours</span>
                        <span className="text-muted-foreground">libre à {pct} %</span>
                      </div>
                      <div className="h-2 rounded-full bg-secondary">
                        <div className="h-2 rounded-full bg-primary" style={{ width: `${pct}%` }} />
                      </div>
                      {free.slots.length > 0 && (
                        <ul className="flex flex-wrap gap-1.5 mt-3" aria-label="Plages libres">
                          {free.slots.slice(0, 5).map((s) => (
                            <li key={s.key} className="text-xs font-medium rounded-full bg-secondary text-primary px-2.5 py-1">{s.label}</li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="mt-auto pt-3 border-t border-border/70">
                      {formula === "heure" ? (
                        <p className="text-sm">
                          <span className="font-display text-2xl font-semibold text-primary">{room.hourly_rate ?? "—"} €</span> / heure HTVA
                        </p>
                      ) : cheapest ? (
                        <div className="text-sm space-y-1">
                          {packages.slice(0, 3).map((p) => (
                            <div key={p.label} className="flex justify-between"><span className="text-muted-foreground">{p.label}</span><span className="font-semibold tabular-nums">{p.price} €</span></div>
                          ))}
                          <Link to={`/espaces/${room.id}#tarifs`} className="text-xs font-semibold text-primary hover:underline">Tous les forfaits</Link>
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground">Forfaits sur demande</p>
                      )}
                      <div className="flex gap-2 mt-4">
                        <Button className="rounded-full flex-1" onClick={() => pickSpace(room.name)}>Je suis intéressé</Button>
                        <Link to={`/espaces/${room.id}`}>
                          <Button variant="outline" className="rounded-full">Détails</Button>
                        </Link>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* L'écosystème */}
      <section className="bg-card border-y border-border">
        <div className="container mx-auto px-4 py-16 md:py-20 grid lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4">
            <h2 className="font-display font-semibold text-3xl md:text-4xl tracking-tight mb-4 text-balance">Plus qu'un cabinet : de quoi remplir votre agenda.</h2>
            <p className="text-muted-foreground leading-relaxed">Chaque locataire profite des outils du centre, sans abonnement en plus.</p>
          </div>
          <ul className="lg:col-span-8 grid sm:grid-cols-2 gap-x-8 gap-y-6">
            {[
              ["Votre page sur medsquare.be", "Photo, spécialités, tarifs, avis et questions : une vitrine soignée que vous partagez d'un lien."],
              ["Les demandes arrivent chez vous", "Les patients vous écrivent depuis votre page, la demande tombe directement dans votre boîte mail."],
              ["Vos cours réservables en ligne", "Inscriptions, liste d'attente, rappels : vos ateliers se remplissent sans tableau Excel."],
              ["À l'écran dans le centre", "Vos créneaux et vos cours passent sur les écrans de l'accueil, devant chaque patient qui attend."],
              ["Un portail pour tout gérer", "Réservations de salle, factures, documents et export de votre journée, au même endroit."],
              ["Des confrères dans le couloir", "Psychologues, kinésiologues, thérapeutes, profs de yoga : des disciplines complémentaires sous le même toit."],
            ].map(([t, d]) => (
              <li key={t} className="flex gap-3">
                <span className="mt-1 h-6 w-6 shrink-0 rounded-full bg-secondary text-primary grid place-items-center"><Check className="h-3.5 w-3.5" /></span>
                <div>
                  <h3 className="font-sans text-base font-semibold tracking-normal">{t}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed mt-1">{d}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Visite */}
      <section id="visite" className="container mx-auto px-4 py-16 md:py-20 scroll-mt-20">
        <div className="grid lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5">
            <h2 className="font-display font-semibold text-3xl md:text-5xl tracking-tight mb-4">Venez voir.</h2>
            <p className="text-muted-foreground leading-relaxed mb-6">
              Vingt minutes suffisent pour faire le tour, essayer un cabinet et parler formule. Laissez vos coordonnées,
              on vous rappelle pour fixer un moment.
            </p>
            <a href={`tel:${PHONE.replace(/\s/g, "")}`} className="inline-flex items-center gap-2 font-semibold text-primary hover:underline">
              <Phone className="h-4 w-4" /> {PHONE}
            </a>
            <p className="text-sm text-muted-foreground mt-2">25 rue de la Procession, 7822 Meslin-l'Évêque</p>
          </div>

          <div className="lg:col-span-7 bg-card rounded-3xl border border-border p-6 md:p-8">
            {sent ? (
              <div className="py-10 text-center">
                <div className="mx-auto h-12 w-12 rounded-full bg-secondary text-primary grid place-items-center mb-4"><Check className="h-6 w-6" /></div>
                <h3 className="font-display text-2xl font-semibold mb-2">Demande envoyée</h3>
                <p className="text-muted-foreground">On vous recontacte rapidement pour fixer la visite.</p>
              </div>
            ) : (
              <form onSubmit={submit} className="grid sm:grid-cols-2 gap-4" noValidate>
                <div className="space-y-1.5">
                  <label htmlFor="l-name" className="text-sm font-medium">Nom et prénom *</label>
                  <Input id="l-name" value={form.name} onChange={set("name")} autoComplete="name" required />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="l-job" className="text-sm font-medium">Votre métier</label>
                  <Input id="l-job" value={form.profession} onChange={set("profession")} placeholder="Ostéopathe, psychologue, prof de yoga…" />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="l-email" className="text-sm font-medium">E-mail *</label>
                  <Input id="l-email" type="email" value={form.email} onChange={set("email")} autoComplete="email" required />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="l-phone" className="text-sm font-medium">Téléphone</label>
                  <Input id="l-phone" type="tel" value={form.phone} onChange={set("phone")} autoComplete="tel" />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="l-space" className="text-sm font-medium">Espace qui vous intéresse</label>
                  <select id="l-space" value={form.space} onChange={set("space")} className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                    <option value="">Peu importe / à voir</option>
                    {rooms.map((r) => <option key={r.id} value={r.name}>{r.name}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="l-formula" className="text-sm font-medium">Formule envisagée</label>
                  <select id="l-formula" value={form.formula} onChange={set("formula")} className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                    {FORMULAS.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="l-msg" className="text-sm font-medium">Un mot sur votre projet</label>
                  <Textarea id="l-msg" rows={4} value={form.message} onChange={set("message")} placeholder="Jours souhaités, type de patientèle, matériel nécessaire…" />
                </div>
                {/* Champ piège anti-robots, invisible */}
                <div aria-hidden="true" className="absolute -left-[9999px] h-0 overflow-hidden">
                  <label htmlFor="l-website">Site web</label>
                  <input id="l-website" tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} />
                </div>
                <div className="sm:col-span-2 flex flex-wrap items-center gap-4 pt-2">
                  <Button type="submit" size="lg" className="rounded-full h-12 px-6" disabled={sending}>
                    {sending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                    Planifier ma visite
                    {!sending && <ArrowRight className="h-4 w-4 ml-1" />}
                  </Button>
                  <span className="text-xs text-muted-foreground">Sans engagement. Vos données servent uniquement à vous recontacter.</span>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>
    </Layout>
  );
};

export default Louer;
