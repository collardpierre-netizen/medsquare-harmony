import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import BetaLayout from "@/components/beta/BetaLayout";
import PractitionerAvatar from "@/components/beta/PractitionerAvatar";
import { cn } from "@/lib/utils";
import {
  NEEDS,
  PresenceBooking,
  PublicPractitioner,
  TZ,
  fetchPractitioners,
  fetchUpcomingBookings,
  fullName,
  matchNeed,
  presenceLabel,
} from "@/lib/beta";

const MOMENTS = [
  { id: "matin", label: "En matinée", from: 0, to: 12 },
  { id: "aprem", label: "L’après-midi", from: 12, to: 17 },
  { id: "soir", label: "En soirée", from: 17, to: 24 },
  { id: "we", label: "Le week-end", from: 0, to: 24 },
  { id: "tous", label: "Peu importe", from: 0, to: 24 },
];
const WHO = [
  { id: "moi", label: "Pour moi" },
  { id: "enfant", label: "Pour mon enfant" },
  { id: "proche", label: "Pour un proche" },
];

const hourFmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hourCycle: "h23", weekday: "short" });
const parts = (d: string) => {
  const p = Object.fromEntries(hourFmt.formatToParts(new Date(d)).map((x) => [x.type, x.value]));
  return { h: Number(p.hour), we: p.weekday === "Sat" || p.weekday === "Sun" };
};

const pill = (on: boolean) =>
  cn(
    "min-h-12 rounded-full px-6 py-3.5 text-[17px] transition-colors",
    on ? "bg-[#084734] text-white font-semibold" : "bg-white border border-[#D7DFD9] hover:border-[#084734]",
  );

