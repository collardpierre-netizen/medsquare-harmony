// Données et règles partagées par la version bêta (site public, widgets Balooh).
import { supabase } from "@/integrations/supabase/client";

export const TZ = "Europe/Brussels";

export interface PublicPractitioner {
  id: string;
  first_name: string;
  last_name: string;
  specialty: string | null;
  specialties: string[] | null;
  avatar_url: string | null;
  accepts_new_patients?: boolean;
  external_booking_url?: string | null;
}

export interface Need {
  id: string;
  label: string;
  hint: string;
  title: string;
  keywords: string[];
}

// Besoins de l'orientation. Les praticiens y sont reliés par mots-clés de leurs spécialités.
export const NEEDS: Need[] = [
  { id: "stress", label: "Stress, anxiété", hint: "Pression, crises de panique, sommeil", title: "Pour souffler", keywords: ["psycholog", "hypno", "sophro", "kinésio", "kinesio", "méditation", "pleine conscience", "émotion", "panique"] },
  { id: "epreuve", label: "Une épreuve", hint: "Deuil, séparation, changement", title: "Pour traverser", keywords: ["psycholog", "deuil", "hypno", "psychothéra"] },
  { id: "enfant", label: "Mon enfant", hint: "Attention, apprentissages, émotions", title: "Pour votre enfant", keywords: ["neuropsy", "pédiatr", "pediatr", "archaïque", "braingym", "tdah", "autisme", "tsa"] },
  { id: "tdah", label: "TDAH, autisme", hint: "Bilan, accompagnement au quotidien", title: "TDAH et autisme", keywords: ["tdah", "autisme", "tsa", "neuropsy"] },
  { id: "bouger", label: "Bouger", hint: "Yoga, pilates, danse, renforcement", title: "Pour bouger", keywords: ["yoga", "pilates", "danse", "sport", "coaching", "renforcement", "fitness"] },
  { id: "soin", label: "Prendre soin de moi", hint: "Massage, head spa, voyage sonore", title: "Pour vous chouchouter", keywords: ["massage", "head spa", "énergétique", "sonoth", "innerdance", "aroma", "fleurs de bach", "lahochi"] },
  { id: "pieds", label: "Mes pieds", hint: "Soins de pédicure", title: "Pour vos pieds", keywords: ["pédicure", "pedicure", "podo"] },
  { id: "alim", label: "Mon alimentation", hint: "Nutrition, naturopathie", title: "Pour bien manger", keywords: ["nutrition", "naturo", "diét", "diet"] },
];

export const practitionerText = (p: PublicPractitioner) =>
  [p.specialty || "", ...(p.specialties || [])].join(" · ").toLowerCase();

export const matchNeed = (list: PublicPractitioner[], need: Need) =>
  list.filter((p) => need.keywords.some((k) => practitionerText(p).includes(k)));

export const fullName = (p: { first_name: string; last_name: string }) => `${p.first_name} ${p.last_name}`.trim();
export const initials = (p: { first_name: string; last_name: string }) =>
  `${(p.first_name || "").trim()[0] || ""}${(p.last_name || "").trim()[0] || ""}`.toUpperCase();

export const fetchPractitioners = async (): Promise<PublicPractitioner[]> => {
  const { data } = await supabase
    .from("profiles")
    .select("id, first_name, last_name, specialty, specialties, avatar_url, accepts_new_patients, external_booking_url")
    .eq("is_active", true)
    .order("display_order" as any)
    .order("last_name");
  // Écarte les profils techniques sans nom de famille (ex. comptes de test)
  return ((data as PublicPractitioner[]) || []).filter((p) => (p.first_name || "").trim().length > 0 && ((p.last_name || "").trim().length > 0 || (p.specialty || "").trim().length > 0));
};

export interface PresenceBooking {
  practitioner_id: string;
  room_id: string;
  start_time: string;
  end_time: string;
}

// Réservations de salle à venir : elles disent quand chaque praticien est au centre.
export const fetchUpcomingBookings = async (days = 21): Promise<PresenceBooking[]> => {
  const now = new Date();
  const end = new Date(now.getTime() + days * 24 * 3600 * 1000);
  const { data } = await supabase
    .from("bookings")
    .select("practitioner_id, room_id, start_time, end_time")
    .gte("end_time", now.toISOString())
    .lte("start_time", end.toISOString())
    .in("status", ["confirmed", "pending"])
    .order("start_time");
  return (data as PresenceBooking[]) || [];
};

