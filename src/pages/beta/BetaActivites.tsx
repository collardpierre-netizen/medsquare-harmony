import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight, Clock, Download, MapPin, Users } from "lucide-react";
import { CENTRE_ADDRESS, downloadIcs } from "@/lib/ics";
import BetaLayout from "@/components/beta/BetaLayout";
import PractitionerAvatar from "@/components/beta/PractitionerAvatar";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { TZ, fmtTime } from "@/lib/beta";

// Cours & ateliers : l'agenda de la semaine en clair, puis les activités regroupées (cours collectifs / séances individuelles).

const CATS: Record<string, string> = {
  yoga: "Yoga",
  pilates: "Pilates",
  meditation: "Méditation",
  fitness: "Renforcement",
  danse: "Danse",
  sophrologie: "Sophrologie",
  nutrition: "Nutrition",
  autre: "Autre",
};
const FALLBACK: Record<string, string> = {
  yoga: "/illustrations/yoga.webp",
  pilates: "/illustrations/pilates.webp",
  meditation: "/illustrations/meditation.webp",
  fitness: "/illustrations/fitness.webp",
  danse: "/illustrations/danse.webp",
  sophrologie: "/illustrations/sophrologie.webp",
  nutrition: "/illustrations/nutrition.webp",
  autre: "/illustrations/atelier.webp",
};

interface Activity {
  id: string;
  title: string;
  category: string | null;
  price: number | null;
  is_free: boolean | null;
  photo_url: string | null;
  photos: string[] | null;
  duration_minutes: number | null;
  max_participants: number | null;
  profiles: { id: string; first_name: string; last_name: string; avatar_url: string | null } | null;
}
interface Session {
  id: string;
  activity_id: string;
  start_time: string;
  end_time: string;
  max_participants: number | null;
  rooms: { name: string } | null;
  taken: number;
}

const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const dayTitle = new Intl.DateTimeFormat("fr-BE", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" });
const shortDay = new Intl.DateTimeFormat("fr-BE", { timeZone: TZ, day: "numeric", month: "short" });

const splitTitle = (t: string) => {
  const [a, ...rest] = t.split(" / ");
  return { base: a.trim(), level: rest.join(" / ").trim() || null };
};
const imgOf = (a: Activity) => a.photo_url || a.photos?.[0] || FALLBACK[a.category || "autre"] || FALLBACK.autre;
const name = (p: Activity["profiles"]) => (p ? `${p.first_name} ${p.last_name}`.trim() : "");

const startOfWeek = (offset: number) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  const wd = (d.getDay() + 6) % 7; // lundi = 0
  d.setDate(d.getDate() - wd + offset * 7);
  return d;
};

