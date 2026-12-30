// Écrans plein cadre pour la salle d’attente (réseau Balooh), en paysage comme en portrait, alimentés par les données réelles du site.
import { ReactNode, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import WidgetQRCode from "./WidgetQRCode";
import WidgetRental from "./WidgetRental";
import { photoEcran, preparer } from "@/lib/photoEcran";
import { SquareParking } from "lucide-react";
import { Shape, currentZone, useZone } from "@/lib/zone";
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
export const SCREEN_IDS = ["aujourdhui", "prochain-cours", "praticien", "activite", "locaux", "orientation", "respiration", "semaine", "infos", "chiffres", "louer", "calme", "salle-attente"] as const;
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

// Version réduite, ou l'original si elle ne vient pas
const Photo = ({ src, className }: { src: string; className: string }) => (
  <img
    src={photoEcran(src)}
    alt=""
    className={className}
    onError={(e) => {
      if (e.currentTarget.src !== src) e.currentTarget.src = src;
    }}
  />
);

const lesPhotos = (d: ScreenData) => d.rooms.flatMap((r) => (r.photos || []).slice(0, 3).map((src) => ({ src, r })));
const lesPraticiens = (d: ScreenData) => {
  const l = d.pros.filter((p) => p.avatar_url);
  return l.length ? l : d.pros;
};
const lesActivites = (d: ScreenData) => {
  const l = d.activities.filter((a) => d.sessions.some((s) => s.activity?.id === a.id));
  return l.length ? l : d.activities;
};
const photoActivite = (a: ScreenActivity) => a.photo_url || a.photos?.[0] || ACT_FALLBACK[a.category || ""] || "/illustrations/atelier.webp";

// La photo que montrera un écran, pour la préparer pendant que le précédent est encore affiché
export const photoDe = (d: ScreenData, id: string, index: number, activityId?: string): string | null => {
  const un = <T,>(l: T[]): T | undefined => l[index % l.length];
  if (id === "locaux") return un(lesPhotos(d))?.src ?? null;
  if (id === "praticien") return un(lesPraticiens(d))?.avatar_url ?? null;
  if (id === "activite") {
    const a = activityId ? d.activities.find((x) => x.id === activityId) : un(lesActivites(d));
    return a ? photoActivite(a) : null;
  }
  return null;
};

const useNow = (ms = 1000) => {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
};


// Format : une unité unique --u (1 u ≈ 1 % de la largeur en paysage). Rien ne défile : on pagine.
// La forme et --u viennent de la zone réelle (écran entier ou zone d'un skin), voir src/lib/zone.ts.
const usePortrait = () => useZone().shape === "tall";
const unitPx = () => currentZone().u;
const zoneShape = (): Shape => currentZone().shape;
// Hauteur disponible de la zone, en u
const zoneHeightU = () => {
  const z = currentZone();
  return z.h / z.u;
};

// Fait défiler des pages d'éléments au lieu de faire défiler l'écran.
const usePages = <T,>(items: T[], perPage: number, ms = 5000) => {
  const pages = Math.max(1, Math.ceil(items.length / perPage));
  const [p, setP] = useState(0);
  useEffect(() => {
    setP(0);
    if (pages < 2) return;
    const t = setInterval(() => setP((x) => (x + 1) % pages), ms);
    return () => clearInterval(t);
  }, [pages, ms]);
  return { page: items.slice(p * perPage, p * perPage + perPage), index: p, pages };
};
const PageDots = ({ index, pages }: { index: number; pages: number }) =>
  pages < 2 ? null : (
    <div className="flex gap-[calc(var(--u)*0.6)] items-center">
      {Array.from({ length: pages }, (_, i) => (
        <span key={i} className="h-[calc(var(--u)*0.7)] rounded-full transition-all duration-500" style={{ width: i === index ? "calc(var(--u)*2.4)" : "calc(var(--u)*0.7)", background: i === index ? "#7FD6A8" : "#1E5C48" }} />
      ))}
    </div>
  );

const Frame = ({ children, note, light, bg }: { children: ReactNode; note?: ReactNode; light?: boolean; bg?: ReactNode }) => {
  useZone();
  return (
  <div
    className={`ms-screen relative h-screen w-screen overflow-hidden font-sans ${light ? "bg-[#F6F5F0] text-[#0B1F17]" : "bg-[#052E21] text-white"}`}
  >
    {bg}
    {children}
    <div className="absolute left-[calc(var(--u)*4.4)] right-[calc(var(--u)*4.4)] bottom-[calc(var(--u)*2.6)] flex justify-between items-center gap-[calc(var(--u)*2)]">
      <img src={light ? "/logo-medsquare-tight.png" : "/logo-medsquare-white.png"} alt="MedSquare" className="h-[calc(var(--u)*2.7)] w-auto" />
      {note && <span className={`text-[calc(var(--u)*1.4)] text-right ${light ? "text-[#3F5148]" : "text-[#A9C9B8]"}`}>{note}</span>}
    </div>
  </div>
  );
};

const QR = ({ url, label, size = 13 }: { url: string; label?: string; size?: number }) => (
  <div className="flex flex-col items-center gap-[calc(var(--u)*1.2)] shrink-0">
    <div className="bg-white rounded-[calc(var(--u)*2)] p-[calc(var(--u)*1.2)]">
      <WidgetQRCode url={url} size={Math.round(unitPx() * size)} className="!p-0 !shadow-none" />
    </div>
    {label && <span className="text-[calc(var(--u)*1.5)] text-[#C9DDD2] text-center max-w-[calc(var(--u)*18)] tall:max-w-[calc(var(--u)*40)] sq:max-w-[calc(var(--u)*30)] leading-snug">{label}</span>}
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
  d.sessions
    .filter((s) => ymd(s.start_time) === target && new Date(s.end_time) > new Date())
    .forEach((s) => merged.push({ start: s.start_time, end: s.end_time, who: s.activity!.title.split(" / ")[0], what: s.activity!.title.split(" / ").slice(1).join(" / ") || "Cours collectif", where: s.activity!.location || "Salle polyvalente" }));
  return merged.sort((a, b) => +new Date(a.start) - +new Date(b.start));
};

export const ScreenToday = ({ d }: { d: ScreenData }) => {
  const { shape } = useZone();
  const portrait = shape === "tall" || shape === "sq";
  const { rows, offset } = useMemo(() => {
    for (let o = 0; o < 7; o++) {
      const r = todayRows(d, o);
      if (r.length) return { rows: r, offset: o };
    }
    return { rows: [] as ReturnType<typeof todayRows>, offset: 0 };
  }, [d]);
  // Nombre de lignes : fixe en plein écran (validé), calculé sur la hauteur de la zone sinon
  const perPage = shape === "tall" ? 9 : shape === "wide" ? 5 : shape === "sq" ? Math.max(3, Math.floor((zoneHeightU() - 27) / 8.2)) : 2 * Math.max(2, Math.floor((zoneHeightU() - 17) / 7.4));
  const { page, index, pages } = usePages(rows, perPage, 5000);
  const dayDate = new Date(Date.now() + offset * 24 * 3600 * 1000);
  const date = new Intl.DateTimeFormat("fr-BE", { weekday: "long", day: "numeric", month: "long" }).format(dayDate);
  const title = offset === 0 ? "Aujourd’hui au centre" : offset === 1 ? "Demain au centre" : `${new Intl.DateTimeFormat("fr-BE", { weekday: "long" }).format(dayDate).replace(/^./, (c) => c.toUpperCase())} au centre`;
  return (
    <Frame note={<PageDots index={index} pages={pages} />}>
      <div className="absolute inset-0 px-[calc(var(--u)*4.4)] pt-[calc(var(--u)*4.4)] ban:pt-[calc(var(--u)*2.6)] pb-[calc(var(--u)*8)] ban:pb-[calc(var(--u)*6)] flex flex-col gap-[calc(var(--u)*0.8)]">
        <div className="flex tall:flex-col sq:flex-col justify-between items-baseline tall:items-start sq:items-start gap-[calc(var(--u)*1)] mb-[calc(var(--u)*1)]">
          <h1 className="font-display font-semibold text-[calc(var(--u)*5.9)] ban:text-[calc(var(--u)*4.2)] tracking-[-0.04em] leading-none">{title}</h1>
          <span className="font-display text-[calc(var(--u)*2.6)] text-[#7FD6A8] font-medium capitalize">{date}</span>
        </div>
        {rows.length === 0 && <p className="text-[calc(var(--u)*2.4)] text-[#C9DDD2] mt-[calc(var(--u)*3)]">Découvrez les praticiens et les cours de la semaine sur medsquare.be.</p>}
        <div key={index} className="flex flex-col ban:grid ban:grid-cols-2 ban:gap-x-[calc(var(--u)*4)]">
          {page.map((r, i) => (
            <div
              key={i}
              className="grid grid-cols-[calc(var(--u)*17)_1fr_calc(var(--u)*15)] tall:grid-cols-[calc(var(--u)*22)_1fr] sq:grid-cols-[calc(var(--u)*19)_1fr] gap-[calc(var(--u)*1.9)] items-center py-[calc(var(--u)*1.4)] border-b border-[#1E5C48] motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4"
              style={{ animationDelay: `${i * 90}ms`, animationFillMode: "both" }}
            >
              <span className="font-display text-[calc(var(--u)*2.3)] font-semibold text-[#7FD6A8] tabular-nums">
                {fmtTime(r.start)} – {fmtTime(r.end)}
              </span>
              <span className="min-w-0">
                <b className="font-display text-[calc(var(--u)*2.5)] font-semibold block truncate">{r.who}</b>
                <span className="text-[calc(var(--u)*1.6)] text-[#C9DDD2] block truncate">
                  {r.what}
                  {portrait && r.where ? ` · ${r.where}` : ""}
                </span>
              </span>
              <span className="text-[calc(var(--u)*1.7)] text-[#C9DDD2] text-right tall:hidden sq:hidden truncate">{r.where}</span>
            </div>
          ))}
        </div>
      </div>
    </Frame>
  );
};

// ---------- Prochain cours ----------
export const nextClass = (d: ScreenData) => d.sessions.find((s) => new Date(s.start_time) > new Date()) || null;

export const ScreenNextClass = ({ d }: { d: ScreenData }) => {
  const now = useNow();
  const { shape } = useZone();
  const s = nextClass(d);
  if (!s) return <ScreenWeek d={d} />;
  const diff = Math.max(0, Math.floor((+new Date(s.start_time) - +now) / 1000));
  const soon = diff < 3 * 3600;
  const hh = Math.floor(diff / 3600);
  const mm = String(Math.floor((diff % 3600) / 60)).padStart(2, "0");
  const ss = String(diff % 60).padStart(2, "0");
  const pl = placesLabel(s);
  const [base, ...lvl] = s.activity!.title.split(" / ");
  return (
    <Frame>
      <div className="absolute inset-0 flex tall:flex-col sq:flex-col">
        <div className="flex-1 px-[calc(var(--u)*4.4)] tall:pt-[calc(var(--u)*8)] sq:pt-[calc(var(--u)*4)] ban:pb-[calc(var(--u)*4)] flex flex-col justify-center gap-[calc(var(--u)*1.6)] min-w-0">
          <p className="flex items-center gap-[calc(var(--u)*0.9)] text-[calc(var(--u)*1.9)] text-[#7FD6A8] font-semibold">
            <span className="h-[calc(var(--u)*1.1)] w-[calc(var(--u)*1.1)] rounded-full bg-[#7FD6A8] motion-safe:animate-pulse" />
            {soon ? "Prochain cours, dans" : `Prochain cours, ${fmtDay(s.start_time)}`}
          </p>
          <p className="font-display text-[calc(var(--u)*13)] ban:text-[calc(var(--u)*10)] font-semibold leading-[0.85] tracking-[-0.05em] tabular-nums">{soon ? `${hh ? `${hh}:` : ""}${mm}:${ss}` : fmtTime(s.start_time)}</p>
          <h1 className="font-display text-[calc(var(--u)*4.6)] font-semibold tracking-[-0.04em] leading-[1]">{base}</h1>
          {lvl.length > 0 && <p className="text-[calc(var(--u)*2.2)] text-[#C9DDD2]">{lvl.join(" / ")}</p>}
          <p className="text-[calc(var(--u)*2)] text-[#C9DDD2]">
            {fmtTime(s.start_time)} · {s.activity!.location || "Salle polyvalente"}
            {pl && (
              <>
                {" · "}
                <b className="text-white">{pl.text.toLowerCase()}</b>
              </>
            )}
          </p>
        </div>
        <div className="w-[calc(var(--u)*33)] tall:w-full tall:h-[calc(var(--u)*52)] tall:pb-[calc(var(--u)*8)] sq:w-full sq:h-[calc(var(--u)*32)] sq:pb-[calc(var(--u)*6)] ban:w-[calc(var(--u)*30)] bg-[#0D3D2E] grid place-items-center">
          <QR url={`${SITE}/activites/${s.activity!.id}`} label="Scannez pour réserver votre place" size={shape === "sq" ? 15 : shape === "ban" ? 18 : 13} />
        </div>
      </div>
    </Frame>
  );
};

// ---------- Praticien à la une ----------
export const ScreenSpotlight = ({ d, index = 0 }: { d: ScreenData; index?: number }) => {
  const { shape } = useZone();
  const pool = lesPraticiens(d);
  const p = pool.length ? pool[index % pool.length] : null;
  if (!p) return <ScreenOrientation />;
  const next = d.bookings.find((b) => b.practitioner_id === p.id && new Date(b.end_time) > new Date()) || null;
  return (
    <Frame>
      <div key={p.id} className="absolute inset-0 flex flex-row-reverse tall:flex-col sq:flex-col motion-safe:animate-in motion-safe:fade-in duration-700">
        <div className="w-[calc(var(--u)*36)] h-full tall:w-full tall:h-[calc(var(--u)*62)] sq:w-full sq:h-auto sq:flex-1 sq:min-h-[calc(var(--u)*24)] ban:w-[calc(var(--u)*44)] bg-[#0D3D2E] relative shrink-0">
          {p.avatar_url ? (
            <Photo src={p.avatar_url} className="absolute inset-0 h-full w-full object-cover sq:object-[center_22%]" />
          ) : (
            <span className="absolute inset-0 grid place-items-center font-display text-[calc(var(--u)*10)] text-[#7FD6A8]">{initials(p)}</span>
          )}
        </div>
        <div className="flex-1 sq:flex-none px-[calc(var(--u)*4.4)] flex flex-col justify-center gap-[calc(var(--u)*1.6)] ban:gap-[calc(var(--u)*1.1)] pb-[calc(var(--u)*6)] tall:pb-[calc(var(--u)*9)] sq:pt-[calc(var(--u)*3)] sq:pb-[calc(var(--u)*7.5)] ban:pt-[calc(var(--u)*2)] ban:pb-[calc(var(--u)*5.5)] min-w-0">
          <p className="text-[calc(var(--u)*1.7)] text-[#7FD6A8] font-semibold tracking-[0.1em] uppercase">À la une</p>
          <h1 className="font-display text-[calc(var(--u)*6.2)] ban:text-[calc(var(--u)*5.2)] font-semibold tracking-[-0.045em] leading-[0.95]">{fullName(p)}</h1>
          <p className="text-[calc(var(--u)*2.3)] leading-snug text-[#C9DDD2] max-w-[calc(var(--u)*48)] tall:max-w-none sq:max-w-none ban:max-w-[calc(var(--u)*80)] line-clamp-2 ban:line-clamp-1">{p.specialty}</p>
          <div className="flex gap-[calc(var(--u)*2.2)] items-end mt-[calc(var(--u)*1)]">
            {next && (
              <div className="flex flex-col gap-[calc(var(--u)*0.6)]">
                <span className="text-[calc(var(--u)*1.5)] text-[#A9C9B8]">Au centre</span>
                <span className="font-display text-[calc(var(--u)*2.9)] font-semibold text-[#7FD6A8] capitalize">{presenceLabel(next)}</span>
              </div>
            )}
            <div className="ml-auto">
              <QR url={`${SITE}/praticiens/${p.id}`} label="Prendre rendez-vous" size={shape === "sq" ? 10 : shape === "ban" ? 9 : 11} />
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
      <div className="absolute inset-0 px-[calc(var(--u)*4.4)] pt-[calc(var(--u)*4.4)] pb-[calc(var(--u)*8)] flex tall:flex-col sq:flex-col items-center tall:items-start sq:items-start tall:justify-center sq:justify-center gap-[calc(var(--u)*3.8)] sq:gap-[calc(var(--u)*3)] ban:pt-[calc(var(--u)*2.6)] ban:pb-[calc(var(--u)*6)] ban:px-[calc(var(--u)*8)]">
        <div className="flex-1 tall:flex-none sq:flex-none flex flex-col gap-[calc(var(--u)*2.2)] ban:gap-[calc(var(--u)*1.4)]">
          <p className="text-[calc(var(--u)*2.2)] text-[#C9DDD2]">Vous venez pour</p>
          <h1 key={i} className="font-display text-[calc(var(--u)*9)] ban:text-[calc(var(--u)*7.5)] font-semibold tracking-[-0.045em] leading-[0.95] text-[#7FD6A8] min-h-[calc(var(--u)*18)] ban:min-h-[calc(var(--u)*7.5)] motion-safe:animate-in motion-safe:fade-in">
            {ORIENT[i]}&nbsp;?
          </h1>
          <p className="text-[calc(var(--u)*2.5)] leading-snug max-w-[calc(var(--u)*50)] tall:max-w-none sq:max-w-none ban:max-w-[calc(var(--u)*90)]">Au centre, quelqu’un peut sans doute vous aider. Dites-nous ce que vous vivez, on vous oriente.</p>
          <div className="flex gap-[calc(var(--u)*0.6)]">
            {ORIENT.map((_, j) => (
              <span key={j} className="h-[calc(var(--u)*0.9)] rounded-full transition-all" style={{ width: j === i ? "calc(var(--u)*3.1)" : "calc(var(--u)*0.9)", background: j === i ? "#7FD6A8" : "#1E5C48" }} />
            ))}
          </div>
        </div>
        <QR url={`${SITE}/orientation`} label="Trouver la bonne personne en 3 questions" size={zoneShape() === "ban" ? 15 : 13} />
      </div>
    </Frame>
  );
};

// ---------- Respiration ----------
// Cycle lent : 4 s d'inspiration, 6 s d'expiration. Fond photo apaisant.
export const ScreenBreathe = () => {
  const reduced = useReducedMotion();
  const [inhale, setInhale] = useState(true);
  useEffect(() => {
    if (reduced) return;
    const t = setTimeout(() => setInhale((v) => !v), inhale ? 4000 : 6000);
    return () => clearTimeout(t);
  }, [inhale, reduced]);
  return (
    <Frame
      note="Une minute pour vous"
      bg={
        <>
          <picture>
            <source media="(orientation: portrait)" srcSet="/illustrations/respiration-portrait.webp" />
            <img src="/illustrations/respiration-paysage.webp" alt="" className="absolute inset-0 h-full w-full object-cover" />
          </picture>
          <div className="absolute inset-0 bg-[#052E21]/35" />
        </>
      }
    >
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-[calc(var(--u)*3.4)] pb-[calc(var(--u)*5)]">
        <div className="relative h-[calc(var(--u)*28)] w-[calc(var(--u)*28)] tall:h-[calc(var(--u)*56)] tall:w-[calc(var(--u)*56)] sq:h-[calc(var(--u)*44)] sq:w-[calc(var(--u)*44)] ban:h-[calc(var(--u)*26)] ban:w-[calc(var(--u)*26)] grid place-items-center">
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-full border-[calc(var(--u)*0.2)] border-white/40"
            style={{ transform: `scale(${reduced ? 0.85 : inhale ? 1 : 0.6})`, transition: reduced ? "none" : `transform ${inhale ? 4 : 6}s cubic-bezier(.45,.05,.55,.95)` }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-[8%] rounded-full backdrop-blur-[calc(var(--u)*0.6)]"
            style={{
              background: "radial-gradient(circle, rgba(127,214,168,.55) 0%, rgba(127,214,168,.18) 60%, rgba(127,214,168,0) 75%)",
              transform: `scale(${reduced ? 0.85 : inhale ? 1 : 0.6})`,
              transition: reduced ? "none" : `transform ${inhale ? 4 : 6}s cubic-bezier(.45,.05,.55,.95)`,
            }}
          />
          <span key={String(inhale)} className="relative font-display text-[calc(var(--u)*3.4)] font-medium tracking-[-0.02em] motion-safe:animate-in motion-safe:fade-in duration-1000">
            {reduced ? "Respirez" : inhale ? "Inspirez" : "Expirez lentement"}
          </span>
        </div>
        <p className="text-[calc(var(--u)*2.1)] text-white/85 text-center max-w-[calc(var(--u)*60)] tall:max-w-[calc(var(--u)*80)] leading-snug">Relâchez les épaules. Laissez le cercle guider votre souffle.</p>
      </div>
    </Frame>
  );
};

// ---------- Calme dans les locaux ----------
export const ScreenCalm = () => (
  <Frame light note="Merci pour les patients et les praticiens">
    <div className="absolute inset-0 px-[calc(var(--u)*6)] pt-[calc(var(--u)*4.4)] pb-[calc(var(--u)*8)] flex tall:flex-col sq:flex-col items-center tall:justify-center sq:justify-center gap-[calc(var(--u)*5)] sq:gap-[calc(var(--u)*3.4)] ban:px-[calc(var(--u)*10)] ban:pt-[calc(var(--u)*2.6)] ban:pb-[calc(var(--u)*6)]">
      <div className="relative h-[calc(var(--u)*26)] w-[calc(var(--u)*26)] tall:h-[calc(var(--u)*50)] tall:w-[calc(var(--u)*50)] sq:h-[calc(var(--u)*26)] sq:w-[calc(var(--u)*26)] ban:h-[calc(var(--u)*25)] ban:w-[calc(var(--u)*25)] shrink-0 rounded-full bg-[#DCE8E0] grid place-items-center">
        <span aria-hidden="true" className="absolute inset-[-calc(var(--u)*3)] rounded-full border-[calc(var(--u)*0.2)] border-[#DCE8E0] motion-safe:animate-ping [animation-duration:4s]" />
        <span className="font-display text-[calc(var(--u)*7)] font-semibold text-[#084734] tracking-[-0.04em]">chut…</span>
      </div>
      <div className="flex flex-col gap-[calc(var(--u)*2)] tall:items-center tall:text-center sq:items-center sq:text-center">
        <h1 className="font-display text-[calc(var(--u)*5.6)] font-semibold tracking-[-0.04em] leading-[0.98] text-[#084734]">Ici, on parle tout bas.</h1>
        <p className="text-[calc(var(--u)*2.3)] text-[#3F5148] leading-snug max-w-[calc(var(--u)*52)] tall:max-w-none sq:max-w-[calc(var(--u)*64)] ban:max-w-[calc(var(--u)*80)]">
          Des consultations ont lieu derrière ces portes. Merci de garder le calme et de mettre votre téléphone en silencieux.
        </p>
        <div className="flex flex-wrap gap-[calc(var(--u)*1)] tall:justify-center sq:justify-center">
          {["Téléphone en silencieux", "Voix basse", "Portes fermées doucement"].map((t) => (
            <span key={t} className="rounded-full bg-white border border-[#C9D3CC] px-[calc(var(--u)*1.6)] py-[calc(var(--u)*0.8)] text-[calc(var(--u)*1.6)] text-[#084734]">
              {t}
            </span>
          ))}
        </div>
      </div>
    </div>
  </Frame>
);

// ---------- Cette semaine ----------
export const ScreenWeek = ({ d }: { d: ScreenData }) => {
  const { shape } = useZone();
  const portrait = shape === "tall";
  const days = useMemo(() => {
    const out: { key: string; label: string; items: UpcomingSession[] }[] = [];
    const base = new Date();
    base.setHours(12, 0, 0, 0);
    for (let i = 0; i < 7; i++) {
      const day = new Date(base.getTime() + i * 24 * 3600 * 1000);
      const key = ymd(day);
      const items = d.sessions.filter((s) => ymd(s.start_time) === key);
      if (items.length) out.push({ key, label: fmtDay(day), items });
    }
    return out;
  }, [d.sessions]);
  // Par forme : jours par page, colonnes, cours par jour (la hauteur décide du nombre de cours en carré et en bandeau)
  const H = zoneHeightU();
  const perPage = shape === "sq" ? 2 : shape === "ban" ? 5 : 4;
  const { page, index, pages } = usePages(days, perPage, 6000);
  const cols = portrait ? 1 : Math.max(1, Math.min(perPage, page.length));
  const maxPerDay = portrait ? 4 : shape === "sq" ? Math.max(3, Math.floor((H - 25) / 8.4)) : shape === "ban" ? Math.max(1, Math.floor((H - 24) / 8.3)) : 3;
  return (
    <Frame note={<PageDots index={index} pages={pages} />}>
      <div className="absolute inset-0 px-[calc(var(--u)*4.4)] pt-[calc(var(--u)*3.4)] ban:pt-[calc(var(--u)*2.4)] pb-[calc(var(--u)*7)] ban:pb-[calc(var(--u)*5.6)] flex flex-col gap-[calc(var(--u)*2)] ban:gap-[calc(var(--u)*1.4)]">
        <div className="flex justify-between items-center gap-[calc(var(--u)*2)]">
          <h1 className="font-display text-[calc(var(--u)*4.8)] ban:text-[calc(var(--u)*4)] font-semibold tracking-[-0.04em] leading-none">Cette semaine au centre</h1>
          <div className="flex items-center gap-[calc(var(--u)*1.6)] shrink-0">
            <span className="text-[calc(var(--u)*1.6)] text-[#C9DDD2] text-right leading-snug tall:hidden sq:hidden">
              Réservez
              <br />
              votre place
            </span>
            <QR url={`${SITE}/activites`} size={shape === "ban" ? 5.5 : 6.5} />
          </div>
        </div>
        {days.length === 0 && <p className="text-[calc(var(--u)*2.4)] text-[#C9DDD2]">Les prochains cours arrivent bientôt. L’agenda complet est sur medsquare.be.</p>}
        <div key={index} className="grid gap-[calc(var(--u)*1.6)] motion-safe:animate-in motion-safe:fade-in duration-700" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {page.map((day) => (
            <div key={day.key} className={portrait ? "grid grid-cols-[calc(var(--u)*18)_1fr] gap-[calc(var(--u)*2)] items-start border-t border-[#1E5C48] pt-[calc(var(--u)*1.6)]" : "flex flex-col gap-[calc(var(--u)*1)]"}>
              <div className={`font-display text-[calc(var(--u)*2.3)] font-semibold capitalize ${portrait ? "pt-[calc(var(--u)*0.8)]" : "pb-[calc(var(--u)*0.9)] border-b-[calc(var(--u)*0.25)] border-[#7FD6A8]"}`}>{day.label}</div>
              <div className="flex flex-col gap-[calc(var(--u)*1)] min-w-0">
                {day.items.slice(0, maxPerDay).map((s) => {
                  const [base, ...lvl] = s.activity!.title.split(" / ");
                  return (
                    <div key={s.id} className="bg-[#0D3D2E] rounded-[calc(var(--u)*1.6)] px-[calc(var(--u)*1.4)] py-[calc(var(--u)*1.1)] flex flex-col gap-[calc(var(--u)*0.25)]">
                      <p className="text-[calc(var(--u)*1.6)] text-[#7FD6A8] font-semibold tabular-nums">{fmtTime(s.start_time)}</p>
                      <p className="font-display text-[calc(var(--u)*1.9)] font-semibold leading-[1.15]">{base}</p>
                      {lvl.length > 0 && <p className="text-[calc(var(--u)*1.45)] text-[#C9DDD2] leading-snug ban:hidden">{lvl.join(" / ")}</p>}
                    </div>
                  );
                })}
                {day.items.length > maxPerDay && <p className="text-[calc(var(--u)*1.5)] text-[#A9C9B8]">+ {day.items.length - maxPerDay} autres sur medsquare.be</p>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Frame>
  );
};

// ---------- Infos pratiques ----------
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
      <div className="absolute inset-0 px-[calc(var(--u)*4.4)] pt-[calc(var(--u)*4.4)] pb-[calc(var(--u)*8)] flex tall:flex-col sq:flex-col tall:justify-center sq:justify-center gap-[calc(var(--u)*3)] ban:pt-[calc(var(--u)*2.6)] ban:pb-[calc(var(--u)*6)]">
        <div className="w-[calc(var(--u)*32)] tall:w-full sq:w-full flex flex-col justify-center gap-[calc(var(--u)*0.9)]">
          <p className="font-display text-[calc(var(--u)*11.7)] font-semibold leading-[0.9] tracking-[-0.05em] tabular-nums">{hh}</p>
          <p className="text-[calc(var(--u)*2.2)] text-[#C9DDD2] capitalize">{day}</p>
          {weather && (
            <p className="mt-[calc(var(--u)*1.2)] flex items-baseline gap-[calc(var(--u)*1)]">
              <span className="font-display text-[calc(var(--u)*4.4)] font-semibold text-[#7FD6A8] leading-none">{weather.t}°</span>
              <span className="text-[calc(var(--u)*1.8)] text-[#C9DDD2]">
                {weather.label}
                {Number.isFinite(weather.max) ? ` · ${weather.min}° / ${weather.max}°` : ""}
              </span>
            </p>
          )}
        </div>
        <div className="flex-1 tall:flex-none sq:flex-none grid grid-cols-2 ban:grid-cols-4 gap-[calc(var(--u)*1.1)] content-center">
          {infos.map(([a, b]) => (
            <div key={a} className="bg-[#0D3D2E] rounded-[calc(var(--u)*1.7)] p-[calc(var(--u)*1.6)] flex flex-col gap-[calc(var(--u)*0.5)]">
              <b className="font-display text-[calc(var(--u)*2)] font-semibold leading-tight">{a}</b>
              <span className="text-[calc(var(--u)*1.5)] text-[#C9DDD2]">{b}</span>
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
  const nums: [ReactNode, string][] = [
    [String(d.pros.length || "—"), "praticiens et enseignants"],
    [String(weekly || "—"), "cours collectifs cette semaine"],
    [String(NEEDS.length), "besoins pour lesquels on vous oriente"],
    [<SquareParking key="p" className="h-[calc(var(--u)*9)] w-[calc(var(--u)*9)]" strokeWidth={1.6} aria-label="Parking" />, "parking gratuit sur place"],
  ];
  return (
    <Frame>
      <div className="absolute inset-0 px-[calc(var(--u)*4.4)] pt-[calc(var(--u)*4.4)] pb-[calc(var(--u)*8)] flex flex-col justify-center gap-[calc(var(--u)*4.4)] ban:gap-[calc(var(--u)*3)] ban:pt-[calc(var(--u)*2.6)] ban:pb-[calc(var(--u)*6)] ban:px-[calc(var(--u)*8)]">
        <h1 className="font-display text-[calc(var(--u)*5.6)] font-semibold tracking-[-0.04em] leading-none">MedSquare, c’est&nbsp;:</h1>
        <div className="grid grid-cols-4 tall:grid-cols-2 sq:grid-cols-2 gap-[calc(var(--u)*2.3)] tall:gap-y-[calc(var(--u)*6)] sq:gap-y-[calc(var(--u)*5)]">
          {nums.map(([a, b]) => (
            <div key={b} className="flex flex-col gap-[calc(var(--u)*0.8)]">
              <span className="font-display text-[calc(var(--u)*10)] h-[calc(var(--u)*10)] flex items-end font-semibold leading-[0.9] text-[#7FD6A8] tracking-[-0.04em]">{a}</span>
              <span className="text-[calc(var(--u)*1.9)] text-[#C9DDD2]">{b}</span>
            </div>
          ))}
        </div>
      </div>
    </Frame>
  );
};

// ---------- Les locaux en photos ----------
export const ScreenRooms = ({ d, index = 0 }: { d: ScreenData; index?: number }) => {
  const shots = lesPhotos(d);
  if (!shots.length) return <ScreenInfos />;
  const { src, r } = shots[index % shots.length];
  const facts = [r.surface_area ? `${r.surface_area} m²` : null, r.capacity && r.capacity > 4 ? `jusqu’à ${r.capacity} personnes` : null, r.floor || null].filter(Boolean);
  return (
    <Frame>
      <Photo key={src} src={src} className="absolute inset-0 h-full w-full object-cover motion-safe:animate-in motion-safe:fade-in duration-1000" />
      <div className="absolute inset-0 bg-gradient-to-r tall:bg-gradient-to-t sq:bg-gradient-to-t from-[#052E21] via-[#052E21]/70 to-transparent" />
      <div className="absolute inset-0 px-[calc(var(--u)*4.4)] pb-[calc(var(--u)*8)] flex flex-col justify-end gap-[calc(var(--u)*1.2)] max-w-[calc(var(--u)*62)] tall:max-w-none sq:max-w-none ban:max-w-[calc(var(--u)*90)] ban:pb-[calc(var(--u)*6)]">
        <p className="text-[calc(var(--u)*1.9)] text-[#7FD6A8] font-semibold">Au centre</p>
        <h1 className="font-display text-[calc(var(--u)*6.4)] font-semibold tracking-[-0.045em] leading-[0.92]">{r.name}</h1>
        {facts.length > 0 && <p className="text-[calc(var(--u)*2.2)] text-[#C9DDD2]">{facts.join(" · ")}</p>}
        <p className="text-[calc(var(--u)*1.8)] text-[#C9DDD2]">Cabinets et salle à louer à l’heure, à la journée ou à l’année : medsquare.be/louer</p>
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
  const { shape } = useZone();
  const pool = lesActivites(d);
  const a = activityId ? d.activities.find((x) => x.id === activityId) : pool.length ? pool[index % pool.length] : null;
  if (!a) return <ScreenWeek d={d} />;
  const img = photoActivite(a);
  const next = d.sessions.filter((s) => s.activity?.id === a.id).slice(0, shape === "ban" || shape === "sq" ? 2 : 3);
  const [base, ...lvl] = a.title.split(" / ");
  return (
    <Frame>
      <div key={a.id} className="absolute inset-0 flex tall:flex-col sq:flex-col motion-safe:animate-in motion-safe:fade-in duration-700">
        <div className="w-[calc(var(--u)*42)] h-full tall:w-full tall:h-[calc(var(--u)*60)] sq:w-full sq:h-auto sq:flex-1 sq:min-h-[calc(var(--u)*20)] ban:w-[calc(var(--u)*50)] relative bg-[#0D3D2E] shrink-0">
          <Photo src={img} className="absolute inset-0 h-full w-full object-cover" />
        </div>
        <div className="flex-1 sq:flex-none px-[calc(var(--u)*4)] pt-[calc(var(--u)*4.4)] sq:pt-[calc(var(--u)*3)] ban:pt-[calc(var(--u)*2.4)] pb-[calc(var(--u)*8)] ban:pb-[calc(var(--u)*5.6)] flex flex-col justify-center gap-[calc(var(--u)*1.4)] ban:gap-[calc(var(--u)*1)] min-w-0">
          <p className="text-[calc(var(--u)*1.9)] text-[#7FD6A8] font-semibold">{activityId ? "À ne pas manquer" : "Au centre, en ce moment"}</p>
          <h1 className="font-display text-[calc(var(--u)*4.8)] font-semibold tracking-[-0.04em] leading-[0.95]">{base}</h1>
          {lvl.length > 0 && <p className="text-[calc(var(--u)*2)] text-[#C9DDD2]">{lvl.join(" / ")}</p>}
          {a.profiles && (
            <p className="text-[calc(var(--u)*2)] text-[#C9DDD2]">
              avec {a.profiles.first_name} {a.profiles.last_name}
            </p>
          )}
          {next.length > 0 ? (
            <div className="flex flex-col gap-[calc(var(--u)*0.6)] mt-[calc(var(--u)*0.6)]">
              {next.map((s) => {
                const pl = placesLabel(s);
                return (
                  <p key={s.id} className="text-[calc(var(--u)*2)] flex items-baseline gap-[calc(var(--u)*1)]">
                    <b className="font-display font-semibold capitalize">{fmtDay(s.start_time)}</b>
                    <span className="tabular-nums">{fmtTime(s.start_time)}</span>
                    {pl && <span className="text-[calc(var(--u)*1.6)] text-[#7FD6A8]">{pl.text}</span>}
                  </p>
                );
              })}
            </div>
          ) : (
            <p className="text-[calc(var(--u)*2)] text-[#C9DDD2]">{(a.max_participants || 0) > 1 ? "Prochaines dates sur medsquare.be" : "Sur rendez-vous"}</p>
          )}
          <div className="flex items-center gap-[calc(var(--u)*2)] mt-[calc(var(--u)*1.4)]">
            <QR url={`${SITE}/activites/${a.id}`} size={shape === "sq" ? 9 : 8} />
            <p className="text-[calc(var(--u)*1.8)] text-[#C9DDD2] max-w-[calc(var(--u)*22)] tall:max-w-none sq:max-w-none leading-snug">Scannez pour voir les horaires et vous inscrire</p>
          </div>
        </div>
      </div>
    </Frame>
  );
};

// ---------- Playlist automatique de la salle d’attente ----------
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

  // Chaque passage d’un écran « tournant » montre l’élément suivant (praticien, activité, photo)
  const passage = (s: number) => {
    const e = playlist[s % playlist.length];
    const round = Math.floor(s / playlist.length);
    const occ = playlist.slice(0, (s % playlist.length) + 1).filter((x) => x.id === e.id && !x.activityId).length;
    const perRound = Math.max(1, playlist.filter((x) => x.id === e.id && !x.activityId).length);
    return { cur: e, index: round * perRound + occ - 1 };
  };
  const { cur, index } = passage(step);
  const suivant = passage(step + 1);
  const photoSuivante = photoDe(d, suivant.cur.id, suivant.index, suivant.cur.activityId);
  useEffect(() => preparer(photoSuivante), [photoSuivante]);

  return (
    <div className="relative">
      <div key={step} className="motion-safe:animate-in motion-safe:fade-in duration-700">
        <Screen id={cur.id as ScreenId} d={d} index={index} activityId={cur.activityId} />
      </div>
      {!reduced && (
        <div aria-hidden="true" className="fixed left-0 right-0 bottom-0 h-[calc(var(--u)*0.45)] bg-[#0D3D2E]">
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
    case "calme":
      return <ScreenCalm />;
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

// Écran seul (sans playlist) : les écrans « tournants » changent d'élément tout seuls, en partant d'un point au hasard.
const ROTATING = ["praticien", "activite", "locaux"];
const BaloohScreen = ({ id }: { id: ScreenId }) => {
  const d = useScreenData();
  const [start] = useState(() => Math.floor(Math.random() * 1000));
  const [tick, setTick] = useState(0);
  const ms = (d.config?.slideSeconds || 15) * 1000;
  useEffect(() => {
    if (!ROTATING.includes(id)) return;
    const t = setInterval(() => setTick((x) => x + 1), ms);
    return () => clearInterval(t);
  }, [id, ms]);
  const photoSuivante = d.ready ? photoDe(d, id, start + tick + 1) : null;
  useEffect(() => preparer(photoSuivante), [photoSuivante]);
  const needsData = !["orientation", "respiration", "calme", "infos", "louer"].includes(id);
  if (needsData && !d.ready) return <div className="h-screen w-screen bg-[#052E21]" />;
  return <Screen id={id} d={d} index={start + tick} />;
};

export default BaloohScreen;
