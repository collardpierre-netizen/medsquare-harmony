// Écrans plein cadre 16:9 pour la salle d’attente (réseau Balooh), alimentés par les données réelles du site.
import { ReactNode, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import WidgetQRCode from "./WidgetQRCode";
import WidgetRental from "./WidgetRental";
import { DEFAULT_PLAYLIST, PlaylistConfig, activeFeatured, isNight, normalizePlaylist } from "@/lib/playlist";
import {
  NEEDS,
  PresenceBooking,
  PublicPractitioner,
  UpcomingSession,
  fetchPractitioners,
  fetchUpcomingBookings,
  fetchUpcomingSessions,
  fmtDay,
  fmtTime,
  fullName,
  initials,
    placesLabel,
  presenceLabel,
  ymd,
} from "@/lib/beta";

const SITE = "https://www.medsquare.be";
export const SCREEN_IDS = ["aujourdhui", "prochain-cours", "praticien", "activite", "locaux", "orientation", "respiration", "semaine", "infos", "chiffres", "louer", "salle-attente"] as const;
export type ScreenId = (typeof SCREEN_IDS)[number];

interface Room {
  id: string;
  name: string;
  photos?: string[] | null;
  surface_area?: number | null;
  capacity?: number | null;
  floor?: string | null;
}
interface ScreenActivity {
  id: string;
  title: string;
  category: string | null;
  photo_url: string | null;
  photos: string[] | null;
  max_participants: number | null;
  profiles: { first_name: string; last_name: string; avatar_url: string | null } | null;
}
export interface ScreenData {
  pros: PublicPractitioner[];
  bookings: PresenceBooking[];
  sessions: UpcomingSession[];
  rooms: Room[];
  activities: ScreenActivity[];
  config: PlaylistConfig;
  ready: boolean;
}

const useReducedMotion = () => {
  const [r, setR] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setR(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return r;
};

export const useScreenData = (): ScreenData => {
  const [data, setData] = useState<ScreenData>({ pros: [], bookings: [], sessions: [], rooms: [], activities: [], config: DEFAULT_PLAYLIST, ready: false });
  useEffect(() => {
    const load = async () => {
      const [pros, bookings, sessions, rooms, activities, config] = await Promise.all([
        fetchPractitioners(),
        fetchUpcomingBookings(14),
        fetchUpcomingSessions(14),
        supabase
          .from("rooms")
          .select("id, name, photos, surface_area, capacity, floor")
          .order("capacity", { ascending: false })
          .then((r) => (r.data as Room[]) || []),
        supabase
          .from("activities")
          .select("id, title, category, photo_url, photos, max_participants, profiles!inner(first_name, last_name, avatar_url, is_active)")
          .eq("is_active", true)
          .eq("profiles.is_active", true)
          .then((r) => ((r.data as any[]) || []) as ScreenActivity[]),
        supabase
          .from("settings")
          .select("value")
          .eq("key", "balooh_playlist")
          .maybeSingle()
          .then((r) => normalizePlaylist(r.data?.value)),
      ]);
      setData({ pros, bookings, sessions, rooms, activities, config, ready: true });
    };
    load();
    const t = setInterval(load, 10 * 60 * 1000); // mise à jour toutes les 10 min
    return () => clearInterval(t);
  }, []);
  return data;
};

const useNow = (ms = 1000) => {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
};

// Cadre commun : fond vert nuit, logo et pied de page, tailles en vw pour rester lisible à 3 m.
const Frame = ({ children, note, light }: { children: ReactNode; note?: string; light?: boolean }) => (
  <div className={`relative h-screen w-screen overflow-hidden font-sans ${light ? "bg-[#F6F5F0] text-[#0B1F17]" : "bg-[#052E21] text-white"}`}>
    {children}
    <div className="absolute left-[4.4vw] right-[4.4vw] bottom-[2.6vw] flex justify-between items-center">
      <img src={light ? "/logo-medsquare-tight.png" : "/logo-medsquare-white.png"} alt="MedSquare" className="h-[2.7vw] w-auto" />
      {note && <span className={`text-[1.4vw] ${light ? "text-[#3F5148]" : "text-[#A9C9B8]"}`}>{note}</span>}
    </div>
  </div>
);

const QR = ({ url, label }: { url: string; label: string }) => (
  <div className="flex flex-col items-center gap-[0.9vw]">
    <div className="bg-white rounded-[1.8vw] p-[1vw]">
      <WidgetQRCode url={url} size={Math.round(window.innerWidth * 0.13)} className="!p-0 !shadow-none" />
    </div>
    <span className="text-[1.4vw] text-[#C9DDD2] text-center max-w-[17vw] leading-snug">{label}</span>
  </div>
);

const roomName = (d: ScreenData, id: string) => d.rooms.find((r) => r.id === id)?.name || "";

// ---------- Aujourd’hui au centre ----------
export const todayRows = (d: ScreenData, offset = 0) => {
    const target = ymd(new Date(Date.now() + offset * 24 * 3600 * 1000));
    const today = d.bookings.filter((b) => ymd(b.start_time) === target && new Date(b.end_time) > new Date());
    const merged: { start: string; end: string; who: string; what: string; where: string }[] = [];
    today.forEach((b) => {
      const p = d.pros.find((x) => x.id === b.practitioner_id);
      if (!p) return;
      const last = merged.find((m) => m.who === fullName(p) && m.end === b.start_time);
      if (last) last.end = b.end_time;
      else merged.push({ start: b.start_time, end: b.end_time, who: fullName(p), what: p.specialty || "", where: roomName(d, b.room_id) });
    });
    d.sessions.filter((s) => ymd(s.start_time) === target && new Date(s.end_time) > new Date()).forEach((s) => merged.push({ start: s.start_time, end: s.end_time, who: s.activity!.title, what: "Cours collectif", where: s.activity!.location || "Salle polyvalente" }));
    return merged.sort((a, b) => +new Date(a.start) - +new Date(b.start)).slice(0, 5);
};

export const ScreenToday = ({ d }: { d: ScreenData }) => {
  // Aujourd’hui s’il se passe quelque chose, sinon le prochain jour avec du monde au centre
  const { rows, offset } = useMemo(() => {
    for (let o = 0; o < 7; o++) {
      const r = todayRows(d, o);
      if (r.length) return { rows: r, offset: o };
    }
    return { rows: [], offset: 0 };
  }, [d]);
  const dayDate = new Date(Date.now() + offset * 24 * 3600 * 1000);
  const date = new Intl.DateTimeFormat("fr-BE", { weekday: "long", day: "numeric", month: "long" }).format(dayDate);
  const title = offset === 0 ? "Aujourd’hui au centre" : offset === 1 ? "Demain au centre" : `${new Intl.DateTimeFormat("fr-BE", { weekday: "long" }).format(dayDate).replace(/^./, (c) => c.toUpperCase())} au centre`;
  return (
    <Frame note="Le planning se met à jour tout seul">
      <div className="absolute inset-0 px-[4.4vw] pt-[4.4vw] pb-[8vw] flex flex-col gap-[0.8vw]">
        <div className="flex justify-between items-baseline">
          <h1 className="font-display font-semibold text-[5.9vw] tracking-[-0.04em] leading-none">{title}</h1>
          <span className="font-display text-[2.6vw] text-[#7FD6A8] font-medium capitalize">{date}</span>
        </div>
        {rows.length === 0 && <p className="text-[2.4vw] text-[#C9DDD2] mt-[3vw]">Découvrez les praticiens et les cours de la semaine sur medsquare.be.</p>}
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-[17vw_1fr_15vw] gap-[1.9vw] items-center py-[1.4vw] border-b border-[#1E5C48] motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4" style={{ animationDelay: `${i * 120}ms`, animationFillMode: "both" }}>
            <span className="font-display text-[2.3vw] font-semibold text-[#7FD6A8]">
              {fmtTime(r.start)} – {fmtTime(r.end)}
            </span>
            <span>
              <b className="font-display text-[2.5vw] font-semibold">{r.who}</b>
              <br />
              <span className="text-[1.6vw] text-[#C9DDD2]">{r.what}</span>
            </span>
            <span className="text-[1.7vw] text-[#C9DDD2] text-right">{r.where}</span>
          </div>
        ))}
      </div>
    </Frame>
  );
};