const BetaActivites = () => {
  const [acts, setActs] = useState<Activity[]>([]);
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [sessions, setSessions] = useState<Session[]>([]);
  const [next, setNext] = useState<Record<string, string>>({});
  const [week, setWeek] = useState(0);
  const [cat, setCat] = useState("all");
  const [loadingWeek, setLoadingWeek] = useState(true);

  useEffect(() => {
    document.title = "Cours & ateliers — MedSquare";
    (async () => {
      const { data } = await supabase
        .from("activities")
        .select("id, title, category, price, is_free, photo_url, photos, duration_minutes, max_participants, profiles!inner(id, first_name, last_name, avatar_url, is_active)")
        .eq("is_active", true)
        .eq("profiles.is_active", true)
        .order("title");
      const list = (data as any[]) || [];
      setActs(list);
      const ids = list.map((a) => a.id);
      if (!ids.length) return;
      const [{ data: pr }, { data: nx }] = await Promise.all([
        supabase.from("activity_prices").select("activity_id, price").in("activity_id", ids),
        supabase
          .from("activity_sessions")
          .select("activity_id, start_time")
          .in("activity_id", ids)
          .neq("status", "cancelled")
          .gte("start_time", new Date().toISOString())
          .order("start_time")
          .limit(500),
      ]);
      const pm: Record<string, number> = {};
      ((pr as any[]) || []).forEach((p) => (pm[p.activity_id] = Math.min(pm[p.activity_id] ?? Infinity, Number(p.price))));
      setPrices(pm);
      const nm: Record<string, string> = {};
      ((nx as any[]) || []).forEach((s) => (nm[s.activity_id] ||= s.start_time));
      setNext(nm);
    })();
  }, []);

  useEffect(() => {
    (async () => {
      setLoadingWeek(true);
      const from = startOfWeek(week);
      const to = new Date(from);
      to.setDate(to.getDate() + 7);
      const lower = week === 0 ? new Date() : from;
      const { data } = await supabase
        .from("activity_sessions")
        .select("id, activity_id, start_time, end_time, max_participants, rooms(name)")
        .neq("status", "cancelled")
        .gte("start_time", lower.toISOString())
        .lt("start_time", to.toISOString())
        .order("start_time");
      const list = ((data as any[]) || []) as Session[];
      await Promise.all(
        list.slice(0, 40).map(async (s) => {
          const { data: n } = await supabase.rpc("count_session_registrations", { session_uuid: s.id });
          s.taken = typeof n === "number" ? n : 0;
        }),
      );
      setSessions(list);
      setLoadingWeek(false);
    })();
  }, [week]);

  const byId = useMemo(() => Object.fromEntries(acts.map((a) => [a.id, a])), [acts]);
  const cats = useMemo(() => Array.from(new Set(acts.map((a) => a.category || "autre"))).filter((c) => CATS[c] && c !== "autre"), [acts]);
  const match = (a?: Activity) => !!a && (cat === "all" || (a.category || "autre") === cat);

  const days = useMemo(() => {
    const m = new Map<string, Session[]>();
    sessions.filter((s) => match(byId[s.activity_id])).forEach((s) => {
      const k = dayKey.format(new Date(s.start_time));
      m.set(k, [...(m.get(k) || []), s]);
    });
    return Array.from(m.entries());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessions, byId, cat]);

  // Regroupe les niveaux d'un même cours (« Danse orientale / Débutant », « … / Avancé »)
  const groups = useMemo(() => {
    const m = new Map<string, Activity[]>();
    acts.filter(match).forEach((a) => {
      const k = `${splitTitle(a.title).base}|${a.profiles?.id}`;
      m.set(k, [...(m.get(k) || []), a]);
    });
    return Array.from(m.values());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acts, cat]);
  const collective = groups.filter((g) => (g[0].max_participants || 0) > 1);
  const individual = groups.filter((g) => (g[0].max_participants || 0) <= 1);

  const priceOf = (a: Activity) => {
    if (a.is_free) return "Gratuit";
    const p = prices[a.id] ?? a.price;
    return p ? `Dès ${Math.round(Number(p))} €` : null;
  };

  const from = startOfWeek(week);
  const toD = new Date(from);
  toD.setDate(toD.getDate() + 6);

  return (
    <BetaLayout>
      <section className="bg-[#052E21] text-white">
        <div className="mx-auto max-w-[1320px] px-5 md:px-8 pt-10 pb-12 flex flex-col gap-6">
          <p className="text-sm font-semibold tracking-[0.08em] uppercase text-[#7FD6A8]">Cours & ateliers</p>
          <h1 className="font-display text-[44px] md:text-[72px] font-semibold leading-[0.95] tracking-[-0.045em] max-w-[900px]">
            Bouger, souffler, apprendre. Près de chez vous.
          </h1>
          <p className="text-[#C9DDD2] text-[17px] max-w-[640px]">
            Cours collectifs et séances individuelles au centre, à Meslin-l’Évêque. Choisissez un horaire, inscrivez-vous en ligne.
          </p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrer par discipline">
            {[["all", "Tout"], ...cats.map((c) => [c, CATS[c]])].map(([v, l]) => (
              <button
                key={v}
                type="button"
                aria-pressed={cat === v}
                onClick={() => setCat(v)}
                className={cn(
                  "rounded-full px-4 py-2.5 text-[15px] border transition-colors",
                  cat === v ? "bg-[#7FD6A8] border-[#7FD6A8] text-[#052E21] font-semibold" : "border-[#2C6B55] hover:bg-[#0D3D2E]",
                )}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Agenda de la semaine */}
      <section className="mx-auto max-w-[1320px] px-5 md:px-8 py-12 flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl md:text-5xl font-semibold tracking-[-0.035em] text-[#084734]">
              {week === 0 ? "Cette semaine" : week === 1 ? "La semaine prochaine" : `Semaine du ${shortDay.format(from)}`}
            </h2>
            <p className="text-[#3F5148] mt-1">
              Du {shortDay.format(from)} au {shortDay.format(toD)}
            </p>
          </div>
          <div className="flex gap-2 items-center">
            {days.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  downloadIcs(
                    days.flatMap(([, l]) => l).map((s) => {
                      const a = byId[s.activity_id];
                      return {
                        uid: s.id,
                        start: s.start_time,
                        end: s.end_time,
                        title: `${a?.title || "Cours"} · MedSquare`,
                        description: `${a?.profiles ? `Avec ${name(a.profiles)}. ` : ""}Inscription : https://www.medsquare.be/activites/${s.activity_id}`,
                        location: CENTRE_ADDRESS,
                      };
                    }),
                    "medsquare-cours-semaine",
                    "Cours MedSquare",
                  )
                }
                className="rounded-full border border-[#C9D3CC] bg-white px-4 h-11 text-sm font-semibold inline-flex items-center gap-2 hover:border-[#084734]"
              >
                <Download className="h-4 w-4" /> <span className="hidden sm:inline">Ajouter à mon agenda</span><span className="sm:hidden">Agenda</span>
              </button>
            )}
            <button
              type="button"
              aria-label="Semaine précédente"
              disabled={week === 0}
              onClick={() => setWeek((w) => w - 1)}
              className="h-11 w-11 rounded-full border border-[#C9D3CC] bg-white grid place-items-center disabled:opacity-40"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Semaine suivante"
              disabled={week >= 5}
              onClick={() => setWeek((w) => w + 1)}
              className="h-11 w-11 rounded-full border border-[#C9D3CC] bg-white grid place-items-center disabled:opacity-40"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>

        {loadingWeek ? (
          <div className="rounded-[24px] bg-white border border-[#E3E5DE] h-40 animate-pulse" />
        ) : days.length === 0 ? (
          <div className="rounded-[24px] bg-white border border-[#E3E5DE] p-8 text-[#3F5148]">
            Pas de séance prévue {week === 0 ? "d’ici la fin de la semaine" : "cette semaine"}{cat !== "all" ? ` en ${CATS[cat].toLowerCase()}` : ""}. Regardez la
            semaine suivante.
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {days.map(([k, list]) => (
              <div key={k} className="grid md:grid-cols-[200px_1fr] gap-3 md:gap-6">
                <p className="font-display text-xl font-semibold text-[#084734] md:pt-5">{(() => { const t = dayTitle.format(new Date(list[0].start_time)); return t.charAt(0).toUpperCase() + t.slice(1); })()}</p>
                <div className="flex flex-col gap-2.5 min-w-0">
                  {list.map((s) => {
                    const a = byId[s.activity_id];
                    if (!a) return null;
                    const { base, level } = splitTitle(a.title);
                    const max = s.max_participants || a.max_participants || 0;
                    const left = max ? Math.max(0, max - (s.taken || 0)) : null;
                    const price = priceOf(a);
                    return (
                      <Link
                        key={s.id}
                        to={`/beta/activites/${a.id}`}
                        className="rounded-[20px] bg-white border border-[#E3E5DE] hover:border-[#084734] transition-colors p-4 md:p-5 grid grid-cols-[auto_1fr] md:grid-cols-[130px_1fr_auto] gap-x-5 gap-y-3 items-center"
                      >
                        <div className="flex flex-col">
                          <span className="font-display text-2xl font-semibold text-[#084734] tabular-nums leading-none">{fmtTime(s.start_time)}</span>
                          <span className="text-sm text-[#3F5148] mt-1 tabular-nums">jusqu’à {fmtTime(s.end_time)}</span>
                        </div>
                        <div className="min-w-0 flex flex-col gap-1.5">
                          <p className="font-display text-lg font-semibold leading-tight">
                            {base}
                            {level && <span className="ml-2 align-middle rounded-full bg-[#DCE8E0] text-[#084734] px-2.5 py-0.5 text-xs font-semibold">{level}</span>}
                          </p>
                          <p className="text-sm text-[#3F5148] flex flex-wrap items-center gap-x-4 gap-y-1">
                            {a.profiles && (
                              <span className="inline-flex items-center gap-1.5">
                                <PractitionerAvatar p={a.profiles as any} size={22} />
                                {name(a.profiles)}
                              </span>
                            )}
                            {s.rooms?.name && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3.5 w-3.5" />
                                {s.rooms.name}
                              </span>
                            )}
                          </p>
                        </div>
                        <div className="col-span-2 md:col-span-1 flex items-center gap-3 md:justify-end">
                          {price && <span className="text-sm font-semibold">{price}</span>}
                          {left !== null && (
                            <span
                              className={cn(
                                "rounded-full px-3 py-1 text-xs font-semibold",
                                left === 0 ? "bg-[#F3E1DE] text-[#8A2B1E]" : left <= 2 ? "bg-[#FBE7D3] text-[#7A3E0A]" : "bg-[#DCE8E0] text-[#084734]",
                              )}
                            >
                              {left === 0 ? "Complet" : left <= 2 ? `Plus que ${left}` : `${left} places`}
                            </span>
                          )}
                          <span className="ml-auto md:ml-2 rounded-full bg-[#084734] text-white px-4 py-2 text-sm font-semibold inline-flex items-center gap-1.5">
                            {left === 0 ? "Liste d’attente" : "S’inscrire"} <ArrowRight className="h-4 w-4" />
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <ActivityGrid title="Cours collectifs" subtitle="En groupe, chaque semaine." groups={collective} priceOf={priceOf} next={next} />
      <ActivityGrid title="Séances individuelles" subtitle="Sur rendez-vous, avec un praticien." groups={individual} priceOf={priceOf} next={next} />

      <section className="mx-auto max-w-[1320px] px-5 md:px-8 pt-4 pb-20">
        <div className="rounded-[32px] bg-[#7FD6A8] text-[#052E21] p-8 md:p-10 flex flex-wrap items-center justify-between gap-6">
          <div className="max-w-[640px]">
            <h2 className="font-display text-3xl md:text-4xl font-semibold tracking-[-0.03em]">Vous donnez des cours ?</h2>
            <p className="mt-2 text-[#0B3326]">La salle polyvalente accueille jusqu’à 40 personnes, avec parking. Vos inscriptions se gèrent en ligne.</p>
          </div>
          <Link to="/beta/salle" className="rounded-full bg-[#052E21] text-white px-6 py-3.5 font-semibold inline-flex items-center gap-2">
            Découvrir la salle <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </BetaLayout>
  );
};

const nextFmt = new Intl.DateTimeFormat("fr-BE", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const ActivityGrid = ({
  title,
  subtitle,
  groups,
  priceOf,
  next,
}: {
  title: string;
  subtitle: string;
  groups: Activity[][];
  priceOf: (a: Activity) => string | null;
  next: Record<string, string>;
}) => {
  if (!groups.length) return null;
  return (
    <section className="mx-auto max-w-[1320px] px-5 md:px-8 py-10 flex flex-col gap-6">
      <div>
        <h2 className="font-display text-3xl md:text-4xl font-semibold tracking-[-0.03em]">{title}</h2>
        <p className="text-[#3F5148] mt-1">{subtitle}</p>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {groups.map((g) => {
          const a = g[0];
          const { base } = splitTitle(a.title);
          const levels = g.map((x) => ({ id: x.id, level: splitTitle(x.title).level })).filter((x) => x.level);
          const nx = g.map((x) => next[x.id]).filter(Boolean).sort()[0];
          const price = priceOf(a);
          return (
            <article key={a.id} className="rounded-[24px] bg-white border border-[#E3E5DE] overflow-hidden flex flex-col">
              <Link to={`/beta/activites/${a.id}`} className="relative block aspect-[4/3] bg-[#DCE8E0]">
                <img src={imgOf(a)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                {a.category && a.category !== "autre" && CATS[a.category] && (
                  <span className="absolute left-3 top-3 rounded-full bg-white/95 text-[#084734] px-3 py-1 text-xs font-semibold">{CATS[a.category]}</span>
                )}
              </Link>
              <div className="p-4 flex flex-col gap-2.5 flex-1">
                <Link to={`/beta/activites/${a.id}`} className="font-display text-lg font-semibold leading-tight line-clamp-2 min-h-[2.6em] hover:text-[#084734]">
                  {base}
                </Link>
                {a.profiles && (
                  <p className="text-sm text-[#3F5148] inline-flex items-center gap-1.5">
                    <PractitionerAvatar p={a.profiles as any} size={22} />
                    {name(a.profiles)}
                  </p>
                )}
                <p className="text-[13px] text-[#3F5148] flex flex-wrap gap-x-3 gap-y-1">
                  {a.duration_minutes ? (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {a.duration_minutes} min
                    </span>
                  ) : null}
                  {a.max_participants ? (
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {a.max_participants > 1 ? `${a.max_participants} pers. max` : "Individuel"}
                    </span>
                  ) : null}
                  {price && <span className="font-semibold text-[#0B1F17]">{price}</span>}
                </p>
                {levels.length > 1 && (
                  <div className="flex flex-wrap gap-1.5">
                    {levels.map((l) => (
                      <Link key={l.id} to={`/beta/activites/${l.id}`} className="rounded-full border border-[#C9D3CC] px-2.5 py-1 text-xs hover:border-[#084734]">
                        {l.level}
                      </Link>
                    ))}
                  </div>
                )}
                <p className="mt-auto pt-1 text-[13px] font-semibold text-[#084734]">
                  {nx ? `Prochaine séance : ${nextFmt.format(new Date(nx))}` : "Sur rendez-vous"}
                </p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};

export default BetaActivites;
