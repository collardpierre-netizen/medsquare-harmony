import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, SquareParking } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import BetaLayout from "@/components/beta/BetaLayout";
import PractitionerAvatar from "@/components/beta/PractitionerAvatar";
import { cn } from "@/lib/utils";
import { HOME_DEFAULTS, HomeContent, nbsp, normalizeHome } from "@/lib/homeContent";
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
  matchNeed,
  nextPresence,
  placesLabel,
  presenceLabel,
} from "@/lib/beta";

const HOME_NEEDS = ["stress", "epreuve", "enfant", "bouger", "soin", "pieds"];

const DISCIPLINES = [
  {
    imgs: ["/illustrations/psychologie.webp", "/illustrations/sophrologie.webp", "/illustrations/meditation.webp"],
    title: "Esprit",
    text: "Psychologie, hypnose, deuil, émotions",
    to: "/orientation?besoin=stress",
  },
  {
    imgs: ["/illustrations/neuropsychologie.webp", "/illustrations/logopedie.webp", "/illustrations/famille.webp"],
    title: "Enfants & famille",
    text: "Neuropsychologie, TDAH, autisme, apprentissages",
    to: "/orientation?besoin=enfant",
  },
  {
    imgs: ["/illustrations/massage.webp", "/illustrations/headspa.webp", "/illustrations/podologie.webp", "/illustrations/nutrition.webp"],
    title: "Soins",
    text: "Massage, head spa, pédicure, naturopathie",
    to: "/orientation?besoin=soin",
  },
  {
    imgs: ["/illustrations/yoga.webp", "/illustrations/pilates.webp", "/illustrations/danse.webp", "/illustrations/fitness.webp"],
    title: "Bouger",
    text: "Yoga, pilates, danse, renforcement",
    to: "/activites",
  },
];

// Fondu enchaîné entre plusieurs images ; immobile si l’utilisateur limite les animations.
const Slideshow = ({ imgs, alt, offset = 0, every = 4500, className }: { imgs: string[]; alt: string; offset?: number; every?: number; className?: string }) => {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (imgs.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let t: ReturnType<typeof setInterval>;
    const start = setTimeout(() => {
      setI((x) => (x + 1) % imgs.length);
      t = setInterval(() => setI((x) => (x + 1) % imgs.length), every);
    }, every + offset);
    return () => {
      clearTimeout(start);
      clearInterval(t);
    };
  }, [imgs.length, every, offset]);
  return (
    <>
      {imgs.map((src, k) => (
        <img
          key={src}
          src={src}
          alt={k === i ? alt : ""}
          aria-hidden={k !== i}
          loading={k === 0 ? "lazy" : undefined}
          className={cn("absolute inset-0 h-full w-full object-cover transition-opacity duration-1000", k === i ? "opacity-100" : "opacity-0", className)}
        />
      ))}
    </>
  );
};

const toneClass = { ok: "bg-[#DCE8E0] text-[#084734]", few: "bg-[#FBE7D3] text-[#7A3E0A]", full: "bg-[#E9EDE6] text-[#3F5148]" };