// ---------- Prochain cours ----------
export const nextClass = (d: ScreenData) => d.sessions.find((s) => new Date(s.start_time) > new Date()) || null;

export const ScreenNextClass = ({ d }: { d: ScreenData }) => {
  const now = useNow();
  const s = nextClass(d);
  if (!s) return <ScreenWeek d={d} />;
  const diff = Math.max(0, Math.floor((+new Date(s.start_time) - +now) / 1000));
  const soon = diff < 3 * 3600;
  const mm = String(Math.floor(diff / 60)).padStart(2, "0");
  const ss = String(diff % 60).padStart(2, "0");
  const pl = placesLabel(s);
  return (
    <Frame>
      <div className="absolute inset-0 flex">
        <div className="flex-1 px-[4.4vw] flex flex-col justify-center gap-[1.6vw]">
          <p className="flex items-center gap-[0.9vw] text-[1.9vw] text-[#7FD6A8] font-semibold">
            <span className="h-[1.1vw] w-[1.1vw] rounded-full bg-[#7FD6A8] motion-safe:animate-pulse" />
            {soon ? "Prochain cours, dans" : `Prochain cours, ${fmtDay(s.start_time)}`}
          </p>
          <p className="font-display text-[14vw] font-semibold leading-[0.85] tracking-[-0.05em] tabular-nums">{soon ? `${mm}:${ss}` : fmtTime(s.start_time)}</p>
          <h1 className="font-display text-[5vw] font-semibold tracking-[-0.04em] leading-none">{s.activity!.title}</h1>
          <p className="text-[2vw] text-[#C9DDD2]">
            {fmtTime(s.start_time)} · {s.activity!.location || "Salle polyvalente"}
            {pl && (
              <>
                {" · "}
                <b className="text-white">{pl.text.toLowerCase()}</b>
              </>
            )}
          </p>
        </div>
        <div className="w-[33vw] bg-[#0D3D2E] grid place-items-center">
          <QR url={`${SITE}/activites/${s.activity!.id}`} label="Scannez pour réserver votre place" />
        </div>
      </div>
    </Frame>
  );
};