export const nextPresence = (bookings: PresenceBooking[], practitionerId: string) =>
  bookings.find((b) => b.practitioner_id === practitionerId && new Date(b.end_time) > new Date()) || null;

const dayFmt = new Intl.DateTimeFormat("fr-BE", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" });
const timeFmt = new Intl.DateTimeFormat("fr-BE", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
const ymdFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });

export const fmtDay = (d: Date | string) => dayFmt.format(new Date(d)).replace(/\.$/, "");
export const fmtTime = (d: Date | string) => timeFmt.format(new Date(d));
export const ymd = (d: Date | string) => ymdFmt.format(new Date(d));

export const isToday = (d: Date | string) => ymd(d) === ymd(new Date());
export const isTomorrow = (d: Date | string) => ymd(d) === ymd(new Date(Date.now() + 24 * 3600 * 1000));

export const presenceLabel = (b: PresenceBooking | null) => {
  if (!b) return null;
  const day = isToday(b.start_time) ? "aujourd’hui" : isTomorrow(b.start_time) ? "demain" : fmtDay(b.start_time);
  return `${day} · ${fmtTime(b.start_time)}–${fmtTime(b.end_time)}`;
};

export interface UpcomingSession {
  id: string;
  start_time: string;
  end_time: string;
  max_participants: number | null;
  activity: { id: string; title: string; category: string; price: number | null; is_free: boolean; location: string | null; practitioner_id: string } | null;
  taken?: number;
}

export const fetchUpcomingSessions = async (days = 14, withCounts = true): Promise<UpcomingSession[]> => {
  const now = new Date();
  const end = new Date(now.getTime() + days * 24 * 3600 * 1000);
  const { data } = await supabase
    .from("activity_sessions")
    .select("id, start_time, end_time, max_participants, activity:activities(id, title, category, price, is_free, location, practitioner_id, is_active)")
    .gte("start_time", now.toISOString())
    .lte("start_time", end.toISOString())
    .neq("status", "cancelled")
    .order("start_time");
  const list = ((data as any[]) || []).filter((s) => s.activity && s.activity.is_active !== false) as UpcomingSession[];
  if (withCounts) {
    await Promise.all(
      list.slice(0, 30).map(async (s) => {
        const { data: n } = await supabase.rpc("count_session_registrations", { session_uuid: s.id });
        s.taken = typeof n === "number" ? n : 0;
      }),
    );
  }
  return list;
};

export const placesLabel = (s: UpcomingSession) => {
  if (!s.max_participants) return null;
  const left = Math.max(0, s.max_participants - (s.taken || 0));
  if (left === 0) return { text: "Complet", tone: "full" as const };
  if (left <= 2) return { text: `Plus que ${left}`, tone: "few" as const };
  return { text: `${left} places`, tone: "ok" as const };
};

export interface PricingItem {
  label: string;
  price: number;
}

// Classe les forfaits d'une salle et calcule le prix ramené à l'heure ou au jour (sur 4,33 semaines par mois).
export const groupPricing = (pricing: PricingItem[] | null, hourly: number | null) => {
  const items = pricing || [];
  const hours = items
    .map((p) => ({ ...p, n: Number((p.label.match(/(\d+)\s*h/) || [])[1]) }))
    .filter((p) => p.n && /h\/sem/i.test(p.label))
    .sort((a, b) => a.n - b.n)
    .map((p) => {
      const perHour = p.price / (p.n * 4.33);
      return { ...p, unit: `${perHour.toFixed(2).replace(".", ",")} €/h`, saving: hourly ? Math.round((1 - perHour / hourly) * 100) : null };
    });
  const days = items
    .map((p) => ({ ...p, n: Number((p.label.match(/(\d+)\s*jour/) || [])[1]) }))
    .filter((p) => p.n)
    .sort((a, b) => a.n - b.n);
  const firstDay = days[0] ? days[0].price / (days[0].n * 4.33) : null;
  const daysOut = days.map((p) => {
    const perDay = p.price / (p.n * 4.33);
    return { ...p, unit: `≈ ${Math.round(perDay)} € le jour`, saving: firstDay ? Math.round((1 - perDay / firstDay) * 100) : null };
  });
  const priv = items.find((p) => /privatis/i.test(p.label)) || null;
  return { hours, days: daysOut, priv };
};
