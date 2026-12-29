import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Check, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import BetaLayout from "@/components/beta/BetaLayout";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { isRoomRentableNow } from "@/lib/roomAvailability";
import PrivacyNote from "@/components/legal/PrivacyNote";
import { PricingItem, TZ, groupPricing } from "@/lib/beta";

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
  privatized_from: string | null;
  privatized_until: string | null;
  assigned_practitioner_id: string | null;
}

const PARTS = [
  { label: "Matin", from: 8, to: 13 },
  { label: "Après-midi", from: 13, to: 18 },
  { label: "Soir", from: 18, to: 22 },
];
const USES = [
  { id: "cours", label: "Cours et stages", text: "Yoga, pilates, danse, renforcement, stages du week-end." },
  { id: "conf", label: "Conférence et colloque", text: "Sonorisation, projection sur demande, parking sur place pour vos participants." },
  { id: "form", label: "Formation et séminaire", text: "Lumière naturelle toute la journée, Wi-Fi, au calme." },
  { id: "team", label: "Atelier et team building", text: "Un grand espace libre, ouvert sur le jardin." },
  { id: "prive", label: "Événement privé", text: "Réception ou soirée : sur demande, selon la nature de l’événement." },
];
const FORMULAS = ["Quelques heures à l’heure", "Un forfait heures", "Un forfait jours", "Une privatisation", "Je ne sais pas encore"];

const hFmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const ymdFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const dFmt = new Intl.DateTimeFormat("fr-BE", { timeZone: TZ, weekday: "short", day: "numeric" });
const longFmt = new Intl.DateTimeFormat("fr-BE", { day: "numeric", month: "long", year: "numeric" });
const toH = (iso: string) => {
  const [h, m] = hFmt.format(new Date(iso)).split(":").map(Number);
  return h + m / 60;
};

const inputCls = "w-full rounded-[14px] border border-[#D7DFD9] bg-white px-3.5 py-3 text-[15px] text-[#0B1F17]";