// ---------- Praticien à la une ----------
export const ScreenSpotlight = ({ d, index = 0 }: { d: ScreenData; index?: number }) => {
  const list = d.pros.filter((p) => p.avatar_url);
  const pool = list.length ? list : d.pros;
  const p = pool.length ? pool[index % pool.length] : null;
  if (!p) return <ScreenOrientation />;
  const next = d.bookings.find((b) => b.practitioner_id === p.id && new Date(b.end_time) > new Date()) || null;
  return (
    <Frame>
      <div className="absolute inset-0 flex flex-row-reverse">
        <div className="w-[36vw] h-full bg-[#0D3D2E] relative">
          {p.avatar_url ? (
            <img src={p.avatar_url} alt="" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <span className="absolute inset-0 grid place-items-center font-display text-[10vw] text-[#7FD6A8]">{initials(p)}</span>
          )}
        </div>
        <div className="flex-1 px-[4.4vw] flex flex-col justify-center gap-[1.6vw] pb-[5vw]">
          <p className="text-[1.7vw] text-[#7FD6A8] font-semibold tracking-[0.1em] uppercase">À la une</p>
          <h1 className="font-display text-[6.6vw] font-semibold tracking-[-0.045em] leading-[0.95] motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-6">{fullName(p)}</h1>
          <p className="text-[2.3vw] leading-snug text-[#C9DDD2] max-w-[48vw]">{p.specialty}</p>
          <div className="flex gap-[2.2vw] items-end mt-[1vw]">
            {next && (
              <div className="flex flex-col gap-[0.6vw]">
                <span className="text-[1.5vw] text-[#A9C9B8]">Au centre</span>
                <span className="font-display text-[2.9vw] font-semibold text-[#7FD6A8] capitalize">{presenceLabel(next)}</span>
              </div>
            )}
            <div className="ml-auto">
              <QR url={`${SITE}/praticiens/${p.id}`} label="Prendre rendez-vous" />
            </div>
          </div>
        </div>
      </div>
    </Frame>
  );
};

