import { ReactNode, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarCheck, FileSignature, Lock, PiggyBank, TrendingUp, Tv, Users } from "lucide-react";
import SmartDashboardLayout from "@/components/dashboard/SmartDashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { isRoomRentableNow, summarizeRoomAvailability } from "@/lib/roomAvailability";
import { TZ } from "@/lib/beta";
import { occupancyBetween } from "@/lib/occupancyGrid";
import { isOccupancyBetaOn } from "@/lib/occupancyBeta";

interface Room {
  id: string;
  name: string;
  hourly_rate: number | null;
  opening_hours: any;
  privatized_from: string | null;
  privatized_until: string | null;
  assigned_practitioner_id: string | null;
  capacity: number | null;
}
interface Booking {
  room_id: string;
  start_time: string;
  end_time: string;
  status: string;
}

const PARTS = [
  { label: "matin", from: 0, to: 13 },
  { label: "après-midi", from: 13, to: 18 },
  { label: "soir", from: 18, to: 24 },
];
const ymdFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const dFmt = new Intl.DateTimeFormat("fr-BE", { timeZone: TZ, weekday: "short", day: "numeric" });
const longFmt = new Intl.DateTimeFormat("fr-BE", { day: "numeric", month: "long" });
const tone = (v: number) =>
  v >= 75 ? "bg-[#084734] text-white" : v >= 50 ? "bg-[#2E7A5C] text-white" : v >= 25 ? "bg-[#9FD2B5] text-[#052E21]" : "bg-[#EEF3EF] text-[#3F5148]";

const LINKS = [
  { to: "/dashboard/admin/bookings", label: "Réservations", icon: CalendarCheck },
  { to: "/dashboard/admin/profitability", label: "Rentabilité et charges", icon: PiggyBank },
  { to: "/dashboard/admin/contracts", label: "Forfaits locataires", icon: FileSignature },
  { to: "/dashboard/admin/privatizations", label: "Privatisations", icon: Lock },
  { to: "/dashboard/admin/practitioners", label: "Praticiens", icon: Users },
  { to: "/dashboard/admin/analytics", label: "Statistiques", icon: TrendingUp },
  { to: "/dashboard/admin/site-settings", label: "Écrans et widgets", icon: Tv },
];

const Plain = ({ children }: { children: ReactNode }) => <>{children}</>;