const BetaHome = () => {
  const [pros, setPros] = useState<PublicPractitioner[]>([]);
  const [bookings, setBookings] = useState<PresenceBooking[]>([]);
  const [sessions, setSessions] = useState<UpcomingSession[]>([]);
  const [need, setNeed] = useState("stress");
  const [centrePhotos, setCentrePhotos] = useState<string[]>([]);
  const [home, setHome] = useState<HomeContent>(HOME_DEFAULTS);

  useEffect(() => {
    document.title = "MedSquare — soins, thérapies et cours à Ath";
    fetchPractitioners().then(setPros);
    fetchUpcomingBookings().then(setBookings);
    fetchUpcomingSessions(10).then(setSessions);
    supabase
      .from("settings")
      .select("value")
      .eq("key", "home_content")
      .maybeSingle()
      .then(({ data }) => data?.value && setHome(normalizeHome(data.value)));
    // Vraies photos des espaces (salle d’abord, puis cabinets)
    supabase
      .from("rooms")
      .select("photos, capacity")
      .order("capacity", { ascending: false })
      .then(({ data }) => {
        const all = ((data as any[]) || []).flatMap((r) => (r.photos || []) as string[]);
        setCentrePhotos(Array.from(new Set(all)).slice(0, 8));
      });
  }, []);

  const current = NEEDS.find((n) => n.id === need)!;
  // Tirage au sort fixé pour la visite (pas de réordonnancement à chaque rendu)
  const seed = useMemo(() => Object.fromEntries(pros.map((p) => [p.id, Math.random()])), [pros]);
  const results = useMemo(() => {
    const list = matchNeed(pros, current).map((p) => ({ p, next: nextPresence(bookings, p.id), r: seed[p.id] ?? Math.random() }));
    // Ordre tiré au hasard à chaque visite, pour tout le monde (plus de priorité figée)
    list.sort((a, b) => a.r - b.r);
    return list;
  }, [pros, bookings, current, seed]);

  // On montre 3 personnes à la fois et on fait tourner toutes celles qui correspondent
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(results.length / 3));
  useEffect(() => {
    setPage(0);
    if (pages < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setPage((x) => (x + 1) % pages), 6000);
    return () => clearInterval(t);
  }, [pages, need]);
  const shown = results.slice(page * 3, page * 3 + 3);

  const ticker = useMemo(() => {
    const seen = new Set<string>();
    return sessions
      .filter((s) => {
        const k = s.activity!.title + fmtDay(s.start_time);
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .slice(0, 8)
      .map((s) => `${fmtDay(s.start_time)} ${fmtTime(s.start_time)} · ${s.activity!.title}`);
  }, [sessions]);

  // Un seul créneau par cours, pour varier les propositions
  const weekCards = useMemo(() => {
    const seen = new Set<string>();
    return sessions.filter((s) => (seen.has(s.activity!.id) ? false : (seen.add(s.activity!.id), true))).slice(0, 3);
  }, [sessions]);

  return (
    <BetaLayout>
      <section className="bg-[#052E21] text-white">
        <div className="mx-auto max-w-[1320px] px-5 md:px-8 pt-10 md:pt-14 pb-14 md:pb-20 flex flex-wrap gap-10 items-stretch">
          <div className="flex-[1_1_520px] min-w-0 flex flex-col gap-6">
            <p className="flex items-center gap-2.5 text-[15px] text-[#C9DDD2]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#7FD6A8] motion-safe:animate-pulse" />
              {pros.length ? `${pros.length} praticiens · ` : ""}Meslin-l’Évêque, Ath
            </p>
            <h1 className="font-display font-semibold text-[56px] md:text-[104px] leading-[0.92] tracking-[-0.045em]">
              {nbsp(home.hero_title)}
            </h1>
            <p className="text-lg md:text-xl leading-relaxed text-[#C9DDD2] max-w-[560px]">
              {home.hero_text}
            </p>
            <div className="flex flex-wrap gap-2.5" role="group" aria-label="Choisir un besoin">
              {HOME_NEEDS.map((id) => {
                const n = NEEDS.find((x) => x.id === id)!;
                const on = id === need;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setNeed(id)}
                    className={cn(
                      "min-h-12 rounded-full px-5 py-3 text-base transition-colors",
                      on ? "bg-[#7FD6A8] text-[#052E21] font-semibold" : "border border-[#2C6B55] hover:border-[#7FD6A8]",
                    )}
                  >
                    {n.label}
                  </button>
                );
              })}
            </div>
            <Link to="/praticiens" className="self-start text-[15px] text-[#C9DDD2] underline underline-offset-4">
              Ou parcourir tous les praticiens par nom ou discipline
            </Link>
          </div>

          <div className="flex-[1_1_420px] min-w-0 bg-[#F6F5F0] text-[#0B1F17] rounded-[32px] p-5 md:p-7 flex flex-col gap-3.5">
            <div className="flex justify-between items-start gap-3">
              <div>
                <p className="font-display text-2xl font-semibold text-[#084734] tracking-tight leading-tight">
                  {results.length ? `${results.length} praticien${results.length > 1 ? "s" : ""} pour vous aider` : current.title}
                </p>
                <p className="text-sm text-[#3F5148] mt-0.5">{current.label}</p>
              </div>
              {pages > 1 && (
                <div className="flex gap-1.5 pt-2" aria-hidden="true">
                  {Array.from({ length: pages }, (_, i) => (
                    <span key={i} className={cn("h-1.5 rounded-full transition-all", i === page ? "w-5 bg-[#084734]" : "w-1.5 bg-[#C9D6CD]")} />
                  ))}
                </div>
              )}
            </div>
            {shown.map(({ p, next }) => (
              <Link key={p.id} to={`/praticiens/${p.id}`} className="bg-white rounded-[22px] p-4 flex gap-3.5 items-center hover:shadow-md transition-shadow">
                <PractitionerAvatar p={p} size={56} />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold">{fullName(p)}</p>
                  <p className="text-sm text-[#3F5148] truncate">{p.specialty}</p>
                  <p className="text-[13px] font-medium text-[#084734] mt-0.5">
                    {next ? `Au centre ${presenceLabel(next)}` : "Sur rendez-vous"}
                  </p>
                </div>
                <span className="rounded-full bg-[#084734] text-white px-4 py-2.5 text-sm font-medium">Voir</span>
              </Link>
            ))}
            {pros.length > 0 && results.length === 0 && (
              <p className="text-[15px] text-[#3F5148] bg-white rounded-[22px] p-4">
                Personne pour ce besoin pour l’instant. Écrivez-nous, on vous oriente.
              </p>
            )}
            {results.length > 3 && (
              <Link to={`/praticiens?besoin=${need}`} className="text-center text-[15px] font-semibold text-[#084734] underline underline-offset-4">
                Voir les {results.length}
              </Link>
            )}
            <Link
              to={`/orientation?besoin=${need}`}
              className="mt-auto text-center text-[15px] font-semibold text-[#084734] py-3 border border-[#C9D6CD] rounded-full hover:bg-white"
            >
              Affiner en 3 questions
            </Link>
          </div>
        </div>

        {ticker.length > 0 && (
          <div className="bg-[#7FD6A8] text-[#052E21] overflow-hidden py-4" aria-label="Prochains cours">
            <div className="flex gap-12 w-max font-display text-xl font-medium whitespace-nowrap motion-safe:animate-[ms-marquee_40s_linear_infinite]">
              {[...ticker, ...ticker].map((t, i) => (
                <span key={i} aria-hidden={i >= ticker.length} className="flex gap-12">
                  <span>{t}</span>
                  <span aria-hidden="true">✳</span>
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="mx-auto max-w-[1320px] px-5 md:px-8 pt-20 pb-10 flex flex-col gap-8">
        <div className="flex flex-wrap justify-between items-end gap-5">
          <h2 className="font-display font-semibold text-[40px] md:text-[64px] leading-none tracking-[-0.04em] text-[#084734] max-w-[760px]">
            {nbsp(home.disciplines_title)}
          </h2>
          <Link to="/orientation" className="font-semibold text-[#084734]">
            Toutes les disciplines →
          </Link>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {DISCIPLINES.map((d, idx) => (
            <Link key={d.title} to={d.to} className="relative block rounded-[28px] overflow-hidden aspect-[3/4] bg-[#DCE8E0] group">
              <div className="absolute inset-0 group-hover:scale-[1.03] transition-transform duration-500">
                <Slideshow imgs={d.imgs} alt={d.title} offset={idx * 1100} />
              </div>
              <div className="absolute left-3 right-3 bottom-3 bg-white rounded-[20px] p-4 flex flex-col gap-1 sm:h-[104px]">
                <p className="font-display text-xl font-semibold text-[#084734]">{d.title}</p>
                <p className="text-sm text-[#3F5148] hidden sm:block line-clamp-2">{d.text}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-5 md:px-8 py-12 flex flex-col gap-7">
        <div className="flex flex-wrap justify-between items-end gap-5">
          <div className="flex flex-col gap-2.5">
            <p className="text-sm font-semibold text-[#084734] tracking-[0.08em] uppercase">{home.courses_kicker}</p>
            <h2 className="font-display font-semibold text-[36px] md:text-[52px] tracking-[-0.035em] leading-none">
              {nbsp(home.courses_title)}
            </h2>
          </div>
          <Link to="/activites" className="rounded-full bg-[#084734] text-white px-5 py-3.5 text-[15px] font-semibold">
            Tout l’agenda
          </Link>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
          {weekCards.map((s) => {
            const pl = placesLabel(s);
            return (
              <Link key={s.id} to={`/activites/${s.activity!.id}`} className="bg-white rounded-3xl p-5 flex flex-col gap-3 min-h-[190px] hover:shadow-md transition-shadow">
                <p className="text-sm text-[#3F5148] capitalize">
                  {fmtDay(s.start_time)} · {fmtTime(s.start_time)} – {fmtTime(s.end_time)}
                </p>
                <p className="font-display text-2xl font-semibold leading-tight">{s.activity!.title}</p>
                <p className="text-sm text-[#3F5148]">
                  {s.activity!.location || "MedSquare"}
                  {s.activity!.price ? ` · ${s.activity!.price} €` : ""}
                </p>
                <div className="mt-auto flex justify-between items-center">
                  {pl ? <span className={cn("rounded-full px-3 py-1 text-[13px] font-semibold", toneClass[pl.tone])}>{pl.text}</span> : <span />}
                  <span className="text-sm font-semibold text-[#084734]">S’inscrire →</span>
                </div>
              </Link>
            );
          })}
          <div className="bg-[#084734] text-white rounded-3xl p-5 flex flex-col gap-3">
            <p className="font-display text-2xl font-semibold leading-tight">Un lieu pour vos stages et conférences</p>
            <p className="text-sm text-[#C9DDD2]">60 m² lumineux, jusqu’à 50 places assises, parking sur place.</p>
            <Link to="/salle" className="mt-auto self-start rounded-full bg-[#7FD6A8] text-[#052E21] px-4 py-2.5 text-sm font-semibold">
              Découvrir la grande salle
            </Link>
          </div>
        </div>
      </section>

      <section id="centre" className="mx-auto max-w-[1320px] px-5 md:px-8 py-12 grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-[#052E21] text-white rounded-[28px] p-8 md:p-9 flex flex-col gap-5">
          <h2 className="font-display font-semibold text-4xl md:text-[44px] leading-none tracking-[-0.03em]">{nbsp(home.centre_title)}</h2>
          <p className="text-[#C9DDD2] leading-relaxed">
            {home.centre_text}
          </p>
          <div className="flex gap-2.5 flex-wrap mt-auto">
            <a
              href="https://www.google.com/maps/dir/?api=1&destination=25+rue+de+la+Procession+7822+Meslin-l%27%C3%89v%C3%AAque"
              target="_blank"
              rel="noreferrer"
              className="rounded-full bg-[#7FD6A8] text-[#052E21] px-5 py-3 text-[15px] font-semibold"
            >
              Itinéraire
            </a>
            <Link to="/contact" className="rounded-full border border-[#2C6B55] px-5 py-3 text-[15px]">
              Nous écrire
            </Link>
          </div>
        </div>
        <div className="lg:col-span-4 grid grid-cols-2 gap-4">
          {[
            [String(pros.length || 15), "praticiens et enseignants", "bg-white"],
            ["22h", "ouvert en semaine", "bg-white"],
            [<SquareParking key="p" className="h-11 w-11" strokeWidth={1.75} aria-label="Parking" />, "parking gratuit sur place", "bg-[#DCE8E0]"],
            ["7/7", "cours aussi le week-end", "bg-[#DCE8E0]"],
          ].map(([a, b, bg]) => (
            <div key={b as string} className={cn("rounded-3xl p-5 flex flex-col justify-between gap-2 min-h-[140px]", bg as string)}>
              <p className="font-display text-5xl font-semibold text-[#084734] leading-none">{a}</p>
              <p className="text-sm text-[#3F5148]">{b}</p>
            </div>
          ))}
        </div>
        <div className="lg:col-span-3 rounded-[28px] overflow-hidden min-h-[280px] relative bg-[#DCE8E0]">
          {centrePhotos.length > 0 ? (
            <Slideshow imgs={centrePhotos} alt="Les espaces du centre MedSquare" every={5000} />
          ) : null}
          <span className="absolute left-3 bottom-3 rounded-full bg-white/90 text-[#052E21] text-xs font-semibold px-3 py-1.5">Photos du centre</span>
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-5 md:px-8 pt-8 pb-20">
        <div className="bg-[#7FD6A8] text-[#052E21] rounded-[36px] p-8 md:p-12 flex flex-wrap gap-8 items-center justify-between">
          <div className="flex-[1_1_520px] flex flex-col gap-3.5">
            <p className="text-sm font-semibold tracking-[0.08em] uppercase">{nbsp(home.pros_kicker)}</p>
            <h2 className="font-display font-semibold text-4xl md:text-[56px] leading-none tracking-[-0.04em]">
              {nbsp(home.pros_title)}
            </h2>
            <p className="text-[17px] leading-relaxed text-[#0B3326] max-w-[620px]">
              {home.pros_text}
            </p>
          </div>
          <div className="flex flex-col gap-2.5">
            <Link to="/louer" className="rounded-full bg-[#052E21] text-white px-6 py-4 font-semibold text-center inline-flex items-center gap-2 justify-center">
              Voir les espaces <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/louer#visite" className="rounded-full border-[1.5px] border-[#052E21] px-6 py-4 font-semibold text-center">
              Planifier une visite
            </Link>
          </div>
        </div>
      </section>
    </BetaLayout>
  );
};

export default BetaHome;
