import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, Search, X } from "lucide-react";
import BetaLayout from "@/components/beta/BetaLayout";
import PractitionerAvatar from "@/components/beta/PractitionerAvatar";
import { cn } from "@/lib/utils";
import {
  NEEDS,
  PresenceBooking,
  PublicPractitioner,
  fetchPractitioners,
  fetchUpcomingBookings,
  fullName,
  matchNeed,
  nextPresence,
  practitionerText,
  presenceLabel,
} from "@/lib/beta";

// Annuaire des praticiens : on cherche par besoin ou par nom, et on voit tout de suite quand la personne est au centre.

const BetaPraticiens = () => {
  const [params, setParams] = useSearchParams();
  const [pros, setPros] = useState<PublicPractitioner[]>([]);
  const [bookings, setBookings] = useState<PresenceBooking[]>([]);
  const [q, setQ] = useState(params.get("q") || "");
  const [loading, setLoading] = useState(true);
  const need = params.get("besoin") || "all";

  useEffect(() => {
    document.title = "Praticiens — MedSquare";
    Promise.all([fetchPractitioners(), fetchUpcomingBookings(21)]).then(([p, b]) => {
      setPros(p);
      setBookings(b);
      setLoading(false);
    });
  }, []);

  // Ordre tiré au sort pour la visite, ceux qui sont au centre dans les 7 jours devant
  const seed = useMemo(() => Object.fromEntries(pros.map((p) => [p.id, Math.random()])), [pros]);

  const list = useMemo(() => {
    const n = NEEDS.find((x) => x.id === need);
    let l = n ? matchNeed(pros, n) : pros;
    const t = q.trim().toLowerCase();
    if (t) l = l.filter((p) => `${fullName(p)} ${practitionerText(p)}`.toLowerCase().includes(t));
    const withNext = l.map((p) => ({ p, next: nextPresence(bookings, p.id) }));
    const soon = (x: (typeof withNext)[number]) => !!x.next && +new Date(x.next.start_time) - Date.now() < 7 * 24 * 3600 * 1000;
    return withNext.sort((a, b) => Number(soon(b)) - Number(soon(a)) || seed[a.p.id] - seed[b.p.id]);
  }, [pros, bookings, need, q, seed]);

  const setNeed = (id: string) => {
    const next = new URLSearchParams(params);
    if (id === "all") next.delete("besoin");
    else next.set("besoin", id);
    setParams(next, { replace: true });
  };

  return (
    <BetaLayout>
      <section className="bg-[#052E21] text-white">
        <div className="mx-auto max-w-[1320px] px-5 md:px-8 pt-10 pb-12 flex flex-col gap-6">
          <p className="text-sm font-semibold tracking-[0.08em] uppercase text-[#7FD6A8]">Les praticiens du centre</p>
          <h1 className="font-display text-[44px] md:text-[72px] font-semibold leading-[0.95] tracking-[-0.045em] max-w-[900px]">
            {pros.length ? `${pros.length} personnes` : "Des personnes"} pour prendre soin de vous.
          </h1>
          <div className="relative max-w-[640px]">
            <Search className="absolute left-5 top-1/2 -translate-y-1/2 h-5 w-5 text-[#3F5148]" aria-hidden />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Un nom, une discipline : hypnose, pilates, pédicure…"
              aria-label="Rechercher un praticien"
              className="w-full h-14 rounded-full bg-white text-[#0B1F17] pl-13 pl-[52px] pr-12 text-[16px] placeholder:text-[#6B7A72] outline-none focus:ring-4 focus:ring-[#7FD6A8]/50"
            />
            {q && (
              <button type="button" onClick={() => setQ("")} aria-label="Effacer la recherche" className="absolute right-4 top-1/2 -translate-y-1/2 h-8 w-8 grid place-items-center rounded-full hover:bg-[#F6F5F0] text-[#3F5148]">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrer par besoin">
            {[{ id: "all", label: "Tout le monde" }, ...NEEDS].map((n) => (
              <button
                key={n.id}
                type="button"
                aria-pressed={need === n.id}
                onClick={() => setNeed(n.id)}
                className={cn(
                  "rounded-full px-4 py-2.5 text-[15px] border transition-colors",
                  need === n.id ? "bg-[#7FD6A8] border-[#7FD6A8] text-[#052E21] font-semibold" : "border-[#2C6B55] hover:bg-[#0D3D2E]",
                )}
              >
                {n.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-5 md:px-8 py-12 flex flex-col gap-6">
        <p className="text-[#3F5148]" aria-live="polite">
          {loading ? "Chargement…" : list.length ? `${list.length} praticien${list.length > 1 ? "s" : ""}. Ceux qui viennent au centre cette semaine sont en premier.` : "Personne ne correspond. Essayez un autre mot ou un autre besoin."}
        </p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {loading &&
            Array.from({ length: 6 }, (_, i) => <div key={i} className="h-[168px] rounded-[24px] bg-white border border-[#E3E5DE] animate-pulse" />)}
          {list.map(({ p, next }) => (
            <Link
              key={p.id}
              to={`/beta/praticiens/${p.id}`}
              className="group rounded-[24px] bg-white border border-[#E3E5DE] hover:border-[#084734] transition-colors p-5 flex gap-4 items-start"
            >
              <PractitionerAvatar p={p} size={84} className="shrink-0 rounded-[20px]" />
              <div className="min-w-0 flex-1 flex flex-col gap-1.5">
                <p className="font-display text-xl font-semibold leading-tight group-hover:text-[#084734]">{fullName(p)}</p>
                <p className="text-sm text-[#3F5148] line-clamp-2 min-h-[2.5em]">{p.specialty}</p>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  {next ? (
                    <span className="rounded-full bg-[#DCE8E0] text-[#084734] px-3 py-1 text-xs font-semibold">{presenceLabel(next)}</span>
                  ) : (
                    <span className="rounded-full bg-[#F6F5F0] text-[#3F5148] px-3 py-1 text-xs">Sur rendez-vous</span>
                  )}
                  {p.accepts_new_patients === false && <span className="rounded-full bg-[#FBE7D3] text-[#7A3E0A] px-3 py-1 text-xs font-semibold">Complet pour l’instant</span>}
                </div>
              </div>
              <ArrowRight className="h-5 w-5 text-[#084734] opacity-0 group-hover:opacity-100 transition-opacity mt-1 shrink-0" aria-hidden />
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-5 md:px-8 pb-20">
        <div className="rounded-[32px] bg-[#DCE8E0] p-8 md:p-10 flex flex-wrap items-center justify-between gap-6">
          <div className="max-w-[620px]">
            <h2 className="font-display text-3xl md:text-4xl font-semibold tracking-[-0.03em] text-[#084734]">Vous ne savez pas vers qui aller ?</h2>
            <p className="mt-2 text-[#3F5148]">Trois questions, et on vous montre les personnes qui peuvent vous aider, avec leurs prochaines dates au centre.</p>
          </div>
          <Link to="/beta/orientation" className="rounded-full bg-[#084734] text-white px-6 py-3.5 font-semibold inline-flex items-center gap-2">
            Me laisser orienter <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </BetaLayout>
  );
};

export default BetaPraticiens;
