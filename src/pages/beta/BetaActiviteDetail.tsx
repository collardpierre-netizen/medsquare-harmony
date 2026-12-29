import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CalendarPlus, Check, Clock, Download, ExternalLink, MapPin, Share2, Users } from "lucide-react";
import { toast } from "sonner";
import BetaLayout from "@/components/beta/BetaLayout";
import PractitionerAvatar from "@/components/beta/PractitionerAvatar";
import SessionRegistrationDialog from "@/components/activities/SessionRegistrationDialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { TZ, fmtTime } from "@/lib/beta";
import { CENTRE_ADDRESS, IcsEvent, downloadIcs, googleCalUrl } from "@/lib/ics";

// Fiche d'une activité : dates claires, inscription en un clic, ajout à l'agenda, partage.

const CATS: Record<string, string> = { yoga: "Yoga", pilates: "Pilates", meditation: "Méditation", fitness: "Renforcement", danse: "Danse", sophrologie: "Sophrologie", nutrition: "Nutrition" };
const FALLBACK: Record<string, string> = {
  yoga: "/illustrations/yoga.webp",
  pilates: "/illustrations/pilates.webp",
  meditation: "/illustrations/meditation.webp",
  fitness: "/illustrations/fitness.webp",
  danse: "/illustrations/danse.webp",
  sophrologie: "/illustrations/sophrologie.webp",
  nutrition: "/illustrations/nutrition.webp",
};
const SITE = "https://www.medsquare.be";
const dayFmt = new Intl.DateTimeFormat("fr-BE", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" });
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

interface Price {
  id: string;
  label: string;
  price: number;
  billing_frequency: string;
  sort_order: number;
}

const BetaActiviteDetail = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const [a, setA] = useState<any>(null);
  const [sessions, setSessions] = useState<any[]>([]);
  const [prices, setPrices] = useState<Price[]>([]);
  const [mine, setMine] = useState<string[]>([]);
  const [state, setState] = useState<"loading" | "ok" | "missing">("loading");
  const [sel, setSel] = useState<any>(null);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    if (!id) return;
    (async () => {
      const { data: act } = await supabase
        .from("activities")
        .select(
          "id, title, description, category, duration_minutes, max_participants, photo_url, photos, is_free, price, location, booking_enabled, external_registration_url, profiles!inner(id, first_name, last_name, specialty, avatar_url, is_active)",
        )
        .eq("id", id)
        .eq("is_active", true)
        .eq("profiles.is_active", true)
        .maybeSingle();
      if (!act) return setState("missing");
      setA(act);
      document.title = `${(act as any).title} — MedSquare`;
      const [{ data: sess }, { data: pr }] = await Promise.all([
        supabase
          .from("activity_sessions")
          .select("id, start_time, end_time, max_participants, status, rooms(name)")
          .eq("activity_id", id)
          .gte("start_time", new Date().toISOString())
          .in("status", ["scheduled", "full"])
          .order("start_time")
          .limit(40),
        supabase.from("activity_prices").select("*").eq("activity_id", id).eq("is_active", true).order("sort_order"),
      ]);
      const list = (sess as any[]) || [];
      await Promise.all(
        list.slice(0, 20).map(async (s) => {
          const { data: n } = await supabase.rpc("count_session_registrations", { session_uuid: s.id });
          s.taken = typeof n === "number" ? n : 0;
        }),
      );
      setSessions(list);
      setPrices((pr as Price[]) || []);
      setState("ok");
    })();
  }, [id]);

  useEffect(() => {
    if (!user || !sessions.length) return;
    supabase
      .from("activity_registrations")
      .select("session_id")
      .eq("user_id", user.id)
      .in("session_id", sessions.map((s) => s.id))
      .then(({ data }) => setMine(((data as any[]) || []).map((r) => r.session_id)));
  }, [user, sessions]);

  const [base, level] = useMemo(() => {
    const [b, ...r] = (a?.title || "").split(" / ");
    return [b, r.join(" / ") || null];
  }, [a]);

  if (state === "loading")
    return (
      <BetaLayout>
        <div className="min-h-[60vh] grid place-items-center">
          <div className="h-8 w-8 rounded-full border-2 border-[#084734] border-t-transparent animate-spin" />
        </div>
      </BetaLayout>
    );
  if (state === "missing")
    return (
      <BetaLayout>
        <div className="mx-auto max-w-[700px] px-5 py-24 text-center flex flex-col items-center gap-5">
          <h1 className="font-display text-4xl font-semibold text-[#084734]">Cette activité n’est plus proposée.</h1>
          <Link to="/beta/activites" className="rounded-full bg-[#084734] text-white px-6 py-3 font-semibold">
            Voir les cours & ateliers
          </Link>
        </div>
      </BetaLayout>
    );

  const p = a.profiles;
  const img = a.photo_url || a.photos?.[0] || FALLBACK[a.category] || "/illustrations/atelier.webp";
  const individual = (a.max_participants || 0) <= 1;
  const url = `${SITE}/activites/${a.id}`;
  const minPrice = prices.length ? Math.min(...prices.map((x) => Number(x.price))) : a.price;
  const event = (s: any): IcsEvent => ({
    uid: s.id,
    start: s.start_time,
    end: s.end_time,
    title: `${a.title} · MedSquare`,
    description: `Avec ${p.first_name} ${p.last_name}. ${s.rooms?.name ? `${s.rooms.name}. ` : ""}Infos et inscription : ${url}`,
    location: CENTRE_ADDRESS,
    url,
  });
  const share = async () => {
    const data = { title: a.title, text: `${a.title} avec ${p.first_name} ${p.last_name}, à MedSquare (Meslin-l’Évêque)`, url };
    try {
      if (navigator.share) await navigator.share(data);
      else {
        await navigator.clipboard.writeText(url);
        toast.success("Lien copié");
      }
    } catch {
      /* partage annulé */
    }
  };
  const register = (s: any) => {
    if (a.external_registration_url) return window.open(a.external_registration_url, "_blank", "noopener");
    setSel({
      ...s,
      activities: { id: a.id, title: a.title, category: a.category, description: a.description, is_free: a.is_free, price: a.price, profiles: p, prices },
    });
  };
  const unregister = async (sid: string) => {
    if (!user) return;
    await supabase.from("activity_registrations").delete().eq("session_id", sid).eq("user_id", user.id);
    setMine((m) => m.filter((x) => x !== sid));
    setSessions((list) => list.map((s) => (s.id === sid ? { ...s, taken: Math.max(0, (s.taken || 1) - 1) } : s)));
    toast.success("Inscription annulée");
  };
  const nextOpen = sessions.find((s) => !mine.includes(s.id) && (!s.max_participants || (s.taken || 0) < s.max_participants));
  const shown = showAll ? sessions : sessions.slice(0, 6);

  return (
    <BetaLayout>
      <section className="bg-[#052E21] text-white">
        <div className="mx-auto max-w-[1320px] px-5 md:px-8 pt-6 pb-12 grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 flex flex-col gap-5 order-2 lg:order-1">
            <Link to="/beta/activites" className="inline-flex items-center gap-1.5 text-sm text-[#C9DDD2] hover:text-white w-fit">
              <ArrowLeft className="h-4 w-4" /> Cours & ateliers
            </Link>
            <div className="flex flex-wrap gap-2">
              {CATS[a.category] && <span className="rounded-full bg-[#0D3D2E] px-3 py-1 text-sm">{CATS[a.category]}</span>}
              {level && <span className="rounded-full bg-[#7FD6A8] text-[#052E21] px-3 py-1 text-sm font-semibold">{level}</span>}
            </div>
            <h1 className="font-display text-[42px] md:text-[64px] font-semibold leading-[0.95] tracking-[-0.045em]">{base}</h1>
            <Link to={`/beta/praticiens/${p.id}`} className="inline-flex items-center gap-3 w-fit group">
              <PractitionerAvatar p={p} size={48} />
              <span>
                <span className="block font-semibold group-hover:underline">
                  {p.first_name} {p.last_name}
                </span>
                {p.specialty && <span className="block text-sm text-[#C9DDD2]">{p.specialty}</span>}
              </span>
            </Link>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-[15px] text-[#C9DDD2]">
              {a.duration_minutes && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4" /> {a.duration_minutes} min
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4" /> {individual ? "Séance individuelle" : `${a.max_participants} personnes max`}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4" /> {a.location || "MedSquare, Meslin-l’Évêque"}
              </span>
            </div>
            <div className="flex flex-wrap gap-2.5 pt-1">
              {individual ? (
                <Link to={`/beta/praticiens/${p.id}#demande`} className="rounded-full bg-[#7FD6A8] text-[#052E21] px-6 py-3.5 font-semibold">
                  Demander un rendez-vous
                </Link>
              ) : nextOpen ? (
                <button type="button" onClick={() => register(nextOpen)} className="rounded-full bg-[#7FD6A8] text-[#052E21] px-6 py-3.5 font-semibold">
                  S’inscrire · {cap(dayFmt.format(new Date(nextOpen.start_time)))} {fmtTime(nextOpen.start_time)}
                </button>
              ) : null}
              <button type="button" onClick={share} className="rounded-full border border-[#2C6B55] px-5 py-3.5 font-semibold inline-flex items-center gap-2 hover:bg-[#0D3D2E]">
                <Share2 className="h-4 w-4" /> Partager
              </button>
            </div>
          </div>
          <div className="lg:col-span-5 order-1 lg:order-2">
            <div className="relative aspect-[4/3] rounded-[28px] overflow-hidden bg-[#0D3D2E]">
              <img src={img} alt="" className="absolute inset-0 h-full w-full object-cover" />
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1320px] px-5 md:px-8 py-12 grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 flex flex-col gap-10 min-w-0">
          {!individual && (
            <section className="flex flex-col gap-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <h2 className="font-display text-3xl md:text-4xl font-semibold tracking-[-0.03em] text-[#084734]">Prochaines dates</h2>
                {sessions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => downloadIcs(sessions.map(event), `medsquare-${base.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, a.title)}
                    className="rounded-full border border-[#C9D3CC] bg-white px-4 py-2.5 text-sm font-semibold inline-flex items-center gap-2 hover:border-[#084734]"
                  >
                    <Download className="h-4 w-4" /> Toutes les dates dans mon agenda
                  </button>
                )}
              </div>
              {sessions.length === 0 ? (
                <p className="rounded-[20px] bg-white border border-[#E3E5DE] p-6 text-[#3F5148]">
                  Pas de date prévue pour l’instant. Écrivez à {p.first_name} depuis sa <Link to={`/beta/praticiens/${p.id}#demande`} className="underline">fiche</Link> pour être
                  prévenu.
                </p>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {shown.map((s) => {
                    const max = s.max_participants || a.max_participants || 0;
                    const left = max ? Math.max(0, max - (s.taken || 0)) : null;
                    const isMine = mine.includes(s.id);
                    return (
                      <div key={s.id} className={cn("rounded-[20px] bg-white border p-4 md:p-5 grid grid-cols-[1fr_auto] md:grid-cols-[1fr_auto_auto] gap-3 items-center", isMine ? "border-[#084734]" : "border-[#E3E5DE]")}>
                        <div className="min-w-0">
                          <p className="font-display text-lg font-semibold">{cap(dayFmt.format(new Date(s.start_time)))}</p>
                          <p className="text-sm text-[#3F5148] tabular-nums">
                            {fmtTime(s.start_time)} – {fmtTime(s.end_time)}
                            {s.rooms?.name ? ` · ${s.rooms.name}` : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 md:order-none order-3 col-span-2 md:col-span-1">
                          {left !== null && !isMine && (
                            <span
                              className={cn(
                                "rounded-full px-3 py-1 text-xs font-semibold mr-1",
                                left === 0 ? "bg-[#F3E1DE] text-[#8A2B1E]" : left <= 2 ? "bg-[#FBE7D3] text-[#7A3E0A]" : "bg-[#DCE8E0] text-[#084734]",
                              )}
                            >
                              {left === 0 ? "Complet" : left <= 2 ? `Plus que ${left}` : `${left} places`}
                            </span>
                          )}
                          <button type="button" aria-label="Télécharger pour mon agenda (.ics)" title="Ajouter à mon agenda (.ics)" onClick={() => downloadIcs([event(s)], "medsquare-seance")} className="h-9 w-9 rounded-full grid place-items-center hover:bg-[#F6F5F0]">
                            <CalendarPlus className="h-4 w-4" />
                          </button>
                          <a href={googleCalUrl(event(s))} target="_blank" rel="noreferrer" title="Ajouter à Google Agenda" className="text-xs underline underline-offset-2 text-[#3F5148] px-1">
                            Google
                          </a>
                        </div>
                        {isMine ? (
                          <div className="flex items-center gap-2 justify-end">
                            <span className="inline-flex items-center gap-1 text-sm font-semibold text-[#084734]">
                              <Check className="h-4 w-4" /> Inscrit
                            </span>
                            <button type="button" onClick={() => unregister(s.id)} className="text-xs underline text-[#3F5148]">
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={left === 0}
                            onClick={() => register(s)}
                            className="rounded-full bg-[#084734] text-white px-5 py-2.5 text-sm font-semibold disabled:bg-[#C9D3CC] disabled:text-[#3F5148] justify-self-end inline-flex items-center gap-1.5"
                          >
                            {left === 0 ? "Complet" : "S’inscrire"}
                            {a.external_registration_url && <ExternalLink className="h-3.5 w-3.5" />}
                          </button>
                        )}
                      </div>
                    );
                  })}
                  {sessions.length > 6 && (
                    <button type="button" onClick={() => setShowAll((v) => !v)} className="self-start text-sm font-semibold text-[#084734] underline underline-offset-4 mt-1">
                      {showAll ? "Voir moins de dates" : `Voir les ${sessions.length} dates`}
                    </button>
                  )}
                </div>
              )}
            </section>
          )}

          {a.description && (
            <section className="flex flex-col gap-3">
              <h2 className="font-display text-3xl font-semibold tracking-[-0.03em] text-[#084734]">Comment ça se passe</h2>
              <div className="text-[16.5px] leading-relaxed text-[#1F3329] whitespace-pre-line">{a.description}</div>
            </section>
          )}
        </div>

        <aside className="lg:col-span-4 flex flex-col gap-4 lg:sticky lg:top-28">
          <div className="rounded-[24px] bg-white border border-[#E3E5DE] p-6 flex flex-col gap-3">
            <h3 className="font-display text-xl font-semibold">Tarifs</h3>
            {a.is_free ? (
              <p className="font-display text-3xl font-semibold text-[#084734]">Gratuit</p>
            ) : prices.length ? (
              <ul className="flex flex-col divide-y divide-[#E3E5DE]">
                {prices.map((x) => (
                  <li key={x.id} className="flex justify-between gap-3 py-2.5 text-[15px]">
                    <span>{x.label}</span>
                    <b className="font-semibold tabular-nums">{Number(x.price)} €</b>
                  </li>
                ))}
              </ul>
            ) : minPrice ? (
              <p className="font-display text-3xl font-semibold text-[#084734]">{Number(minPrice)} €</p>
            ) : (
              <p className="text-[#3F5148]">Tarif communiqué par {p.first_name}.</p>
            )}
            <p className="text-xs text-[#3F5148]">Le paiement se règle directement avec l’enseignant.</p>
          </div>
          <div className="rounded-[24px] bg-[#DCE8E0] p-6 flex flex-col gap-2 text-[15px]">
            <h3 className="font-display text-xl font-semibold text-[#084734]">Accès</h3>
            <p>Rue de la Procession 25, 7822 Meslin-l’Évêque. Parking gratuit sur place.</p>
            <a
              href="https://www.google.com/maps/dir/?api=1&destination=25+rue+de+la+Procession+7822+Meslin-l%27%C3%89v%C3%AAque"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-[#084734] underline underline-offset-4"
            >
              Itinéraire
            </a>
          </div>
        </aside>
      </div>

      {/* Barre d'action fixe sur mobile */}
      {!individual && nextOpen && (
        <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-white/95 backdrop-blur border-t border-[#E3E5DE] px-4 py-3 flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-[#3F5148]">Prochaine séance</p>
            <p className="font-semibold text-sm truncate">
              {cap(dayFmt.format(new Date(nextOpen.start_time)))} · {fmtTime(nextOpen.start_time)}
            </p>
          </div>
          <button type="button" onClick={() => register(nextOpen)} className="rounded-full bg-[#084734] text-white px-5 py-3 text-sm font-semibold">
            S’inscrire
          </button>
        </div>
      )}

      <SessionRegistrationDialog
        open={!!sel}
        onOpenChange={(o) => !o && setSel(null)}
        session={sel}
        onRegistrationChange={() => {
          if (!sel) return;
          setMine((m) => [...m, sel.id]);
          setSessions((list) => list.map((s) => (s.id === sel.id ? { ...s, taken: (s.taken || 0) + 1 } : s)));
        }}
      />
    </BetaLayout>
  );
};

export default BetaActiviteDetail;