const BetaEspace = ({ eventMode }: { eventMode?: boolean }) => {
  const { id } = useParams<{ id: string }>();
  const [room, setRoom] = useState<Room | null>(null);
  const [others, setOthers] = useState<Room[]>([]);
  const [bookings, setBookings] = useState<{ start_time: string; end_time: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [img, setImg] = useState(0);
  const [tab, setTab] = useState<"heure" | "heures" | "jours" | "priv">("heures");
  const [week, setWeek] = useState(0);
  const [use, setUse] = useState("conf");
  const [hours, setHours] = useState(4);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", phone: "", profession: "", formula: FORMULAS[0], date: "", participants: "", schedule: "", message: "", website: "" });

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("rooms")
        .select("id, name, description, capacity, surface_area, floor, hourly_rate, equipment, photos, pricing, privatized_from, privatized_until, assigned_practitioner_id")
        .eq("is_available", true)
        .order("name");
      const list = ((data as unknown as Room[]) || []);
      const r = eventMode
        ? list.slice().sort((a, b) => (b.capacity || 0) - (a.capacity || 0))[0]
        : list.find((x) => x.id === id) || null;
      setRoom(r || null);
      setOthers(list.filter((x) => x.id !== r?.id));
      if (r) {
        document.title = `${r.name} — louer à Ath — MedSquare`;
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        const end = new Date(start.getTime() + 42 * 24 * 3600 * 1000);
        const { data: b } = await supabase
          .from("bookings")
          .select("start_time, end_time")
          .eq("room_id", r.id)
          .gte("end_time", start.toISOString())
          .lte("start_time", end.toISOString())
          .in("status", ["confirmed", "pending"]);
        setBookings(b || []);
        if (!r.pricing?.some((p) => /h\/sem/i.test(p.label))) setTab("heure");
      }
      setLoading(false);
    })();
  }, [id, eventMode]);

  const rentable = room ? isRoomRentableNow(room) : true;
  const isEvent = !!eventMode || (room?.capacity || 0) >= 20;
  const priced = useMemo(() => groupPricing(room?.pricing || null, room?.hourly_rate || null), [room]);

  const days = useMemo(() => {
    const out: { label: string; key: string; cells: { label: string; state: 0 | 1 | 2 }[] }[] = [];
    const base = new Date();
    base.setHours(12, 0, 0, 0);
    for (let i = 0; i < 7; i++) {
      const d = new Date(base.getTime() + (i + week * 7) * 24 * 3600 * 1000);
      const key = ymdFmt.format(d);
      const dayB = bookings.filter((b) => ymdFmt.format(new Date(b.start_time)) === key);
      out.push({
        label: dFmt.format(d),
        key,
        cells: PARTS.map((p) => {
          if (!rentable) return { label: p.label, state: 0 };
          let busy = 0;
          dayB.forEach((b) => {
            const s = Math.max(p.from, toH(b.start_time));
            const e = Math.min(p.to, toH(b.end_time) || 24);
            if (e > s) busy += e - s;
          });
          const span = p.to - p.from;
          return { label: p.label, state: busy >= span - 0.01 ? 0 : busy > 0 ? 1 : 2 };
        }),
      });
    }
    return out;
  }, [bookings, week, rentable]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.name.trim().length < 2 || !/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      toast.error("Indiquez votre nom et une adresse e-mail valide.");
      return;
    }
    setSending(true);
    const details = isEvent
      ? [
          `Usage : ${USES.find((u) => u.id === use)?.label}`,
          form.date && `Date souhaitée : ${form.date}`,
          form.schedule && `Horaires : ${form.schedule}`,
          form.participants && `Participants : ${form.participants}`,
          `Durée estimée : ${hours} h`,
        ]
          .filter(Boolean)
          .join("\n")
      : form.date
        ? `À partir du : ${form.date}`
        : "";
    const body = {
      name: form.name,
      email: form.email,
      phone: form.phone,
      profession: form.profession,
      space: room?.name || "",
      formula: rentable ? (isEvent ? "Événement / devis" : form.formula) : "Liste d’attente (espace privatisé)",
      message: [details, form.message].filter(Boolean).join("\n\n"),
      website: form.website,
    };
    const { error } = await supabase.functions.invoke("rental-inquiry", { body });
    setSending(false);
    if (error) {
      toast.error("Envoi impossible pour le moment. Appelez-nous au +32 498 64 41 30.");
      return;
    }
    setSent(true);
  };

  if (loading)
    return (
      <BetaLayout>
        <div className="py-40 grid place-items-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#084734]" aria-label="Chargement" />
        </div>
      </BetaLayout>
    );
  if (!room)
    return (
      <BetaLayout>
        <div className="mx-auto max-w-[800px] px-6 py-32 text-center flex flex-col gap-5 items-center">
          <h1 className="font-display text-4xl font-semibold">Cet espace n’existe plus.</h1>
          <Link to="/beta/louer" className="rounded-full bg-[#084734] text-white px-6 py-3.5 font-semibold">
            Voir les espaces
          </Link>
        </div>
      </BetaLayout>
    );

  const photos = room.photos || [];
  const rows =
    tab === "heure"
      ? [{ label: "À l’heure", price: `${room.hourly_rate} €/h`, unit: "sans engagement", bar: 100 }]
      : tab === "heures"
        ? priced.hours.map((p) => ({ label: p.label.replace("/sem.", " / semaine"), price: `${p.price} € / mois`, unit: `${p.unit}${p.saving ? ` · −${p.saving} %` : ""}`, bar: 100 - (p.saving || 0) }))
        : tab === "jours"
          ? priced.days.map((p) => ({ label: p.label.replace("/sem.", " / semaine"), price: `${p.price} € / mois`, unit: `${p.unit}${p.saving ? ` · −${p.saving} %` : ""}`, bar: 100 - (p.saving || 0) }))
          : priced.priv
            ? [{ label: "Cabinet à vous seul", price: `${priced.priv.price} € / mois`, unit: "votre nom sur la porte", bar: 100 }]
            : [];
  const tabs = [
    { id: "heure" as const, label: "À l’heure", show: !!room.hourly_rate },
    { id: "heures" as const, label: "Forfait heures", show: priced.hours.length > 0 },
    { id: "jours" as const, label: "Forfait jours", show: priced.days.length > 0 },
    { id: "priv" as const, label: "Privatisation", show: !!priced.priv },
  ].filter((t) => t.show);

  const facts = [
    room.surface_area && ["Surface", `${room.surface_area} m²`],
    room.floor && ["Niveau", room.floor === "RDC" ? "Rez-de-chaussée" : `${room.floor} étage`],
    room.capacity && [isEvent ? "Cours collectif" : "Capacité", `${room.capacity} personnes`],
    room.hourly_rate && ["À partir de", `${room.hourly_rate} €/h TTC`],
  ].filter(Boolean) as string[][];

  const gallery = (
    <div className="flex flex-col gap-2.5">
      <div className="relative rounded-[32px] overflow-hidden aspect-[4/3] bg-[#DCE8E0]">
        {photos[img] ? (
          <img src={photos[img]} alt={`${room.name}, photo ${img + 1} sur ${photos.length}`} className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0 grid place-items-center text-[#084734]">Photos à venir</div>
        )}
      </div>
      {photos.length > 1 && (
        <div className="flex gap-2 overflow-x-auto" role="group" aria-label="Photos">
          {photos.map((p, i) => (
            <button
              key={p}
              type="button"
              onClick={() => setImg(i)}
              aria-pressed={img === i}
              aria-label={`Photo ${i + 1}`}
              className={cn("shrink-0 w-24 h-18 rounded-[14px] overflow-hidden border-[3px]", img === i ? "border-[#7FD6A8]" : "border-transparent")}
              style={{ height: 72 }}
            >
              <img src={p} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const availability = (
    <section className="bg-white rounded-[28px] p-6 flex flex-col gap-4">
      <div className="flex justify-between items-center gap-3 flex-wrap">
        <h2 className="font-display text-[28px] font-semibold tracking-tight">Disponibilités</h2>
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Semaine précédente" disabled={week === 0} onClick={() => setWeek((w) => w - 1)} className="h-10 w-10 rounded-full border border-[#E3E5DE] grid place-items-center disabled:opacity-40">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-[15px] font-semibold min-w-[130px] text-center">{week === 0 ? "Ces 7 jours" : `Dans ${week} semaine${week > 1 ? "s" : ""}`}</span>
          <button type="button" aria-label="Semaine suivante" disabled={week >= 4} onClick={() => setWeek((w) => w + 1)} className="h-10 w-10 rounded-full border border-[#E3E5DE] grid place-items-center disabled:opacity-40">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <div className="grid grid-cols-7 gap-2 min-w-[560px]">
          {days.map((d) => (
            <div key={d.key} className="flex flex-col gap-1.5">
              <div className="pb-1.5 border-b-2 border-[#084734] text-[13px] font-semibold capitalize">{d.label}</div>
              {d.cells.map((c) => (
                <div
                  key={c.label}
                  title={`${c.label} : ${["pris", "en partie libre", "libre"][c.state]}`}
                  className={cn(
                    "rounded-xl py-2.5 text-center text-xs font-semibold",
                    c.state === 2 && "bg-[#084734] text-white",
                    c.state === 1 && "bg-[#DCE8E0] text-[#084734]",
                    c.state === 0 && "bg-[repeating-linear-gradient(45deg,#E3E5DE,#E3E5DE_4px,#F3F4F0_4px,#F3F4F0_8px)] text-[#3F5148]",
                  )}
                >
                  {["Pris", "Partiel", "Libre"][c.state]}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <p className="text-[13px] text-[#3F5148]">Matin 8–13 h · après-midi 13–18 h · soir 18–22 h. Mis à jour en direct depuis le planning.</p>
    </section>
  );

  const prices = (
    <section className="bg-white rounded-[28px] p-6 flex flex-col gap-4">
      <h2 className="font-display text-[28px] font-semibold tracking-tight">Tarifs</h2>
      <p className="text-[15px] text-[#3F5148] -mt-2">Plus vous venez, moins l’heure coûte. Prix TTC : MedSquare n’est pas assujettie à la TVA.</p>
      <div className="flex gap-2 flex-wrap" role="group" aria-label="Formules">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn("rounded-full px-4 py-2.5 text-sm", tab === t.id ? "bg-[#084734] text-white font-semibold" : "border border-[#E3E5DE]")}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="flex flex-col">
        {rows.map((r) => (
          <div key={r.label} className="grid grid-cols-[1.2fr_1fr_1.4fr] gap-3.5 items-center py-3.5 border-b border-[#EEF0EA] last:border-0">
            <span className="font-semibold">{r.label}</span>
            <span className="font-display text-xl font-semibold text-[#084734]">{r.price}</span>
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] text-[#3F5148]">{r.unit}</span>
              <div className="h-2 rounded-full bg-[#EEF0EA]">
                <div className="h-2 rounded-full bg-[#084734]" style={{ width: `${Math.max(8, r.bar)}%` }} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );

  const formBlock = sent ? (
    <div className="flex flex-col gap-3 items-start">
      <div className="h-12 w-12 rounded-full bg-[#7FD6A8] grid place-items-center">
        <Check className="h-6 w-6 text-[#052E21]" />
      </div>
      <p className="font-display text-2xl font-semibold">Demande envoyée.</p>
      <p className="text-[15px] opacity-80">On revient vers vous rapidement, par e-mail ou par téléphone.</p>
    </div>
  ) : (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <input type="text" name="website" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      {rentable && !isEvent && (
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Ce qui m’intéresse
          <select className={inputCls} value={form.formula} onChange={(e) => setForm({ ...form, formula: e.target.value })}>
            {FORMULAS.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </label>
      )}
      {isEvent && (
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Date souhaitée
            <input type="date" className={inputCls} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Participants
            <input type="number" min={1} className={inputCls} value={form.participants} onChange={(e) => setForm({ ...form, participants: e.target.value })} />
          </label>
          <label className="col-span-2 flex flex-col gap-1.5 text-sm font-medium">
            Horaires
            <input type="text" placeholder="9:00 – 17:00" className={inputCls} value={form.schedule} onChange={(e) => setForm({ ...form, schedule: e.target.value })} />
          </label>
        </div>
      )}
      {!isEvent && rentable && (
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          À partir du
          <input type="date" className={inputCls} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
        </label>
      )}
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {isEvent ? "Nom et organisation" : "Nom"}
        <input type="text" required className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </label>
      {!isEvent && (
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Discipline
          <input type="text" className={inputCls} value={form.profession} onChange={(e) => setForm({ ...form, profession: e.target.value })} />
        </label>
      )}
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        E-mail
        <input type="email" required className={inputCls} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Téléphone
        <input type="tel" className={inputCls} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {isEvent ? "Votre projet en quelques mots" : "Un message (facultatif)"}
        <textarea rows={3} className={inputCls} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
      </label>
      <button type="submit" disabled={sending} className={cn("rounded-full py-4 font-semibold inline-flex justify-center items-center gap-2", isEvent ? "bg-[#7FD6A8] text-[#052E21]" : "bg-[#084734] text-white")}>
        {sending && <Loader2 className="h-4 w-4 animate-spin" />}
        {!rentable ? "Me prévenir" : isEvent ? "Recevoir mon devis" : "Demander une visite"}
      </button>
      <PrivacyNote className={cn("text-center", isEvent && "text-[#A9C9B8]")} />
    </form>
  );

  if (isEvent) {
    const u = USES.find((x) => x.id === use)!;
    return (
      <BetaLayout>
        <section className="bg-[#052E21] text-white">
          <div className="mx-auto max-w-[1320px] px-5 md:px-8 pt-6 pb-14 flex flex-col gap-6">
            <nav aria-label="Fil d’Ariane" className="text-sm text-[#C9DDD2] flex gap-2">
              <Link to="/beta/louer">Louer un espace</Link>
              <span aria-hidden="true">/</span>
              <span>{room.name}</span>
            </nav>
            <div className="flex flex-wrap gap-8 items-stretch">
              <div className="flex-[3_1_600px] min-w-0">{gallery}</div>
              <div className="flex-[2_1_380px] min-w-0 flex flex-col gap-5 justify-center">
                <span className="self-start rounded-full bg-[#7FD6A8] text-[#052E21] px-3.5 py-2 text-sm font-semibold">À l’heure, à la journée ou en régulier</span>
                <h1 className="font-display font-semibold text-5xl md:text-[80px] leading-none tracking-[-0.045em]">La grande salle.</h1>
                <p className="text-lg leading-relaxed text-[#C9DDD2]">{room.description}</p>
                <div className="grid grid-cols-2 gap-2">
                  {facts.map(([a, b]) => (
                    <div key={a} className="bg-[#0D3D2E] rounded-[18px] p-3.5">
                      <p className="text-xs text-[#C9DDD2]">{a}</p>
                      <p className="font-display text-2xl font-semibold mt-1">{b}</p>
                    </div>
                  ))}
                </div>
                <a href="#devis" className="self-start rounded-full bg-[#7FD6A8] text-[#052E21] px-6 py-4 font-semibold">
                  Demander un devis
                </a>
              </div>
            </div>
            <div className="flex flex-col gap-3.5 border-t border-[#1E5C48] pt-6">
              <p className="text-sm font-semibold text-[#7FD6A8] tracking-[0.08em] uppercase">Pour quoi faire&nbsp;?</p>
              <div className="flex gap-2 flex-wrap" role="group" aria-label="Usages">
                {USES.map((x) => (
                  <button key={x.id} type="button" aria-pressed={use === x.id} onClick={() => setUse(x.id)} className={cn("rounded-full px-4.5 py-3 text-[15px] px-5", use === x.id ? "bg-[#7FD6A8] text-[#052E21] font-semibold" : "border border-[#2C6B55]")}>
                    {x.label}
                  </button>
                ))}
              </div>
              <div className="flex gap-6 items-baseline flex-wrap">
                <h2 className="font-display text-3xl md:text-4xl font-semibold tracking-tight">{u.label}</h2>
                <p className="text-[17px] text-[#C9DDD2] max-w-[640px]">{u.text}</p>
              </div>
            </div>
          </div>
        </section>
        <div className="mx-auto max-w-[1320px] px-5 md:px-8 py-10 flex flex-col gap-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 min-w-0 flex flex-col gap-4">
              {(room.equipment?.length || 0) > 0 && (
                <section className="bg-white rounded-[28px] p-6 flex flex-col gap-3">
                  <h2 className="font-display text-[28px] font-semibold tracking-tight">Équipements</h2>
                  <div className="flex gap-2 flex-wrap">
                    {room.equipment!.map((e) => (
                      <span key={e} className="rounded-full bg-[#F6F5F0] px-3.5 py-2 text-sm">
                        {e}
                      </span>
                    ))}
                  </div>
                </section>
              )}
              {availability}
            </div>
            <div className="lg:col-span-5 min-w-0">{prices}</div>
          </div>
          <section id="devis" className="bg-[#052E21] text-white rounded-[32px] p-6 md:p-8 flex flex-wrap gap-8">
            <div className="flex-[1_1_320px] flex flex-col gap-4">
              <h2 className="font-display text-4xl font-semibold tracking-tight">Votre événement, votre devis.</h2>
              <p className="text-[#C9DDD2] leading-relaxed">Dites-nous l’essentiel, on revient vers vous avec un prix clair et les disponibilités.</p>
              {room.hourly_rate && (
                <div className="bg-[#0D3D2E] rounded-[22px] p-5 flex flex-col gap-3">
                  <p className="text-[13px] text-[#C9DDD2]">Estimation au tarif horaire</p>
                  <div className="flex items-center gap-2.5">
                    <button type="button" aria-label="Une heure de moins" onClick={() => setHours((h) => Math.max(1, h - 1))} className="h-11 w-11 rounded-full border border-[#7FD6A8] text-xl">
                      −
                    </button>
                    <p className="flex-1 text-center font-display text-4xl font-semibold">{hours} h</p>
                    <button type="button" aria-label="Une heure de plus" onClick={() => setHours((h) => Math.min(14, h + 1))} className="h-11 w-11 rounded-full bg-[#7FD6A8] text-[#052E21] text-xl">
                      +
                    </button>
                  </div>
                  <p className="font-display text-5xl font-semibold text-[#7FD6A8] leading-none">{hours * room.hourly_rate} €</p>
                  <p className="text-[13px] text-[#C9DDD2]">TTC, hors options. Tarif journée sur demande.</p>
                </div>
              )}
            </div>
            <div className="flex-[2_1_460px] [&_label]:text-white">{formBlock}</div>
          </section>
        </div>
      </BetaLayout>
    );
  }

  return (
    <BetaLayout>
      <div className="mx-auto max-w-[1320px] px-5 md:px-8 pt-6 pb-20 flex flex-col gap-6">
        <nav aria-label="Fil d’Ariane" className="text-sm text-[#3F5148] flex gap-2">
          <Link to="/beta/louer">Louer un espace</Link>
          <span aria-hidden="true">/</span>
          <span>{room.name}</span>
        </nav>
        <div className="flex flex-wrap gap-8 items-start">
          <div className="flex-[999_1_620px] min-w-0 flex flex-col gap-6">
            {gallery}
            <div className="flex flex-col gap-3.5">
              <span className={cn("self-start rounded-full px-3.5 py-2 text-sm font-semibold", rentable ? "bg-[#7FD6A8] text-[#052E21]" : "bg-[#FBE7D3] text-[#7A3E0A]")}>
                {rentable ? "Disponible à l’heure et au forfait" : room.privatized_until ? `Privatisé jusqu’au ${longFmt.format(new Date(room.privatized_until))}` : "Privatisé"}
              </span>
              <h1 className="font-display font-semibold text-5xl md:text-[80px] leading-none tracking-[-0.045em]">{room.name}</h1>
              {room.description && <p className="text-lg leading-relaxed text-[#26352E] max-w-[720px]">{room.description}</p>}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
              {facts.map(([a, b]) => (
                <div key={a} className="bg-white rounded-[18px] p-4">
                  <p className="text-xs text-[#3F5148]">{a}</p>
                  <p className="font-display text-xl font-semibold mt-1">{b}</p>
                </div>
              ))}
            </div>
            {(room.equipment?.length || 0) > 0 && (
              <div className="flex gap-2 flex-wrap">
                {room.equipment!.map((e) => (
                  <span key={e} className="bg-white border border-[#E3E5DE] rounded-full px-3.5 py-2 text-sm">
                    {e}
                  </span>
                ))}
              </div>
            )}
            {availability}
            {prices}
          </div>
          <aside className="flex-[1_1_360px] min-w-0 bg-white rounded-[32px] p-6 flex flex-col gap-4 shadow-[0_20px_50px_rgba(5,46,33,0.10)] lg:sticky lg:top-6">
            <h2 className="font-display text-[28px] font-semibold tracking-tight">{rentable ? "Réserver ou visiter" : "Cet espace est privatisé"}</h2>
            {!rentable && (
              <p className="text-[15px] leading-relaxed text-[#3F5148]">Inscrivez-vous : vous serez prévenu·e dès qu’il se libère, ou dès qu’un espace équivalent est disponible.</p>
            )}
            {formBlock}
            {rentable && (
              <p className="text-[13px] text-center text-[#3F5148]">
                Déjà locataire&nbsp;?{" "}
                <Link to="/dashboard/bookings" className="font-semibold text-[#084734] underline">
                  Réservez depuis votre espace
                </Link>
              </p>
            )}
          </aside>
        </div>
        {others.length > 0 && (
          <section className="flex flex-col gap-4 pt-6">
            <h2 className="font-display text-3xl font-semibold tracking-tight">Les autres espaces</h2>
            <div className="grid md:grid-cols-3 gap-4">
              {others.slice(0, 3).map((o) => (
                <Link key={o.id} to={(o.capacity || 0) >= 20 ? "/beta/salle" : `/beta/espaces/${o.id}`} className="bg-white rounded-3xl overflow-hidden flex flex-col">
                  <div className="relative aspect-[16/10] bg-[#DCE8E0]">{o.photos?.[0] && <img src={o.photos[0]} alt={o.name} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />}</div>
                  <div className="p-4 flex justify-between items-baseline gap-2">
                    <span className="font-display text-xl font-semibold">{o.name}</span>
                    <span className="text-sm font-semibold text-[#084734]">{isRoomRentableNow(o) ? `${o.hourly_rate} €/h` : "privatisé"}</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </BetaLayout>
  );
};

export default BetaEspace;