// ---------- Orientation ----------
const ORIENT = ["du stress", "votre enfant", "un deuil", "vos pieds", "l’envie de bouger", "prendre soin de vous"];
export const ScreenOrientation = () => {
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const t = setInterval(() => setI((x) => (x + 1) % ORIENT.length), 2400);
    return () => clearInterval(t);
  }, [reduced]);
  return (
    <Frame>
      <div className="absolute inset-0 px-[4.4vw] pt-[4.4vw] pb-[8vw] flex items-center gap-[3.8vw]">
        <div className="flex-1 flex flex-col gap-[2.2vw]">
          <p className="text-[2.2vw] text-[#C9DDD2]">Vous venez pour</p>
          <h1 key={i} className="font-display text-[9.4vw] font-semibold tracking-[-0.045em] leading-[0.95] text-[#7FD6A8] min-h-[19vw] motion-safe:animate-in motion-safe:fade-in">
            {ORIENT[i]}&nbsp;?
          </h1>
          <p className="text-[2.5vw] leading-snug max-w-[50vw]">Au centre, quelqu’un peut sans doute vous aider. Dites-nous ce que vous vivez, on vous oriente.</p>
          <div className="flex gap-[0.6vw]">
            {ORIENT.map((_, j) => (
              <span key={j} className="h-[0.9vw] rounded-full transition-all" style={{ width: j === i ? "3.1vw" : "0.9vw", background: j === i ? "#7FD6A8" : "#1E5C48" }} />
            ))}
          </div>
        </div>
        <QR url={`${SITE}/beta/orientation`} label="Trouver la bonne personne en 3 questions" />
      </div>
    </Frame>
  );
};

// ---------- Respiration ----------
export const ScreenBreathe = () => {
  const reduced = useReducedMotion();
  const [inhale, setInhale] = useState(true);
  useEffect(() => {
    if (reduced) return;
    const t = setInterval(() => setInhale((v) => !v), 5000);
    return () => clearInterval(t);
  }, [reduced]);
  return (
    <Frame note="Proposé par l’équipe MedSquare">
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-[3vw] pb-[4vw]">
        <div className="relative h-[30vw] w-[30vw] grid place-items-center">
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-full"
            style={{
              background: "radial-gradient(circle, #7FD6A8 0%, #2E7A5C 70%)",
              transform: `scale(${reduced ? 0.8 : inhale ? 1 : 0.55})`,
              transition: reduced ? "none" : "transform 5s ease-in-out",
            }}
          />
          <span className="relative font-display text-[3.6vw] font-semibold text-[#052E21]">{reduced ? "Respirez" : inhale ? "Inspirez" : "Expirez"}</span>
        </div>
        <p className="text-[2.3vw] text-[#C9DDD2] text-center">Une minute pour vous. Suivez le cercle&nbsp;: 5 secondes, 5 secondes.</p>
      </div>
    </Frame>
  );
};

