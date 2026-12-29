import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import BetaLayout from "@/components/beta/BetaLayout";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { AvailabilityBooking, isRoomRentableNow, summarizeRoomAvailability } from "@/lib/roomAvailability";
import PrivacyNote from "@/components/legal/PrivacyNote";
import { PricingItem } from "@/lib/beta";

interface Room {
  id: string;
  name: string;
  capacity: number | null;
  surface_area: number | null;
  floor: string | null;
  hourly_rate: number | null;
  photos: string[] | null;
  pricing: PricingItem[] | null;
  opening_hours: any;
  privatized_from: string | null;
  privatized_until: string | null;
  assigned_practitioner_id: string | null;
}

const ECO = [
  ["Des patients qui vous trouvent", "Orientation par besoin, fiche avec prise de rendez-vous, passage sur les écrans de l’accueil."],
  ["Un espace à vous", "Demandes, réservations et documents au même endroit, depuis votre téléphone."],
  ["De la souplesse", "À l’heure, au forfait ou privatisé. Sans engagement pour l’heure."],
  ["Une communauté", "Des confrères à qui adresser vos patients, et qui vous en adressent."],
];

const inputCls = "w-full rounded-[14px] border border-[#D7DFD9] bg-white px-3.5 py-3 text-[15px]";