const AdminOverview = ({ embedded = false }: { embedded?: boolean }) => {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [pending, setPending] = useState(0);
  const [leads, setLeads] = useState({ month: 0, unread: 0 });
  const [packages, setPackages] = useState<{ end_date: string | null; package_label: string; practitioner_id: string }[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});

  useEffect(() => {
    (async () => {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const end = new Date(start.getTime() + 7 * 24 * 3600 * 1000);
      const monthStart = new Date(start.getFullYear(), start.getMonth(), 1);
      const soon = new Date(start.getTime() + 60 * 24 * 3600 * 1000);
      const [r, b, p, lm, lu, pk, pr] = await Promise.all([
        supabase.from("rooms").select("id, name, hourly_rate, opening_hours, privatized_from, privatized_until, assigned_practitioner_id, capacity").eq("is_available", true).order("name"),
        supabase.from("bookings").select("room_id, start_time, end_time, status").gte("end_time", start.toISOString()).lte("start_time", end.toISOString()).in("status", ["confirmed", "pending"]),
        supabase.from("bookings").select("id", { count: "exact", head: true }).eq("status", "pending").gte("start_time", new Date().toISOString()),
        supabase.from("practitioner_notifications").select("id", { count: "exact", head: true }).eq("type", "lead").gte("created_at", monthStart.toISOString()),
        supabase.from("practitioner_notifications").select("id", { count: "exact", head: true }).eq("type", "lead").eq("is_read", false),
        supabase.from("practitioner_room_packages").select("end_date, package_label, practitioner_id").eq("is_active", true).not("end_date", "is", null).lte("end_date", soon.toISOString().slice(0, 10)),
        supabase.from("profiles").select("id, first_name, last_name"),
      ]);
      setRooms((r.data as Room[]) || []);
      setBookings((b.data as Booking[]) || []);
      setPending(p.count || 0);
      setLeads({ month: lm.count || 0, unread: lu.count || 0 });
      setPackages((pk.data as any[]) || []);
      setNames(Object.fromEntries(((pr.data as any[]) || []).map((x) => [x.id, `${x.first_name} ${x.last_name}`.trim()])));
    })();
  }, []);

  const rentable = useMemo(() => rooms.filter(isRoomRentableNow), [rooms]);
  const summary = useMemo(() => {
    const per = rentable.map((room) => {
      const s = summarizeRoomAvailability(room, bookings);
      const occ = s.openHours ? Math.round((1 - s.freeHours / s.openHours) * 100) : 0;
      return { room, ...s, occ, lost: Math.round(s.freeHours * (room.hourly_rate || 0)) };
    });
    const open = per.reduce((a, x) => a + x.openHours, 0);
    const free = per.reduce((a, x) => a + x.freeHours, 0);
    return { per, open, free, occ: open ? Math.round((1 - free / open) * 100) : 0, lost: per.reduce((a, x) => a + x.lost, 0) };
  }, [rentable, bookings]);

  const days = useMemo(() => {
    const out: { key: string; label: string }[] = [];
    const base = new Date();
    base.setHours(12, 0, 0, 0);
    for (let i = 0; i < 7; i++) {
      const d = new Date(base.getTime() + i * 24 * 3600 * 1000);
      out.push({ key: ymdFmt.format(d), label: dFmt.format(d) });
    }
    return out;
  }, []);

  // Occupation rapportée aux heures d'ouverture de la salle (et non à une plage fixe 8h–22h)
  const heat = (roomId: string, dayKey: string, from: number, to: number) => {
    const room = rooms.find((r) => r.id === roomId);
    return room ? occupancyBetween(room, bookings, new Date(`${dayKey}T12:00:00Z`), from, to).pct ?? 0 : 0;
  };

  const emptiest = useMemo(() => {
    let best: { room: string; part: string; v: number } | null = null;
    rentable.forEach((r) =>
      PARTS.forEach((p) => {
        const avg = days.slice(0, 5).reduce((a, d) => a + heat(r.id, d.key, p.from, p.to), 0) / 5;
        if (!best || avg < best.v) best = { room: r.name, part: p.label, v: avg };
      }),
    );
    return best as { room: string; part: string; v: number } | null;
  }, [rentable, days, bookings]);

  const privEnding = rooms.filter((r) => r.privatized_until && new Date(r.privatized_until) > new Date() && new Date(r.privatized_until).getTime() - Date.now() < 60 * 24 * 3600 * 1000);

  const todo = [
    pending > 0 && { to: "/dashboard/admin/bookings", text: `${pending} réservation${pending > 1 ? "s" : ""} en attente de validation`, dot: "bg-[#C97A35]" },
    leads.unread > 0 && { to: "/dashboard/admin/practitioners", text: `${leads.unread} demande${leads.unread > 1 ? "s" : ""} de patients pas encore traitée${leads.unread > 1 ? "s" : ""} par les locataires`, dot: "bg-[#C97A35]" },
    ...packages.map((p) => ({ to: "/dashboard/admin/contracts", text: `Forfait « ${p.package_label} » de ${names[p.practitioner_id] || "un locataire"} : fin le ${longFmt.format(new Date(p.end_date!))}`, dot: "bg-[#C97A35]" })),
    ...privEnding.map((r) => ({ to: "/dashboard/admin/privatizations", text: `${r.name} : privatisation jusqu’au ${longFmt.format(new Date(r.privatized_until!))}`, dot: "bg-[#7FD6A8]" })),
  ].filter(Boolean) as { to: string; text: string; dot: string }[];

  const Wrap = embedded ? Plain : SmartDashboardLayout;
  return (
    <Wrap>
      <div className="max-w-7xl space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-muted-foreground">7 prochains jours · espaces à louer à l’heure</p>
            {embedded ? (
              <h2 className="font-display text-4xl md:text-5xl font-semibold tracking-tight">Le centre cette semaine</h2>
            ) : (
              <h1 className="font-display text-4xl md:text-5xl font-semibold tracking-tight">Vue d’ensemble</h1>
            )}
          </div>
          <Link to="/" className="rounded-full border border-border bg-card px-4 py-2.5 text-sm font-semibold">
            Voir le site
          </Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-[22px] bg-[#052E21] text-white p-5 flex flex-col gap-1.5">
            <p className="text-sm text-[#C9DDD2]">Taux d’occupation</p>
            <p className="font-display text-4xl font-semibold leading-none">{summary.occ} %</p>
            <p className="text-sm text-[#7FD6A8]">{rentable.length} espaces à l’heure</p>
          </div>
          <div className="rounded-[22px] bg-card border border-border p-5 flex flex-col gap-1.5">
            <p className="text-sm text-muted-foreground">Heures encore libres</p>
            <p className="font-display text-4xl font-semibold leading-none text-primary">{summary.free} h</p>
            <p className="text-sm text-muted-foreground">sur {summary.open} h ouvertes</p>
          </div>
          <div className="rounded-[22px] bg-card border border-border p-5 flex flex-col gap-1.5">
            <p className="text-sm text-muted-foreground">Chiffre encore à prendre</p>
            <p className="font-display text-4xl font-semibold leading-none text-primary">{summary.lost.toLocaleString("fr-BE")} €</p>
            <p className="text-sm text-muted-foreground">si ces heures étaient louées au tarif horaire</p>
          </div>
          <div className="rounded-[22px] bg-[#7FD6A8] text-[#052E21] p-5 flex flex-col gap-1.5">
            <p className="text-sm">Demandes de patients</p>
            <p className="font-display text-4xl font-semibold leading-none">{leads.month}</p>
            <p className="text-sm">reçues par les locataires ce mois</p>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-3.5">
          <section className="lg:col-span-8 rounded-[24px] bg-card border border-border p-5 space-y-3 overflow-x-auto">
            <div className="flex justify-between items-baseline gap-3">
              <h2 className="font-display text-2xl font-semibold">Où sont les heures vides</h2>
              <p className="text-xs text-muted-foreground">
                plus c’est clair, plus c’est vide
                {isOccupancyBetaOn() && (
                  <Link to="/dashboard/admin/bookings?vue=occupation" className="ml-3 font-semibold text-primary underline">
                    Voir le mois entier
                  </Link>
                )}
              </p>
            </div>
            <div className="min-w-[620px] space-y-1.5">
              <div className="grid grid-cols-[170px_repeat(7,minmax(0,1fr))] gap-1.5 text-xs text-muted-foreground">
                <span />
                {days.map((d) => (
                  <span key={d.key} className="text-center capitalize">
                    {d.label}
                  </span>
                ))}
              </div>
              {rentable.map((r) =>
                PARTS.map((p) => (
                  <div key={r.id + p.label} className="grid grid-cols-[170px_repeat(7,minmax(0,1fr))] gap-1.5 items-center">
                    <span className="text-sm truncate">
                      <b className="font-semibold">{r.name}</b> <span className="text-muted-foreground">{p.label}</span>
                    </span>
                    {days.map((d) => {
                      const v = heat(r.id, d.key, p.from, p.to);
                      return (
                        <span key={d.key} className={cn("h-9 rounded-[10px] grid place-items-center text-xs font-semibold", tone(v))}>
                          {v} %
                        </span>
                      );
                    })}
                  </div>
                )),
              )}
            </div>
          </section>
          <section className="lg:col-span-4 rounded-[24px] bg-[#052E21] text-white p-5 flex flex-col gap-3">
            <p className="text-xs font-semibold text-[#7FD6A8] tracking-[0.08em] uppercase">Action suggérée</p>
            <h2 className="font-display text-2xl font-semibold leading-tight">
              {emptiest ? `${emptiest.room} est presque vide le ${emptiest.part} en semaine.` : "Chargement…"}
            </h2>
            <p className="text-sm text-[#C9DDD2] leading-relaxed">
              Proposez ces heures aux locataires qui reçoivent le plus de demandes, et affichez-les sur l’écran de l’accueil avec le widget « Espaces à louer ».
            </p>
            <div className="mt-auto flex flex-col gap-2">
              <Link to="/dashboard/admin/notifications" className="rounded-full bg-[#7FD6A8] text-[#052E21] py-3 text-center text-sm font-semibold">
                Prévenir les locataires
              </Link>
              <a href="/widget/louer" target="_blank" rel="noreferrer" className="rounded-full border border-[#2C6B55] py-3 text-center text-sm">
                Voir le widget à l’écran
              </a>
            </div>
          </section>

          <section className="lg:col-span-7 rounded-[24px] bg-card border border-border p-5 space-y-2.5">
            <h2 className="font-display text-2xl font-semibold">À traiter</h2>
            {todo.length === 0 && <p className="text-muted-foreground text-sm">Rien d’urgent.</p>}
            {todo.map((t, i) => (
              <Link key={i} to={t.to} className="flex items-center gap-3 rounded-2xl bg-muted/50 px-4 py-3 text-sm hover:bg-muted">
                <span className={cn("h-2.5 w-2.5 rounded-full shrink-0", t.dot)} />
                <span className="flex-1">{t.text}</span>
                <ArrowRight className="h-4 w-4 text-muted-foreground" />
              </Link>
            ))}
          </section>
          <section className="lg:col-span-5 rounded-[24px] bg-card border border-border p-5 space-y-2.5">
            <h2 className="font-display text-2xl font-semibold">Occupation par espace</h2>
            {summary.per.map((x) => (
              <div key={x.room.id} className="space-y-1.5">
                <div className="flex justify-between text-sm">
                  <span>{x.room.name}</span>
                  <b className="font-semibold">{x.occ} %</b>
                </div>
                <div className="h-2 rounded-full bg-muted">
                  <div className="h-2 rounded-full bg-primary" style={{ width: `${Math.max(2, x.occ)}%` }} />
                </div>
              </div>
            ))}
          </section>
        </div>

        <section className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {LINKS.map((l) => (
            <Link key={l.to} to={l.to} className="rounded-2xl bg-card border border-border p-4 flex flex-col gap-2 hover:border-primary">
              <l.icon className="h-5 w-5 text-primary" />
              <span className="text-sm font-semibold">{l.label}</span>
            </Link>
          ))}
        </section>
      </div>
    </Wrap>
  );
};

export default AdminOverview;