// ---------- Cette semaine ----------
export const ScreenWeek = ({ d }: { d: ScreenData }) => {
  const days = useMemo(() => {
    const out: { key: string; label: string; items: UpcomingSession[] }[] = [];
    const base = new Date();
    base.setHours(12, 0, 0, 0);
    for (let i = 0; i < 7; i++) {
      const day = new Date(base.getTime() + i * 24 * 3600 * 1000);
      const key = ymd(day);
      out.push({ key, label: fmtDay(day), items: d.sessions.filter((s) => ymd(s.start_time) === key) });
    }
    return out;
  }, [d.sessions]);
  return (
    <Frame>
      <div className="absolute inset-0 px-[4.4vw] pt-[4.4vw] pb-[8vw] flex flex-col gap-[2.3vw]">
        <div className="flex justify-between items-end">
          <h1 className="font-display text-[5.6vw] font-semibold tracking-[-0.04em] leading-none">Cette semaine au centre</h1>
          <div className="flex items-center gap-[1.4vw]">
            <span className="text-[1.6vw] text-[#C9DDD2] text-right leading-snug">
              Réservez
              <br />
              votre place
            </span>
            <div className="bg-white rounded-[1.4vw] p-[0.8vw]">
              <WidgetQRCode url={`${SITE}/activites`} size={Math.round(window.innerWidth * 0.085)} className="!p-0 !shadow-none" />
            </div>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-[1.1vw]">
          {days.map((day) => (
            <div key={day.key} className="flex flex-col gap-[0.8vw]">
              <div className="font-display text-[2.1vw] font-semibold pb-[0.8vw] border-b-[0.25vw] border-[#7FD6A8] capitalize">{day.label}</div>
              {day.items.length === 0 && <p className="text-[1.4vw] text-[#6E9483]">—</p>}
              {day.items.slice(0, 3).map((s) => (
                <div key={s.id} className="bg-[#0D3D2E] rounded-[1.4vw] p-[1.1vw]">
                  <p className="text-[1.4vw] text-[#7FD6A8] font-semibold">{fmtTime(s.start_time)}</p>
                  <p className="font-display text-[1.5vw] font-semibold leading-tight mt-[0.3vw] line-clamp-2">{s.activity!.title.split(" / ")[0]}</p>
                  {s.activity!.title.includes(" / ") && <p className="text-[1.2vw] text-[#C9DDD2] line-clamp-1">{s.activity!.title.split(" / ").slice(1).join(" / ")}</p>}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </Frame>
  );
};

// ---------- Infos pratiques ----------
// Météo à Meslin-l’Évêque (Open-Meteo, gratuit, sans clé), rafraîchie toutes les 30 minutes
const WMO: [number[], string][] = [
  [[0], "Ciel dégagé"], [[1, 2], "Peu nuageux"], [[3], "Couvert"], [[45, 48], "Brouillard"],
  [[51, 53, 55, 56, 57], "Bruine"], [[61, 63, 65, 66, 67, 80, 81, 82], "Pluie"],
  [[71, 73, 75, 77, 85, 86], "Neige"], [[95, 96, 99], "Orage"],
];
const useWeather = () => {
  const [w, setW] = useState<{ t: number; label: string; max: number; min: number } | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("https://api.open-meteo.com/v1/forecast?latitude=50.65&longitude=3.84&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=Europe%2FBrussels&forecast_days=1")
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (!alive || !j?.current) return;
          const code = j.current.weather_code;
          setW({
            t: Math.round(j.current.temperature_2m),
            label: WMO.find(([c]) => c.includes(code))?.[1] || "",
            max: Math.round(j.daily?.temperature_2m_max?.[0]),
            min: Math.round(j.daily?.temperature_2m_min?.[0]),
          });
        })
        .catch(() => {});
    load();
    const t = setInterval(load, 30 * 60 * 1000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  return w;
};

export const ScreenInfos = () => {
  const now = useNow(10000);
  const weather = useWeather();
  const hh = new Intl.DateTimeFormat("fr-BE", { hour: "2-digit", minute: "2-digit" }).format(now);
  const day = new Intl.DateTimeFormat("fr-BE", { weekday: "long", day: "numeric", month: "long" }).format(now);
  const infos = [
    ["Votre praticien vient vous chercher", "Installez-vous, inutile de frapper."],
    ["Parking gratuit", "Sur place."],
    ["Cours et ateliers", "L’agenda complet sur medsquare.be"],
    ["Une question ?", "Demandez à votre praticien ou écrivez-nous via le site."],
  ];
  return (
    <Frame note={weather ? "Heure et météo en direct" : "Heure en direct"}>
      <div className="absolute inset-0 px-[4.4vw] pt-[4.4vw] pb-[8vw] flex gap-[3vw]">
        <div className="w-[32vw] flex flex-col justify-center gap-[0.9vw]">
          <p className="font-display text-[11.7vw] font-semibold leading-[0.9] tracking-[-0.05em] tabular-nums">{hh}</p>
          <p className="text-[2.2vw] text-[#C9DDD2] capitalize">{day}</p>
          {weather && (
            <p className="mt-[1.2vw] flex items-baseline gap-[1vw]">
              <span className="font-display text-[4.4vw] font-semibold text-[#7FD6A8] leading-none">{weather.t}°</span>
              <span className="text-[1.8vw] text-[#C9DDD2]">
                {weather.label}
                {Number.isFinite(weather.max) ? ` · ${weather.min}° / ${weather.max}°` : ""}
              </span>
            </p>
          )}
        </div>
        <div className="flex-1 grid grid-cols-2 gap-[1.1vw] content-center">
          {infos.map(([a, b]) => (
            <div key={a} className="bg-[#0D3D2E] rounded-[1.7vw] p-[1.6vw] flex flex-col gap-[0.5vw]">
              <b className="font-display text-[2vw] font-semibold">{a}</b>
              <span className="text-[1.5vw] text-[#C9DDD2]">{b}</span>
            </div>
          ))}
        </div>
      </div>
    </Frame>
  );
};

// ---------- Le centre en chiffres ----------
export const ScreenNumbers = ({ d }: { d: ScreenData }) => {
  const weekly = new Set(d.sessions.filter((s) => +new Date(s.start_time) - Date.now() < 7 * 24 * 3600 * 1000).map((s) => s.id)).size;
  const nums = [
    [String(d.pros.length || "—"), "praticiens et enseignants"],
    [String(weekly || "—"), "cours collectifs cette semaine"],
    [String(NEEDS.length), "besoins pour lesquels on vous oriente"],
    ["P", "parking gratuit sur place"],
  ];
  return (
    <Frame>
      <div className="absolute inset-0 px-[4.4vw] pt-[4.4vw] pb-[8vw] flex flex-col justify-center gap-[4.4vw]">
        <h1 className="font-display text-[5.6vw] font-semibold tracking-[-0.04em] leading-none">MedSquare, c’est&nbsp;:</h1>
        <div className="grid grid-cols-4 gap-[2.3vw]">
          {nums.map(([a, b]) => (
            <div key={b} className="flex flex-col gap-[0.8vw]">
              <span className="font-display text-[10vw] font-semibold leading-[0.9] text-[#7FD6A8] tracking-[-0.04em]">{a}</span>
              <span className="text-[1.9vw] text-[#C9DDD2]">{b}</span>
            </div>
          ))}
        </div>
      </div>
    </Frame>
  );
};

// ---------- Playlist automatique de la salle d’attente ----------

// ---------- Les locaux en photos ----------
export const ScreenRooms = ({ d, index = 0 }: { d: ScreenData; index?: number }) => {
  const shots = d.rooms.flatMap((r) => (r.photos || []).slice(0, 2).map((src) => ({ src, r })));
  if (!shots.length) return <ScreenInfos />;
  const { src, r } = shots[index % shots.length];
  const facts = [r.surface_area ? `${r.surface_area} m²` : null, r.capacity && r.capacity > 4 ? `jusqu’à ${r.capacity} personnes` : null, r.floor || null].filter(Boolean);
  return (
    <Frame>
      <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#052E21] via-[#052E21]/70 to-transparent" />
      <div className="absolute inset-0 px-[4.4vw] pb-[8vw] flex flex-col justify-end gap-[1.2vw] max-w-[62vw]">
        <p className="text-[1.9vw] text-[#7FD6A8] font-semibold">Au centre</p>
        <h1 className="font-display text-[6.4vw] font-semibold tracking-[-0.045em] leading-[0.92]">{r.name}</h1>
        {facts.length > 0 && <p className="text-[2.2vw] text-[#C9DDD2]">{facts.join(" · ")}</p>}
        <p className="text-[1.8vw] text-[#C9DDD2]">Cabinets et salle à louer à l’heure, à la journée ou à l’année : medsquare.be/louer</p>
      </div>
    </Frame>
  );
};

// ---------- Activité à la une ----------
const ACT_FALLBACK: Record<string, string> = {
  yoga: "/illustrations/yoga.webp",
  pilates: "/illustrations/pilates.webp",
  meditation: "/illustrations/meditation.webp",
  fitness: "/illustrations/fitness.webp",
  danse: "/illustrations/danse.webp",
  sophrologie: "/illustrations/sophrologie.webp",
  nutrition: "/illustrations/nutrition.webp",
};
export const ScreenActivity = ({ d, index = 0, activityId }: { d: ScreenData; index?: number; activityId?: string }) => {
  // On met en avant d’abord les activités qui ont des séances à venir
  const withSessions = d.activities.filter((a) => d.sessions.some((s) => s.activity?.id === a.id));
  const pool = withSessions.length ? withSessions : d.activities;
  const a = activityId ? d.activities.find((x) => x.id === activityId) : pool.length ? pool[index % pool.length] : null;
  if (!a) return <ScreenWeek d={d} />;
  const img = a.photo_url || a.photos?.[0] || ACT_FALLBACK[a.category || ""] || "/illustrations/atelier.webp";
  const next = d.sessions.filter((s) => s.activity?.id === a.id).slice(0, 3);
  const [base, ...lvl] = a.title.split(" / ");
  return (
    <Frame>
      <div className="absolute inset-0 flex">
        <div className="w-[42vw] h-full relative bg-[#0D3D2E]">
          <img src={img} alt="" className="absolute inset-0 h-full w-full object-cover" />
        </div>
        <div className="flex-1 px-[4vw] pt-[4.4vw] pb-[8vw] flex flex-col justify-center gap-[1.4vw]">
          <p className="text-[1.9vw] text-[#7FD6A8] font-semibold">{activityId ? "À ne pas manquer" : "Au centre, en ce moment"}</p>
          <h1 className="font-display text-[4.8vw] font-semibold tracking-[-0.04em] leading-[0.95]">{base}</h1>
          {lvl.length > 0 && <p className="text-[2vw] text-[#C9DDD2]">{lvl.join(" / ")}</p>}
          {a.profiles && (
            <p className="text-[2vw] text-[#C9DDD2]">
              avec {a.profiles.first_name} {a.profiles.last_name}
            </p>
          )}
          {next.length > 0 ? (
            <div className="flex flex-col gap-[0.6vw] mt-[0.6vw]">
              {next.map((s) => {
                const pl = placesLabel(s);
                return (
                  <p key={s.id} className="text-[2vw] flex items-baseline gap-[1vw]">
                    <b className="font-display font-semibold capitalize">{fmtDay(s.start_time)}</b>
                    <span className="tabular-nums">{fmtTime(s.start_time)}</span>
                    {pl && <span className="text-[1.6vw] text-[#7FD6A8]">{pl.text}</span>}
                  </p>
                );
              })}
            </div>
          ) : (
            <p className="text-[2vw] text-[#C9DDD2]">{(a.max_participants || 0) > 1 ? "Prochaines dates sur medsquare.be" : "Sur rendez-vous"}</p>
          )}
          <div className="flex items-center gap-[1.6vw] mt-[1vw]">
            <div className="bg-white rounded-[1.2vw] p-[0.8vw]">
              <WidgetQRCode url={`${SITE}/activites/${a.id}`} size={Math.round(window.innerWidth * 0.08)} className="!p-0 !shadow-none" />
            </div>
            <p className="text-[1.7vw] text-[#C9DDD2] max-w-[20vw]">Scannez pour voir les horaires et vous inscrire</p>
          </div>
        </div>
      </div>
    </Frame>
  );
};

export const ScreenPlaylist = ({ d }: { d: ScreenData }) => {
  const reduced = useReducedMotion();
  const [step, setStep] = useState(0);
  const now = useNow(30000);
  const cfg = d.config;
  const slideMs = cfg.slideSeconds * 1000;
  // ?nuit=0 dans l’adresse : ignore le mode nuit (utile pour tester le soir)
  const ignoreNight = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("nuit") === "0";

  const playlist = useMemo((): { id: string; activityId?: string }[] => {
    if (!ignoreNight && isNight(cfg, now)) return [{ id: "infos" }];
    let base = cfg.screens.slice();
    if (!d.sessions.length) base = base.filter((x) => x !== "semaine");
    if (![0, 1, 2, 3, 4, 5, 6].some((o) => todayRows(d, o).length)) base = base.filter((x) => x !== "aujourdhui");
    if (!base.length) base = ["infos"];
    let list: { id: string; activityId?: string }[] = base.map((id) => ({ id }));
    // Mises en avant programmées
    const feat = activeFeatured(cfg, now);
    if (feat.length) {
      const fs = feat.map((f) => ({ id: "activite", activityId: f.activity_id }));
      if (feat.some((f) => f.mode === "only")) return feat.filter((f) => f.mode === "only").map((f) => ({ id: "activite", activityId: f.activity_id }));
      list = list.flatMap((x, i) => [x, fs[i % fs.length]]);
    }
    // Un cours commence dans moins d’une heure : le compte à rebours passe une fois sur deux
    const next = nextClass(d);
    if (cfg.countdown && next && +new Date(next.start_time) - Date.now() < 60 * 60 * 1000) list = list.flatMap((x) => [x, { id: "prochain-cours" }]);
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d, cfg, Math.floor(+now / 60000), ignoreNight]);

  useEffect(() => {
    const t = setInterval(() => setStep((s) => s + 1), slideMs);
    return () => clearInterval(t);
  }, [slideMs]);

  const cur = playlist[step % playlist.length];
  // Chaque passage d’un écran « tournant » montre l’élément suivant (praticien, activité, photo)
  const round = Math.floor(step / playlist.length);
  const occ = playlist.slice(0, (step % playlist.length) + 1).filter((x) => x.id === cur.id && !x.activityId).length;
  const perRound = Math.max(1, playlist.filter((x) => x.id === cur.id && !x.activityId).length);
  const index = round * perRound + occ - 1;

  return (
    <div className="relative">
      <div key={step} className="motion-safe:animate-in motion-safe:fade-in duration-700">
        <Screen id={cur.id as ScreenId} d={d} index={index} activityId={cur.activityId} />
      </div>
      {!reduced && (
        <div aria-hidden="true" className="fixed left-0 right-0 bottom-0 h-[0.45vw] bg-[#0D3D2E]">
          <div key={step} className="h-full bg-[#7FD6A8] origin-left" style={{ animation: `ms-progress ${slideMs}ms linear forwards` }} />
        </div>
      )}
    </div>
  );
};

export const Screen = ({ id, d, index = 0, activityId }: { id: ScreenId; d: ScreenData; index?: number; activityId?: string }) => {
  switch (id) {
    case "activite":
      return <ScreenActivity d={d} index={index} activityId={activityId} />;
    case "locaux":
      return <ScreenRooms d={d} index={index} />;
    case "aujourdhui":
      return <ScreenToday d={d} />;
    case "prochain-cours":
      return <ScreenNextClass d={d} />;
    case "praticien":
      return <ScreenSpotlight d={d} index={index} />;
    case "orientation":
      return <ScreenOrientation />;
    case "respiration":
      return <ScreenBreathe />;
    case "semaine":
      return <ScreenWeek d={d} />;
    case "infos":
      return <ScreenInfos />;
    case "chiffres":
      return <ScreenNumbers d={d} />;
    case "louer":
      return (
        <div className="h-screen w-screen overflow-hidden">
          <WidgetRental config={{ id: "louer", name: "Espaces à louer", type: "rental", template: "grid", settings: { autoScroll: true, scrollInterval: 6, maxItems: 4 } }} />
        </div>
      );
    case "salle-attente":
      return <ScreenPlaylist d={d} />;
    default:
      return <ScreenInfos />;
  }
};

const BaloohScreen = ({ id }: { id: ScreenId }) => {
  const d = useScreenData();
  const needsData = !["orientation", "respiration", "infos", "louer"].includes(id);
  if (needsData && !d.ready) return <div className="h-screen w-screen bg-[#052E21]" />;
  return <Screen id={id} d={d} />;
};

export default BaloohScreen;
