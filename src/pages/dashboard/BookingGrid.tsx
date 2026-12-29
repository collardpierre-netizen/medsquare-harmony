import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { addDays, setHours, setMinutes, startOfDay } from "date-fns";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import SmartDashboardLayout from "@/components/dashboard/SmartDashboardLayout";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { canPractitionerBookOnDay } from "@/lib/roomPrivatization";
import { getOpeningHours } from "@/components/dashboard/bookings/utils";
import { TZ } from "@/lib/beta";

// Réservation de salle en grille : on clique les heures libres, le prix s’affiche, on confirme.
// Mêmes règles que l’écran Réservations : privatisations, conflits avec réservations et cours, notifications.

interface Room {
  id: string;
  name: string;
  hourly_rate: number | null;
  is_available: boolean;
  privatized_from: string | null;
  privatized_until: string | null;
  assigned_practitioner_id: string | null;
}
interface Busy {
  room_id: string;
  start_time: string;
  end_time: string;
  mine: boolean;
  label?: string;
}

const hourFmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const dayFmt = new Intl.DateTimeFormat("fr-BE", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" });
const toH = (iso: string) => {
  const [h, m] = hourFmt.format(new Date(iso)).split(":").map(Number);
  return h + m / 60;
};

const BookingGrid = () => {
  const { profile } = useAuth();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [busy, setBusy] = useState<Busy[]>([]);
  const [dayIndex, setDayIndex] = useState(0);
  const [sel, setSel] = useState<Record<string, true>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(startOfDay(new Date()), i)), []);
  const day = days[dayIndex];
  const { start: open, end: close } = getOpeningHours(day);
  const hours = useMemo(() => Array.from({ length: Math.max(0, close - open) }, (_, i) => open + i), [open, close]);

  const load = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    const from = startOfDay(day);
    const to = addDays(from, 1);
    const [r, b, s] = await Promise.all([
      supabase.from("rooms").select("id, name, hourly_rate, is_available, privatized_from, privatized_until, assigned_practitioner_id").eq("is_available", true).order("name"),
      supabase.from("bookings").select("room_id, start_time, end_time, practitioner_id").neq("status", "cancelled").lt("start_time", to.toISOString()).gt("end_time", from.toISOString()),
      supabase.from("activity_sessions").select("room_id, start_time, end_time, activities(title, practitioner_id)").eq("status", "scheduled").lt("start_time", to.toISOString()).gt("end_time", from.toISOString()),
    ]);
    setRooms(((r.data as Room[]) || []).filter((x) => canPractitionerBookOnDay(x as any, profile.id, day)));
    setBusy([
      ...((b.data as any[]) || []).map((x) => ({ room_id: x.room_id, start_time: x.start_time, end_time: x.end_time, mine: x.practitioner_id === profile.id })),
      ...((s.data as any[]) || [])
        .filter((x) => x.room_id)
        .map((x) => ({ room_id: x.room_id, start_time: x.start_time, end_time: x.end_time, mine: x.activities?.practitioner_id === profile.id, label: x.activities?.title })),
    ]);
    setLoading(false);
  }, [profile, day]);

  useEffect(() => {
    setSel({});
    load();
  }, [load]);

  const cellState = (roomId: string, h: number) => {
    const past = setHours(new Date(day), h + 1) <= new Date();
    const b = busy.find((x) => x.room_id === roomId && toH(x.start_time) < h + 1 && (toH(x.end_time) || 24) > h);
    if (b) return b.mine ? "mine" : "busy";
    return past ? "past" : "free";
  };

  const toggle = (roomId: string, h: number) => {
    const k = `${roomId}|${h}`;
    setSel((s) => {
      const n = { ...s };
      if (n[k]) delete n[k];
      else n[k] = true;
      return n;
    });
  };

  // Regroupe les heures contiguës d’une même salle en réservations
  const ranges = useMemo(() => {
    const byRoom: Record<string, number[]> = {};
    Object.keys(sel).forEach((k) => {
      const [r, h] = k.split("|");
      (byRoom[r] ||= []).push(Number(h));
    });
    const out: { room: Room; from: number; to: number }[] = [];
    Object.entries(byRoom).forEach(([rid, hs]) => {
      const room = rooms.find((r) => r.id === rid);
      if (!room) return;
      hs.sort((a, b) => a - b);
      let start = hs[0];
      let prev = hs[0];
      hs.slice(1).forEach((h) => {
        if (h !== prev + 1) {
          out.push({ room, from: start, to: prev + 1 });
          start = h;
        }
        prev = h;
      });
      out.push({ room, from: start, to: prev + 1 });
    });
    return out;
  }, [sel, rooms]);

  const total = ranges.reduce((a, r) => a + (r.to - r.from) * (r.room.hourly_rate || 0), 0);
  const totalHours = ranges.reduce((a, r) => a + (r.to - r.from), 0);

  const confirm = async () => {
    if (!profile || !ranges.length) return;
    setSaving(true);
    const rows = ranges.map((r) => ({
      practitioner_id: profile.id,
      room_id: r.room.id,
      start_time: setMinutes(setHours(new Date(day), r.from), 0).toISOString(),
      end_time: setMinutes(setHours(new Date(day), r.to), 0).toISOString(),
      notes: null,
    }));
    // Vérification des conflits juste avant d’enregistrer
    for (const row of rows) {
      const [{ data: eb }, { data: es }] = await Promise.all([
        supabase.from("bookings").select("id").eq("room_id", row.room_id).neq("status", "cancelled").lt("start_time", row.end_time).gt("end_time", row.start_time),
        supabase.from("activity_sessions").select("id, activities(practitioner_id)").eq("room_id", row.room_id).eq("status", "scheduled").lt("start_time", row.end_time).gt("end_time", row.start_time),
      ]);
      const others = ((es as any[]) || []).filter((s) => s.activities?.practitioner_id !== profile.id);
      if ((eb && eb.length) || others.length) {
        toast.error("Un créneau vient d’être pris. La grille est mise à jour.");
        setSaving(false);
        setSel({});
        load();
        return;
      }
    }
    const { error } = await supabase.from("bookings").insert(rows);
    if (error) {
      toast.error("Impossible de créer la réservation.");
      setSaving(false);
      return;
    }
    toast.success(rows.length > 1 ? `${rows.length} réservations créées, en attente de confirmation.` : "Réservation créée, en attente de confirmation.");
    // Notifications identiques à l’écran Réservations
    for (const row of rows) {
      const { data: created } = await supabase
        .from("bookings")
        .select("id")
        .eq("practitioner_id", row.practitioner_id)
        .eq("room_id", row.room_id)
        .eq("start_time", row.start_time)
        .eq("end_time", row.end_time)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (created) {
        supabase.functions.invoke("notify-new-booking", { body: { booking_id: created.id } }).catch(() => {});
        const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
        fetch(`https://${projectId}.supabase.co/functions/v1/notify-admin-center`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "booking", booking_id: created.id }),
        }).catch(() => {});
      }
    }
    setSaving(false);
    setSel({});
    load();
  };

  return (
    <SmartDashboardLayout>
      <div className="max-w-7xl space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight">Réserver une salle</h1>
            <p className="text-muted-foreground mt-1">Cliquez les heures libres, le prix se calcule tout seul. Pour une réservation récurrente, passez par l’écran Réservations.</p>
          </div>
          <Link to="/dashboard/bookings" className="text-sm font-semibold text-primary">
            Mes réservations →
          </Link>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Jour">
          {days.map((d, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={dayIndex === i}
              onClick={() => setDayIndex(i)}
              className={cn(
                "shrink-0 rounded-2xl px-4 py-2.5 text-sm capitalize border",
                dayIndex === i ? "bg-primary text-primary-foreground border-primary font-semibold" : "bg-card border-border",
              )}
            >
              {dayFmt.format(d)}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-5 items-start">
          <section className="flex-[999_1_640px] min-w-0 rounded-[24px] bg-card border border-border p-4 overflow-x-auto">
            {loading ? (
              <div className="py-16 grid place-items-center">
                <Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Chargement" />
              </div>
            ) : rooms.length === 0 ? (
              <p className="p-6 text-muted-foreground">Aucun espace réservable ce jour-là.</p>
            ) : (
              <div className="min-w-[760px] space-y-2">
                <div className="grid gap-1 text-xs text-muted-foreground" style={{ gridTemplateColumns: `150px repeat(${hours.length}, minmax(0,1fr))` }}>
                  <span />
                  {hours.map((h) => (
                    <span key={h} className="text-center">
                      {h}h
                    </span>
                  ))}
                </div>
                {rooms.map((r) => (
                  <div key={r.id} className="grid gap-1 items-stretch" style={{ gridTemplateColumns: `150px repeat(${hours.length}, minmax(0,1fr))` }}>
                    <div className="flex flex-col justify-center pr-2">
                      <span className="font-semibold text-sm">{r.name}</span>
                      {r.hourly_rate ? <span className="text-xs text-muted-foreground">{r.hourly_rate} €/h HTVA</span> : null}
                    </div>
                    {hours.map((h) => {
                      const st = cellState(r.id, h);
                      const on = !!sel[`${r.id}|${h}`];
                      const label = `${r.name} ${h}h : ${on ? "sélectionné" : { free: "libre", busy: "déjà réservé", mine: "votre réservation", past: "passé" }[st]}`;
                      return (
                        <button
                          key={h}
                          type="button"
                          disabled={st !== "free"}
                          aria-pressed={on}
                          aria-label={label}
                          title={label}
                          onClick={() => toggle(r.id, h)}
                          className={cn(
                            "h-12 rounded-[10px] transition-colors",
                            on && "bg-[#084734]",
                            !on && st === "free" && "bg-[#DCE8E0] hover:bg-[#9FD2B5]",
                            st === "mine" && "bg-[#7FD6A8]",
                            st === "busy" && "bg-[repeating-linear-gradient(45deg,#E3E5DE,#E3E5DE_4px,#F3F4F0_4px,#F3F4F0_8px)] cursor-not-allowed",
                            st === "past" && "bg-muted opacity-50 cursor-not-allowed",
                          )}
                        />
                      );
                    })}
                  </div>
                ))}
                <div className="flex flex-wrap gap-4 pt-2 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5"><span className="h-3.5 w-3.5 rounded bg-[#DCE8E0]" />Libre</span>
                  <span className="flex items-center gap-1.5"><span className="h-3.5 w-3.5 rounded bg-[#084734]" />Votre sélection</span>
                  <span className="flex items-center gap-1.5"><span className="h-3.5 w-3.5 rounded bg-[#7FD6A8]" />Déjà à vous</span>
                  <span className="flex items-center gap-1.5"><span className="h-3.5 w-3.5 rounded bg-[repeating-linear-gradient(45deg,#E3E5DE,#E3E5DE_3px,#F3F4F0_3px,#F3F4F0_6px)]" />Pris</span>
                </div>
              </div>
            )}
          </section>

          <aside className="flex-[1_1_300px] min-w-0 rounded-[24px] bg-[#052E21] text-white p-5 flex flex-col gap-3.5">
            <h2 className="font-display text-2xl font-semibold">Ma réservation</h2>
            {ranges.length === 0 ? (
              <p className="text-sm text-[#C9DDD2]">Sélectionnez des heures libres dans la grille. Le prix s’affiche ici.</p>
            ) : (
              <>
                {ranges.map((r, i) => (
                  <div key={i} className="flex justify-between gap-3 text-sm border-b border-[#1E5C48] pb-2.5">
                    <span>
                      {r.room.name} · {r.from}:00 – {r.to}:00
                    </span>
                    <b className="font-semibold">{r.room.hourly_rate ? `${(r.to - r.from) * r.room.hourly_rate} €` : "—"}</b>
                  </div>
                ))}
                <div className="flex justify-between items-baseline">
                  <span className="text-sm text-[#C9DDD2]">
                    {totalHours} h · total HTVA
                  </span>
                  <span className="font-display text-4xl font-semibold text-[#7FD6A8]">{total} €</span>
                </div>
                <p className="text-xs text-[#A9C9B8]">Au tarif horaire. Si vous avez un forfait, la facturation en tient compte.</p>
                <button type="button" disabled={saving} onClick={confirm} className="rounded-full bg-[#7FD6A8] text-[#052E21] py-3.5 font-semibold inline-flex justify-center items-center gap-2">
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Confirmer la réservation
                </button>
              </>
            )}
          </aside>
        </div>
      </div>
    </SmartDashboardLayout>
  );
};

export default BookingGrid;