const BetaOrientation = () => {
  const [params, setParams] = useSearchParams();
  const initialNeed = params.get("besoin");
  const [step, setStep] = useState(initialNeed ? 2 : 1);
  const [need, setNeed] = useState<string | null>(initialNeed);
  const [moment, setMoment] = useState("tous");
  const [who, setWho] = useState(initialNeed === "enfant" || initialNeed === "tdah" ? "enfant" : "moi");
  const [pros, setPros] = useState<PublicPractitioner[]>([]);
  const [bookings, setBookings] = useState<PresenceBooking[]>([]);

  useEffect(() => {
    document.title = "Trouver le bon praticien — MedSquare";
    fetchPractitioners().then(setPros);
    fetchUpcomingBookings(28).then(setBookings);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [step]);

  const needObj = NEEDS.find((n) => n.id === need) || null;
  const m = MOMENTS.find((x) => x.id === moment)!;

  const results = useMemo(() => {
    if (!needObj) return [];
    return matchNeed(pros, needObj)
      .map((p) => {
        const slots = bookings.filter((b) => {
          if (b.practitioner_id !== p.id) return false;
          const { h, we } = parts(b.start_time);
          if (moment === "we") return we;
          if (moment === "tous") return true;
          return !we && h >= m.from && h < m.to;
        });
        return { p, slots: slots.slice(0, 3) };
      })
      .sort((a, b) => b.slots.length - a.slots.length);
  }, [pros, bookings, needObj, moment, m]);

  const pick = (id: string) => {
    setNeed(id);
    setWho(id === "enfant" || id === "tdah" ? "enfant" : "moi");
    setParams({ besoin: id }, { replace: true });
    setStep(2);
  };

  return (
    <BetaLayout dark={false}>
      <div className="mx-auto max-w-[1200px] px-5 md:px-8 pt-8 pb-20 flex flex-col gap-8">
        <div className="flex gap-2" aria-label={`Étape ${step} sur 3`}>
          {[1, 2, 3].map((i) => (
            <div key={i} className={cn("flex-1 h-1.5 rounded-full", i <= step ? "bg-[#084734]" : "bg-[#DCE8E0]")} />
          ))}
        </div>

        {step === 1 && (
          <section className="flex flex-col gap-7">
            <p className="text-[15px] font-semibold text-[#084734]">Étape 1 sur 3</p>
            <h1 className="font-display font-semibold text-5xl md:text-[72px] leading-[0.98] tracking-[-0.04em]">Qu’est-ce qui vous amène&nbsp;?</h1>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {NEEDS.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => pick(n.id)}
                  className="text-left bg-white border border-[#E3E5DE] hover:border-[#084734] rounded-3xl p-6 min-h-[128px] flex flex-col justify-end gap-2 transition-colors"
                >
                  <span className="font-display text-[22px] font-semibold">{n.label}</span>
                  <span className="text-sm text-[#3F5148]">{n.hint}</span>
                </button>
              ))}
              <Link to="/beta/contact" className="bg-[#DCE8E0] rounded-3xl p-6 min-h-[128px] flex flex-col justify-end gap-2">
                <span className="font-display text-[22px] font-semibold text-[#084734]">Je ne sais pas trop</span>
                <span className="text-sm text-[#3F5148]">Écrivez-nous, on vous oriente sans engagement</span>
              </Link>
            </div>
          </section>
        )}

        {step === 2 && needObj && (
          <section className="flex flex-col gap-7">
            <p className="text-[15px] font-semibold text-[#084734]">Étape 2 sur 3 · {needObj.label}</p>
            <h1 className="font-display font-semibold text-5xl md:text-[72px] leading-[0.98] tracking-[-0.04em]">Quand êtes-vous disponible&nbsp;?</h1>
            <div className="flex gap-3 flex-wrap" role="group" aria-label="Moment">
              {MOMENTS.map((x) => (
                <button key={x.id} type="button" aria-pressed={moment === x.id} onClick={() => setMoment(x.id)} className={pill(moment === x.id)}>
                  {x.label}
                </button>
              ))}
            </div>
            <h2 className="font-display font-semibold text-3xl tracking-tight mt-3">C’est pour qui&nbsp;?</h2>
            <div className="flex gap-3 flex-wrap" role="group" aria-label="Pour qui">
              {WHO.map((x) => (
                <button key={x.id} type="button" aria-pressed={who === x.id} onClick={() => setWho(x.id)} className={pill(who === x.id)}>
                  {x.label}
                </button>
              ))}
            </div>
            <div className="flex gap-3 mt-3">
              <button type="button" onClick={() => setStep(1)} className="rounded-full border border-[#C9D6CD] px-6 py-3.5">
                Retour
              </button>
              <button type="button" onClick={() => setStep(3)} className="rounded-full bg-[#084734] text-white px-7 py-3.5 font-semibold">
                Voir qui peut m’aider
              </button>
            </div>
          </section>
        )}

        {step === 3 && needObj && (
          <section className="flex flex-col gap-7">
            <div className="flex flex-wrap justify-between items-end gap-5">
              <div className="flex flex-col gap-3">
                <p className="text-[15px] font-semibold text-[#084734]">
                  {needObj.label} · {m.label} · {WHO.find((w) => w.id === who)!.label}
                </p>
                <h1 className="font-display font-semibold text-4xl md:text-[64px] leading-none tracking-[-0.04em]">
                  {results.length ? "Voici qui peut vous aider." : "On cherche ensemble."}
                </h1>
              </div>
              <button type="button" onClick={() => setStep(1)} className="rounded-full border border-[#C9D6CD] px-5 py-3">
                Recommencer
              </button>
            </div>
            {results.length === 0 && (
              <p className="text-lg bg-white rounded-3xl p-6">
                Personne au centre ne correspond exactement pour l’instant.{" "}
                <Link to="/beta/contact" className="font-semibold text-[#084734] underline">
                  Écrivez-nous
                </Link>
                , on vous oriente vers la bonne personne.
              </p>
            )}
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {results.map(({ p, slots }) => (
                <article key={p.id} className="bg-white rounded-[28px] p-6 flex flex-col gap-4">
                  <div className="flex gap-3.5 items-center">
                    <PractitionerAvatar p={p} size={64} />
                    <div className="min-w-0">
                      <p className="font-display text-[22px] font-semibold leading-tight">{fullName(p)}</p>
                      <p className="text-sm text-[#3F5148]">{p.specialty}</p>
                    </div>
                  </div>
                  <p className="text-[13px] font-semibold text-[#3F5148] tracking-[0.04em] uppercase">Au centre prochainement</p>
                  <div className="flex gap-2 flex-wrap">
                    {slots.length ? (
                      slots.map((s) => (
                        <span key={s.start_time} className="rounded-full bg-[#DCE8E0] text-[#084734] px-3.5 py-2 text-sm font-semibold capitalize">
                          {presenceLabel(s)}
                        </span>
                      ))
                    ) : (
                      <span className="text-sm text-[#3F5148]">Sur rendez-vous, à convenir ensemble</span>
                    )}
                  </div>
                  <Link to={`/beta/praticiens/${p.id}#demande`} className="mt-auto rounded-full bg-[#084734] text-white py-3.5 text-center font-semibold">
                    Prendre rendez-vous
                  </Link>
                </article>
              ))}
            </div>
            <p className="text-[15px] text-[#3F5148]">
              Pas sûr·e&nbsp;?{" "}
              <Link to="/beta/contact" className="font-semibold text-[#084734] underline">
                Écrivez-nous
              </Link>
              , on vous oriente.
            </p>
          </section>
        )}
      </div>
    </BetaLayout>
  );
};

export default BetaOrientation;