const BetaLouer = () => {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [bookings, setBookings] = useState<AvailabilityBooking[]>([]);
  const [hours, setHours] = useState(8);
  const [form, setForm] = useState({ name: "", profession: "", email: "", phone: "", website: "" });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    document.title = "Louer un cabinet ou une salle à Ath — MedSquare";
    (async () => {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const end = new Date(start.getTime() + 8 * 24 * 3600 * 1000);
      const [r, b] = await Promise.all([
        supabase
          .from("rooms")
          .select("id, name, capacity, surface_area, floor, hourly_rate, photos, pricing, opening_hours, privatized_from, privatized_until, assigned_practitioner_id")
          .eq("is_available", true)
          .order("name"),
        supabase.from("bookings").select("room_id, start_time, end_time").gte("end_time", start.toISOString()).lte("start_time", end.toISOString()).in("status", ["confirmed", "pending"]),
      ]);
      setRooms((r.data as unknown as Room[]) || []);
      setBookings((b.data as AvailabilityBooking[]) || []);
    })();
    if (window.location.hash) setTimeout(() => document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: "smooth" }), 400);
  }, []);

  const list = useMemo(
    () =>
      rooms
        .map((room) => ({ room, rentable: isRoomRentableNow(room), free: summarizeRoomAvailability(room, bookings) }))
        .sort((a, b) => Number(b.rentable) - Number(a.rentable) || (a.room.hourly_rate || 0) - (b.room.hourly_rate || 0)),
    [rooms, bookings],
  );

  // Simulateur sur le cabinet à l’heure le moins cher
  const ref = list.find((x) => x.rentable && (x.room.capacity || 0) < 20)?.room;
  const sim = useMemo(() => {
    if (!ref?.hourly_rate) return [];
    const month = hours * 4.33;
    const out = [{ label: `À l’heure (${ref.hourly_rate} €/h)`, value: Math.round(month * ref.hourly_rate) }];
    const hp = (ref.pricing || []).map((p) => ({ ...p, n: Number((p.label.match(/(\d+)\s*h\/sem/) || [])[1]) })).filter((p) => p.n).sort((a, b) => a.n - b.n);
    const fit = hp.find((p) => p.n >= hours);
    if (fit) out.push({ label: `Forfait ${fit.n} h / semaine`, value: fit.price });
    const dp = (ref.pricing || []).map((p) => ({ ...p, n: Number((p.label.match(/(\d+)\s*jour/) || [])[1]) })).filter((p) => p.n).sort((a, b) => a.n - b.n);
    const dfit = dp.find((p) => p.n * 8 >= hours);
    if (dfit) out.push({ label: `Forfait ${dfit.n} jour${dfit.n > 1 ? "s" : ""} / semaine`, value: dfit.price });
    return out;
  }, [ref, hours]);
  const best = sim.length ? Math.min(...sim.map((s) => s.value)) : 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.name.trim().length < 2 || !/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      toast.error("Indiquez votre nom et une adresse e-mail valide.");
      return;
    }
    setSending(true);
    const { error } = await supabase.functions.invoke("rental-inquiry", {
      body: { ...form, space: "", formula: `Visite · environ ${hours} h par semaine`, message: "" },
    });
    setSending(false);
    if (error) return toast.error("Envoi impossible pour le moment. Appelez-nous au +32 498 64 41 30.");
    setSent(true);
  };

  return (
    <BetaLayout>
      <section className="bg-[#052E21] text-white">
        <div className="mx-auto max-w-[1320px] px-5 md:px-8 pt-10 pb-16 flex flex-wrap gap-10 items-end">
          <div className="flex-[1_1_600px] flex flex-col gap-5">
            <p className="text-sm font-semibold text-[#7FD6A8] tracking-[0.08em] uppercase">Pour les praticiens</p>
            <h1 className="font-display font-semibold text-5xl md:text-[92px] leading-none tracking-[-0.045em]">
              Votre cabinet à Ath, dès {ref?.hourly_rate || 7}&nbsp;€ de l’heure.
            </h1>
            <p className="text-lg md:text-xl leading-relaxed text-[#C9DDD2] max-w-[620px]">
              Et surtout, un centre qui vous amène des patients. À l’heure, au forfait ou à l’année.
            </p>
          </div>
          <div className="flex gap-2.5 flex-wrap">
            <a href="#visite" className="rounded-full bg-[#7FD6A8] text-[#052E21] px-6 py-4 font-semibold">
              Planifier une visite
            </a>
            <a href="#espaces" className="rounded-full border border-[#2C6B55] px-6 py-4">
              Voir les espaces
            </a>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1320px] px-5 md:px-8 py-10 flex flex-col gap-8">
        <div id="espaces" className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {list.map(({ room, rentable, free }) => {
            const isSalle = (room.capacity || 0) >= 20;
            return (
              <Link key={room.id} to={isSalle ? "/beta/salle" : `/beta/espaces/${room.id}`} className="bg-white rounded-[28px] overflow-hidden flex flex-col hover:shadow-lg transition-shadow">
                <div className="relative aspect-[4/3] bg-[#DCE8E0]">
                  {room.photos?.[0] && <img src={room.photos[0]} alt={room.name} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />}
                  <span className={cn("absolute left-3.5 top-3.5 rounded-full px-3 py-1.5 text-xs font-semibold", rentable ? "bg-white text-[#084734]" : "bg-[#FBE7D3] text-[#7A3E0A]")}>
                    {rentable ? `${free.freeHours} h libres cette semaine` : "Privatisé · liste d’attente"}
                  </span>
                </div>
                <div className="p-5 flex flex-col gap-1.5 flex-1">
                  <p className="font-display text-2xl font-semibold">{room.name}</p>
                  {room.hourly_rate && <p className="text-lg font-semibold text-[#084734]">{room.hourly_rate} €/h TTC</p>}
                  <p className="text-sm text-[#3F5148]">
                    {[room.surface_area && `${room.surface_area} m²`, room.floor === "RDC" ? "rez-de-chaussée" : room.floor && `${room.floor} étage`, isSalle && room.capacity && `${room.capacity} personnes`]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <span className="mt-auto pt-3 text-sm font-semibold text-[#084734]">{isSalle ? "Cours, stages, événements →" : "Voir la fiche →"}</span>
                </div>
              </Link>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <section className="lg:col-span-7 bg-[#052E21] text-white rounded-[32px] p-7 md:p-8 flex flex-col gap-6">
            <h2 className="font-display text-4xl font-semibold tracking-tight">Ce que vous louez vraiment</h2>
            <div className="grid sm:grid-cols-2 gap-6">
              {ECO.map(([a, b]) => (
                <div key={a} className="flex flex-col gap-2">
                  <p className="font-display text-xl font-semibold text-[#7FD6A8]">{a}</p>
                  <p className="text-[15px] leading-relaxed text-[#C9DDD2]">{b}</p>
                </div>
              ))}
            </div>
          </section>
          {ref && (
            <section className="lg:col-span-5 bg-[#084734] text-white rounded-[32px] p-7 flex flex-col gap-4">
              <h2 className="font-display text-3xl font-semibold tracking-tight">Combien ça me coûte&nbsp;?</h2>
              <div className="flex items-center gap-3">
                <button type="button" aria-label="Une heure de moins" onClick={() => setHours((h) => Math.max(1, h - 1))} className="h-12 w-12 rounded-full border border-[#7FD6A8] text-2xl">
                  −
                </button>
                <p className="flex-1 text-center font-display text-5xl font-semibold leading-none">
                  {hours} h<span className="text-lg font-normal"> / semaine</span>
                </p>
                <button type="button" aria-label="Une heure de plus" onClick={() => setHours((h) => Math.min(40, h + 1))} className="h-12 w-12 rounded-full bg-[#7FD6A8] text-[#052E21] text-2xl">
                  +
                </button>
              </div>
              <p className="text-[13px] text-[#C9DDD2]">{ref.name}, par mois, TTC (MedSquare n’est pas assujettie à la TVA). La formule la moins chère est en vert.</p>
              {sim.map((s) => (
                <div key={s.label} className={cn("flex justify-between rounded-2xl px-4 py-3.5", s.value === best ? "bg-[#7FD6A8] text-[#052E21] font-semibold" : "bg-[#0D3D2E]")}>
                  <span>{s.label}</span>
                  <span>{s.value} €</span>
                </div>
              ))}
            </section>
          )}
        </div>

        <section id="visite" className="bg-white rounded-[32px] p-7 md:p-8 flex flex-wrap gap-8 scroll-mt-6">
          <div className="flex-[1_1_320px] flex flex-col gap-3">
            <h2 className="font-display text-4xl font-semibold tracking-tight">Venez voir.</h2>
            <p className="text-[#3F5148] leading-relaxed">Une visite de 20 minutes, sans engagement. On vous montre les espaces et votre futur espace locataire.</p>
          </div>
          {sent ? (
            <div className="flex-[2_1_480px] flex items-center gap-3">
              <span className="h-12 w-12 rounded-full bg-[#7FD6A8] grid place-items-center">
                <Check className="h-6 w-6 text-[#052E21]" />
              </span>
              <p className="font-display text-2xl font-semibold">Merci, on vous recontacte très vite.</p>
            </div>
          ) : (
            <form onSubmit={submit} className="flex-[2_1_480px] grid sm:grid-cols-2 gap-3">
              <input type="text" name="website" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" />
              {(
                [
                  ["name", "Nom", "text"],
                  ["profession", "Discipline", "text"],
                  ["email", "E-mail", "email"],
                  ["phone", "Téléphone", "tel"],
                ] as const
              ).map(([k, l, t]) => (
                <label key={k} className="flex flex-col gap-1.5 text-sm font-medium">
                  {l}
                  <input type={t} className={inputCls} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} required={k === "name" || k === "email"} />
                </label>
              ))}
              <button type="submit" disabled={sending} className="sm:col-span-2 rounded-full bg-[#084734] text-white py-4 font-semibold inline-flex justify-center items-center gap-2">
                {sending && <Loader2 className="h-4 w-4 animate-spin" />}
                Demander une visite
              </button>
              <PrivacyNote className="sm:col-span-2 text-center" />
            </form>
          )}
        </section>
      </div>
    </BetaLayout>
  );
};

export default BetaLouer;
