import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { fmtDay, fmtTime, TZ } from "@/lib/beta";
import { canPractitionerBookOnDay } from "@/lib/roomPrivatization";
import { summarizeRoomAvailability } from "@/lib/roomAvailability";

// Cockpit du locataire : ses chiffres, sa semaine au centre et un créneau libre à saisir.
interface Props {
  practitionerId: string;
  firstName: string;
}

const monthFmt = new Intl.DateTimeFormat("fr-BE", { timeZone: TZ, month: "long" });

const TenantCockpit = ({ practitionerId, firstName }: Props) => {
  const [leads, setLeads] = useState({ month: 0, unread: 0 });
  const [hours, setHours] = useState(0);
  const [next, setNext] = useState<{ start_time: string; end_time: string; room: string }[]>([]);
  const [classes, setClasses] = useState<{ title: string; start_time: string; taken: number; max: number | null }[]>([]);
  const [score, setScore] = useState<number | null>(null);
  const [slot, setSlot] = useState<{ room: string; free: number; label: string } | null>(null);

  useEffect(() => {
    (async () => {
      const now = new Date();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      const in7 = new Date(now.getTime() + 7 * 24 * 3600 * 1000);
      const in14 = new Date(now.getTime() + 14 * 24 * 3600 * 1000);
      const thirty = new Date(now.getTime() - 30 * 24 * 3600 * 1000);

      const [lm, lu, mb, nb, prof, acts, rooms, allB] = await Promise.all([
        supabase.from("practitioner_notifications").select("id", { count: "exact", head: true }).eq("practitioner_id", practitionerId).eq("type", "lead").gte("created_at", thirty.toISOString()),
        supabase.from("practitioner_notifications").select("id", { count: "exact", head: true }).eq("practitioner_id", practitionerId).eq("type", "lead").eq("is_read", false),
        supabase.from("bookings").select("start_time, end_time").eq("practitioner_id", practitionerId).neq("status", "cancelled").gte("start_time", monthStart.toISOString()).lt("start_time", monthEnd.toISOString()),
        supabase.from("bookings").select("start_time, end_time, rooms(name)").eq("practitioner_id", practitionerId).neq("status", "cancelled").gte("end_time", now.toISOString()).order("start_time").limit(4),
        supabase.from("profiles").select("profile_score").eq("id", practitionerId).maybeSingle(),
        supabase.from("activities").select("id, title").eq("practitioner_id", practitionerId).eq("is_active", true),
        supabase.from("rooms").select("id, name, is_available, opening_hours, privatized_from, privatized_until, assigned_practitioner_id, capacity").eq("is_available", true),
        supabase.from("bookings").select("room_id, start_time, end_time").neq("status", "cancelled").gte("end_time", now.toISOString()).lte("start_time", in7.toISOString()),
      ]);

      setLeads({ month: lm.count || 0, unread: lu.count || 0 });
      setHours(Math.round(((mb.data as any[]) || []).reduce((a, b) => a + (+new Date(b.end_time) - +new Date(b.start_time)) / 3600000, 0)));
      setNext(((nb.data as any[]) || []).map((b) => ({ start_time: b.start_time, end_time: b.end_time, room: b.rooms?.name || "" })));
      setScore((prof.data as any)?.profile_score ?? null);

      const ids = ((acts.data as any[]) || []).map((a) => a.id);
      if (ids.length) {
        const { data: sess } = await supabase
          .from("activity_sessions")
          .select("id, start_time, max_participants, activity_id")
          .in("activity_id", ids)
          .neq("status", "cancelled")
          .gte("start_time", now.toISOString())
          .lte("start_time", in14.toISOString())
          .order("start_time")
          .limit(3);
        const out = await Promise.all(
          ((sess as any[]) || []).map(async (s) => {
            const { data: n } = await supabase.rpc("count_session_registrations", { session_uuid: s.id });
            return { title: (acts.data as any[]).find((a) => a.id === s.activity_id)?.title || "Cours", start_time: s.start_time, taken: typeof n === "number" ? n : 0, max: s.max_participants };
          }),
        );
        setClasses(out);
      }

      // Créneau à saisir : l’espace réservable par ce locataire qui a le plus d’heures libres cette semaine
      const bookable = ((rooms.data as any[]) || []).filter((r) => (r.capacity || 0) < 20 && canPractitionerBookOnDay(r, practitionerId, now));
      const best = bookable
        .map((r) => ({ r, s: summarizeRoomAvailability(r, (allB.data as any[]) || []) }))
        .sort((a, b) => b.s.freeHours - a.s.freeHours)[0];
      if (best && best.s.freeHours > 0) setSlot({ room: best.r.name, free: best.s.freeHours, label: best.s.slots.slice(0, 3).map((x) => x.label).join(", ") });
    })();
  }, [practitionerId]);

  const kpis = useMemo(
    () => [
      { label: "Demandes de patients", value: String(leads.month), note: leads.unread ? `${leads.unread} à traiter` : "sur 30 jours", dark: true, to: "/dashboard/demandes" },
      { label: `Heures au centre en ${monthFmt.format(new Date())}`, value: `${hours} h`, note: "réservations du mois", to: "/dashboard/bookings" },
      { label: "Inscrits à mes prochains cours", value: String(classes.reduce((a, c) => a + c.taken, 0)), note: classes.length ? `${classes.length} séance${classes.length > 1 ? "s" : ""} à venir` : "pas de cours à venir", to: "/dashboard/activities" },
      { label: "Ma fiche", value: score != null ? `${score} %` : "—", note: "complétude de votre page", mint: true, to: "/dashboard/profile" },
    ],
    [leads, hours, classes, score],
  );

  return (
    <div className="space-y-4">
      <h2 className="font-display text-3xl md:text-4xl font-semibold tracking-tight">Bonjour {firstName}.</h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpis.map((k) => (
          <Link
            key={k.label}
            to={k.to}
            className={cn(
              "rounded-[22px] p-5 flex flex-col gap-1.5 transition-shadow hover:shadow-md",
              k.dark ? "bg-[#052E21] text-white" : k.mint ? "bg-[#7FD6A8] text-[#052E21]" : "bg-card border border-border",
            )}
          >
            <span className={cn("text-sm", k.dark ? "text-[#C9DDD2]" : k.mint ? "" : "text-muted-foreground")}>{k.label}</span>
            <span className={cn("font-display text-4xl font-semibold leading-none", !k.dark && !k.mint && "text-primary")}>{k.value}</span>
            <span className={cn("text-[13px]", k.dark ? "text-[#7FD6A8] font-semibold" : k.mint ? "" : "text-muted-foreground")}>{k.note}</span>
          </Link>
        ))}
      </div>
      <div className="grid lg:grid-cols-12 gap-3">
        <section className="lg:col-span-7 rounded-[24px] bg-card border border-border p-5 space-y-1">
          <div className="flex justify-between items-baseline mb-2">
            <h3 className="font-display text-xl font-semibold">Ma semaine au centre</h3>
            <Link to="/dashboard/bookings" className="text-sm font-semibold text-primary">
              Tout voir
            </Link>
          </div>
          {next.length === 0 && <p className="text-sm text-muted-foreground">Aucune réservation à venir.</p>}
          {next.map((b, i) => (
            <div key={i} className="flex items-center gap-4 py-2.5 border-b border-border last:border-0">
              <span className="w-28 font-display font-semibold capitalize">{fmtDay(b.start_time)}</span>
              <span className="flex-1 text-sm">
                {b.room} · {fmtTime(b.start_time)} – {fmtTime(b.end_time)}
              </span>
            </div>
          ))}
          {classes.map((c, i) => (
            <div key={`c${i}`} className="flex items-center gap-4 py-2.5 border-b border-border last:border-0">
              <span className="w-28 font-display font-semibold capitalize">{fmtDay(c.start_time)}</span>
              <span className="flex-1 text-sm">
                {c.title} · {fmtTime(c.start_time)}
              </span>
              <span className="rounded-full bg-[#FBE7D3] text-[#7A3E0A] px-2.5 py-0.5 text-xs font-semibold">
                {c.taken} inscrit{c.taken > 1 ? "s" : ""}
                {c.max ? ` / ${c.max}` : ""}
              </span>
            </div>
          ))}
        </section>
        <section className="lg:col-span-5 rounded-[24px] bg-[#052E21] text-white p-5 flex flex-col gap-2.5">
          <p className="text-xs font-semibold text-[#7FD6A8] tracking-[0.08em] uppercase">Créneau à saisir</p>
          {slot ? (
            <>
              <h3 className="font-display text-2xl font-semibold leading-tight">
                {slot.room} : {slot.free} h libres cette semaine.
              </h3>
              <p className="text-sm text-[#C9DDD2]">{slot.label}</p>
            </>
          ) : (
            <h3 className="font-display text-2xl font-semibold leading-tight">Réservez vos prochaines heures en quelques clics.</h3>
          )}
          <Link to="/dashboard/reserver" className="mt-auto self-start rounded-full bg-[#7FD6A8] text-[#052E21] px-4 py-2.5 text-sm font-semibold inline-flex items-center gap-2">
            Réserver dans la grille <ArrowRight className="h-4 w-4" />
          </Link>
        </section>
      </div>
    </div>
  );
};

export default TenantCockpit;
