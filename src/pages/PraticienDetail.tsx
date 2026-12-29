import { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, CalendarDays, Check, Clock, CreditCard, FileDown, MapPin, Share2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/layout/Layout";
import BetaLayout from "@/components/beta/BetaLayout";
const BetaShell = ({ children }: { children: React.ReactNode }) => (
  <BetaLayout dark={false}>
    <div className="[&_.container]:max-w-[1320px] [&_.container]:px-5 md:[&_.container]:px-8">{children}</div>
  </BetaLayout>
);
import { Button } from "@/components/ui/button";
import PractitionerActivities from "@/components/practitioners/PractitionerActivities";
import PractitionerRequestCard from "@/components/practitioners/detail/PractitionerRequestCard";
import PractitionerTabTarifs from "@/components/practitioners/detail/PractitionerTabTarifs";
import PractitionerTabAvis from "@/components/practitioners/detail/PractitionerTabAvis";
import PractitionerTabQR from "@/components/practitioners/detail/PractitionerTabQR";
import PractitionerTabParcours from "@/components/practitioners/detail/PractitionerTabParcours";
import PatientBookingDialog from "@/components/booking/PatientBookingDialog";

import { generatePractitionerPdf } from "@/components/practitioners/detail/practitionerPdfExport";

interface DaySchedule {
  day: string;
  start: string;
  end: string;
}

interface PractitionerProfile {
  id: string;
  first_name: string;
  last_name: string;
  specialty: string | null;
  bio: string | null;
  avatar_url: string | null;
  phone: string | null;
  contact_email: string | null;
  schedule: DaySchedule[] | null;
  social_links: Record<string, string> | null;
  accepts_new_patients: boolean;
  avg_appointment_delay_days: number | null;
  collaboration_ids: string[];
  video_available: boolean;
  home_visit: boolean;
  pmr_accessible: boolean;
  parking: boolean;
  languages: string[];
  payment_methods: string[];
  conventioned: boolean | null;
  inami_number: string | null;
  tiers_payant: boolean;
  specialties: string[];
  experiences: any[];
  formations: any[];
  associations: string[];
  external_booking_url: string | null;
}

interface ActivityWithSessions {
  id: string;
  title: string;
  category: string;
  description: string | null;
  duration_minutes: number;
  max_participants: number | null;
  photo_url?: string | null;
  photos?: string[] | null;
  is_free: boolean;
  price: number | null;
  booking_enabled: boolean;
  activity_sessions: {
    id: string;
    start_time: string;
    end_time: string;
    rooms: { name: string } | null;
  }[];
}

interface Collaborator {
  id: string;
  first_name: string;
  last_name: string;
  specialty: string | null;
}

const DAYS_ORDER = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

const PraticienDetail = ({ beta = false }: { beta?: boolean }) => {
  const Shell = beta ? BetaShell : Layout;
  const listUrl = beta ? "/beta/praticiens" : "/praticiens";
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [practitioner, setPractitioner] = useState<PractitionerProfile | null>(null);
  const [activities, setActivities] = useState<ActivityWithSessions[]>([]);
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [showBooking, setShowBooking] = useState(false);
  const [others, setOthers] = useState<{ id: string; first_name: string; last_name: string; specialty: string | null; avatar_url: string | null }[]>([]);
  const [totalActive, setTotalActive] = useState(0);
  const [ratesCount, setRatesCount] = useState(0);
  
  const [pdfLoading, setPdfLoading] = useState(false);

  const handlePdfExport = async () => {
    if (!practitioner) return;
    setPdfLoading(true);
    try {
      // Fetch rates for PDF
      const { data: ratesData } = await supabase
        .from("practitioner_rates")
        .select("act_label, duration_minutes, inami_total, patient_normal, patient_bim, consult_mode")
        .eq("practitioner_id", practitioner.id)
        .order("act_label");
      await generatePractitionerPdf({
        ...practitioner,
        rates: ratesData || [],
      });
    } catch (e) {
      console.error("PDF export error:", e);
    }
    setPdfLoading(false);
  };

  useEffect(() => {
    const fetchData = async () => {
      if (!id) return;

      // Public-safe columns only (phone / contact_email are not readable anonymously)
      const { data: profile } = await supabase
        .from("profiles")
        .select(
          "id, first_name, last_name, specialty, bio, avatar_url, schedule, is_active, social_links, accepts_new_patients, avg_appointment_delay_days, collaboration_ids, video_available, home_visit, pmr_accessible, parking, languages, payment_methods, conventioned, inami_number, tiers_payant, specialties, experiences, formations, associations, profile_score, external_booking_url"
        )
        .eq("id", id)
        .eq("is_active", true)
        .maybeSingle();

      if (!profile) {
        setNotFound(true);
        setLoading(false);
        return;
      }

      // Contact details are only readable by authenticated users (RLS/column grants)
      const { data: sessionData } = await supabase.auth.getSession();
      const { data: contact } = sessionData.session
        ? await supabase.from("profiles").select("phone, contact_email").eq("id", id).maybeSingle()
        : { data: null };

      let parsedSchedule: DaySchedule[] | null = null;
      if (profile.schedule) {
        try {
          const raw = typeof profile.schedule === "string" ? JSON.parse(profile.schedule) : profile.schedule;
          if (Array.isArray(raw)) parsedSchedule = raw;
        } catch { /* ignore */ }
      }

      const p: PractitionerProfile = {
        ...profile,
        phone: (contact as any)?.phone ?? null,
        contact_email: (contact as any)?.contact_email ?? null,
        schedule: parsedSchedule,
        social_links: (profile.social_links as Record<string, string> | null) || null,
        accepts_new_patients: (profile as any).accepts_new_patients ?? true,
        avg_appointment_delay_days: (profile as any).avg_appointment_delay_days ?? null,
        collaboration_ids: (profile as any).collaboration_ids || [],
        video_available: (profile as any).video_available ?? false,
        home_visit: (profile as any).home_visit ?? false,
        pmr_accessible: (profile as any).pmr_accessible ?? false,
        parking: (profile as any).parking ?? false,
        languages: (profile as any).languages || ["français"],
        payment_methods: (profile as any).payment_methods || [],
        conventioned: (profile as any).conventioned ?? null,
        inami_number: (profile as any).inami_number ?? null,
        tiers_payant: (profile as any).tiers_payant ?? false,
        specialties: (profile as any).specialties || [],
        experiences: (profile as any).experiences || [],
        formations: (profile as any).formations || [],
        associations: (profile as any).associations || [],
        external_booking_url: (profile as any).external_booking_url || null,
      };

      setPractitioner(p);

      // Fetch activities
      const { data: acts } = await supabase
        .from("activities")
        .select("id, title, category, description, duration_minutes, max_participants, photo_url, photos, is_free, price, booking_enabled, activity_sessions(id, start_time, end_time, rooms(name))")
        .eq("practitioner_id", profile.id)
        .eq("is_active", true)
        .order("title");

      const now = new Date().toISOString();
      const filtered = (acts || []).map((a: any) => ({
        ...a,
        activity_sessions: (a.activity_sessions || [])
          .filter((s: any) => s.start_time >= now)
          .sort((a: any, b: any) => a.start_time.localeCompare(b.start_time))
          .slice(0, 3),
      }));
      setActivities(filtered);

      // Fetch collaborators
      if (p.collaboration_ids.length > 0) {
        const { data: collabs } = await supabase
          .from("profiles")
          .select("id, first_name, last_name, specialty")
          .in("id", p.collaboration_ids)
          .eq("is_active", true);
        setCollaborators(collabs || []);
      }

      // Aussi à MedSquare : 4 autres praticiens avec photo, tirés au hasard
      const { data: all } = await supabase
        .from("profiles")
        .select("id, first_name, last_name, specialty, avatar_url")
        .eq("is_active", true);
      const pool = (all || []).filter((o) => o.id !== profile.id && o.avatar_url && o.last_name?.trim());
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      setOthers(pool.slice(0, 4));
      setTotalActive((all || []).length);

      const { count: rc } = await supabase
        .from("practitioner_rates")
        .select("id", { count: "exact", head: true })
        .eq("practitioner_id", profile.id);
      setRatesCount(rc || 0);

      setLoading(false);
    };

    fetchData();
  }, [id]);

  // Référencement : titre, description et données structurées propres à chaque praticien
  useEffect(() => {
    if (!practitioner) return;
    const name = `${practitioner.first_name} ${practitioner.last_name}`.trim();
    const what = practitioner.specialty || "Praticien";
    const prevTitle = document.title;
    document.title = `${name}, ${what} à Ath (Meslin-l'Évêque) — MedSquare`;
    const desc = `${name}, ${what.toLowerCase()} au centre MedSquare à Meslin-l'Évêque (Ath). ${
      practitioner.accepts_new_patients !== false ? "Accepte de nouveaux patients. " : ""
    }Prenez rendez-vous ou posez votre question en ligne.`;
    let meta = document.querySelector('meta[name="description"]') as HTMLMetaElement | null;
    const prevDesc = meta?.content;
    if (meta) meta.content = desc;
    const ld = document.createElement("script");
    ld.type = "application/ld+json";
    ld.text = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Person",
      name,
      jobTitle: what,
      image: practitioner.avatar_url || undefined,
      url: window.location.href,
      workLocation: {
        "@type": "MedicalClinic",
        name: "MedSquare",
        address: {
          "@type": "PostalAddress",
          streetAddress: "25 rue de la Procession",
          postalCode: "7822",
          addressLocality: "Meslin-l'Évêque",
          addressCountry: "BE",
        },
      },
    });
    document.head.appendChild(ld);
    return () => {
      document.title = prevTitle;
      if (meta && prevDesc) meta.content = prevDesc;
      ld.remove();
    };
  }, [practitioner]);

  const formatSchedule = (schedule: DaySchedule[]) => {
    const grouped = new Map<string, string[]>();
    schedule.forEach((slot) => {
      const existing = grouped.get(slot.day) || [];
      existing.push(`${slot.start} – ${slot.end}`);
      grouped.set(slot.day, existing);
    });
    return DAYS_ORDER
      .filter((day) => grouped.has(day))
      .map((day) => ({ day: day.charAt(0).toUpperCase() + day.slice(1), hours: grouped.get(day)!.join(", ") }));
  };

  if (loading) {
    return (
      <Shell>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
        </div>
      </Shell>
    );
  }

  if (notFound || !practitioner) {
    return (
      <Shell>
        <div className="flex items-center justify-center min-h-[60vh] text-center">
          <div>
            <h1 className="font-display text-3xl font-bold mb-4">Praticien introuvable</h1>
            <Link to={listUrl}><Button>Retour aux praticiens</Button></Link>
          </div>
        </div>
      </Shell>
    );
  }

  const scheduleSlots = practitioner.schedule ? formatSchedule(practitioner.schedule) : [];
  const hasBookable = activities.some((a) => a.booking_enabled);
  const fullName = `${practitioner.first_name} ${practitioner.last_name}`.trim();
  const initials = `${practitioner.first_name?.[0] ?? ""}${practitioner.last_name?.[0] ?? ""}`.toUpperCase();

  const badges = [
    practitioner.conventioned ? "Conventionné INAMI" : null,
    practitioner.tiers_payant ? "Tiers payant" : null,
    practitioner.video_available ? "Consultation en visio" : null,
    practitioner.home_visit ? "Visite à domicile" : null,
    practitioner.pmr_accessible ? "Accessible PMR" : null,
    "Parking sur place",
  ].filter(Boolean) as string[];

  const hasParcours =
    (practitioner.experiences || []).length > 0 ||
    (practitioner.formations || []).length > 0 ||
    (practitioner.associations || []).length > 0;

  const sections = [
    { id: "a-propos", label: "À propos" },
    ...(activities.length > 0 ? [{ id: "cours", label: "Cours & ateliers" }] : []),
    ...(ratesCount > 0 ? [{ id: "tarifs", label: "Tarifs" }] : []),
    { id: "avis", label: "Avis" },
    { id: "questions", label: "Questions" },
    ...(hasParcours ? [{ id: "parcours", label: "Parcours" }] : []),
  ];

  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${fullName} — MedSquare`, url });
        return;
      } catch {
        /* annulé */
      }
    }
    await navigator.clipboard?.writeText(url);
    toast.success("Lien copié");
  };

  const requestCardProps = {
    practitionerId: practitioner.id,
    firstName: practitioner.first_name,
    acceptsNewPatients: practitioner.accepts_new_patients !== false,
    externalBookingUrl: practitioner.external_booking_url,
    hasCourses: hasBookable,
  };

  return (
    <Shell>
      {/* En-tête vitrine */}
      <section className="border-b border-border/70">
        <div className="container mx-auto px-4 pt-6 pb-10 md:pb-14 print:py-2">
          <Link
            to={listUrl}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6 print:hidden"
          >
            <ArrowLeft className="h-4 w-4" />
            Tous les praticiens
          </Link>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="grid md:grid-cols-12 gap-8 md:gap-12 items-center"
          >
            <div className="md:col-span-5 lg:col-span-4">
              <div className="aspect-[4/5] overflow-hidden rounded-t-[999px] rounded-b-3xl bg-secondary">
                {practitioner.avatar_url ? (
                  <img src={practitioner.avatar_url} alt={fullName} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full grid place-items-center font-display text-7xl font-semibold text-primary/40">{initials}</div>
                )}
              </div>
            </div>

            <div className="md:col-span-7 lg:col-span-8">
              <p className="text-sm text-muted-foreground mb-3 flex items-center gap-2">
                <MapPin className="h-4 w-4 text-primary" /> Consulte à MedSquare · Meslin-l'Évêque, Ath
              </p>
              <h1 className="font-display font-semibold text-4xl md:text-6xl leading-[1.02] tracking-tight text-primary mb-3">{fullName}</h1>
              {practitioner.specialty && <p className="text-lg md:text-xl text-muted-foreground mb-5">{practitioner.specialty}</p>}

              {practitioner.specialties.length > 0 && (
                <ul className="flex flex-wrap gap-2 mb-5">
                  {practitioner.specialties.slice(0, 6).map((sp) => (
                    <li key={sp} className="rounded-full bg-secondary text-primary text-sm font-medium px-3 py-1.5">{sp}</li>
                  ))}
                </ul>
              )}

              <dl className="flex flex-wrap gap-x-8 gap-y-3 mb-7 text-sm">
                <div>
                  <dt className="text-muted-foreground">Nouveaux patients</dt>
                  <dd className="font-semibold">{practitioner.accepts_new_patients !== false ? "Oui, acceptés" : "Liste d'attente"}</dd>
                </div>
                {practitioner.avg_appointment_delay_days != null && (
                  <div>
                    <dt className="text-muted-foreground">Délai moyen</dt>
                    <dd className="font-semibold">~{practitioner.avg_appointment_delay_days} jours</dd>
                  </div>
                )}
                <div>
                  <dt className="text-muted-foreground">Langues</dt>
                  <dd className="font-semibold capitalize">{(practitioner.languages || ["français"]).join(", ")}</dd>
                </div>
              </dl>

              <div className="flex flex-wrap gap-3 print:hidden">
                {practitioner.external_booking_url ? (
                  <a href={practitioner.external_booking_url} target="_blank" rel="noopener noreferrer">
                    <Button size="lg" className="rounded-full h-12 px-6"><CalendarDays className="h-4 w-4 mr-2" />Réserver en ligne</Button>
                  </a>
                ) : (
                  <a href="#demande">
                    <Button size="lg" className="rounded-full h-12 px-6"><CalendarDays className="h-4 w-4 mr-2" />Demander un rendez-vous</Button>
                  </a>
                )}
                {hasBookable && (
                  <Button size="lg" variant="outline" className="rounded-full h-12 px-6" onClick={() => setShowBooking(true)}>
                    S'inscrire à un cours
                  </Button>
                )}
                <Button size="lg" variant="ghost" className="rounded-full h-12 px-4" onClick={share} aria-label="Partager cette page">
                  <Share2 className="h-4 w-4 mr-2" />Partager
                </Button>
                <Button size="lg" variant="ghost" className="rounded-full h-12 px-4" onClick={handlePdfExport} disabled={pdfLoading} aria-label="Télécharger la fiche en PDF">
                  <FileDown className="h-4 w-4 mr-2" />{pdfLoading ? "…" : "PDF"}
                </Button>
              </div>

              <ul className="flex flex-wrap gap-x-4 gap-y-1 mt-6 text-sm text-muted-foreground">
                {badges.map((b) => (
                  <li key={b} className="flex items-center gap-1.5"><Check className="h-4 w-4 text-primary" />{b}</li>
                ))}
              </ul>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Sommaire */}
      <nav aria-label="Sections de la fiche" className="sticky top-16 md:top-20 z-30 bg-background/90 backdrop-blur border-b border-border/70 print:hidden">
        <div className="container mx-auto px-4 flex gap-1 overflow-x-auto py-2">
          {sections.map((s) => (
            <a key={s.id} href={`#${s.id}`} className="shrink-0 rounded-full px-4 py-2 text-sm text-muted-foreground hover:text-primary hover:bg-secondary transition-colors">
              {s.label}
            </a>
          ))}
        </div>
      </nav>

      <div className="container mx-auto px-4 py-10 md:py-14 pb-28 lg:pb-14">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-10 lg:gap-14 items-start">
          <div className="space-y-14 min-w-0">
            <section id="a-propos" className="scroll-mt-36">
              <h2 className="font-display text-3xl font-semibold mb-4">À propos</h2>
              {practitioner.bio ? (
                <p className="text-lg leading-relaxed text-foreground/85 whitespace-pre-line max-w-3xl [overflow-wrap:anywhere]">{practitioner.bio}</p>
              ) : (
                <p className="text-muted-foreground">
                  {practitioner.first_name} consulte à MedSquare{practitioner.specialty ? ` en ${practitioner.specialty.toLowerCase()}` : ""}. Écrivez-lui pour en savoir plus sur sa pratique.
                </p>
              )}
              {(practitioner.payment_methods.length > 0 || scheduleSlots.length > 0) && (
                <div className="grid sm:grid-cols-2 gap-4 mt-8">
                  {scheduleSlots.length > 0 && (
                    <div className="rounded-2xl bg-card border border-border p-5">
                      <p className="text-sm font-semibold mb-3 flex items-center gap-2"><Clock className="h-4 w-4 text-primary" />Horaires de consultation</p>
                      <ul className="space-y-1.5 text-sm">
                        {scheduleSlots.map((slot) => (
                          <li key={slot.day} className="flex justify-between gap-4"><span className="text-muted-foreground">{slot.day}</span><span className="font-medium tabular-nums">{slot.hours}</span></li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {practitioner.payment_methods.length > 0 && (
                    <div className="rounded-2xl bg-card border border-border p-5">
                      <p className="text-sm font-semibold mb-3 flex items-center gap-2"><CreditCard className="h-4 w-4 text-primary" />Paiement</p>
                      <p className="text-sm text-muted-foreground">{practitioner.payment_methods.join(", ")}</p>
                    </div>
                  )}
                </div>
              )}
              {/* Carte de demande sur mobile, juste après la présentation */}
              <PractitionerRequestCard {...requestCardProps} className="lg:hidden mt-10" />
            </section>

            {activities.length > 0 && (
              <section id="cours" className="scroll-mt-36">
                <PractitionerActivities activities={activities} />
              </section>
            )}

            {ratesCount > 0 && (
              <section id="tarifs" className="scroll-mt-36">
                <PractitionerTabTarifs practitionerId={practitioner.id} practitionerName={fullName} />
              </section>
            )}

            <section id="avis" className="scroll-mt-36">
              <PractitionerTabAvis practitionerId={practitioner.id} practitionerName={fullName} />
            </section>

            <section id="questions" className="scroll-mt-36">
              <PractitionerTabQR practitionerId={practitioner.id} practitionerName={fullName} />
            </section>

            {hasParcours && (
              <section id="parcours" className="scroll-mt-36">
                <PractitionerTabParcours
                  practitionerName={fullName}
                  experiences={practitioner.experiences}
                  formations={practitioner.formations}
                  associations={practitioner.associations}
                />
              </section>
            )}

            {collaborators.length > 0 && (
              <section>
                <h2 className="font-display text-2xl font-semibold mb-4">Travaille avec</h2>
                <ul className="flex flex-wrap gap-2">
                  {collaborators.map((c) => (
                    <li key={c.id}>
                      <Link to={`/praticiens/${c.id}`} className="inline-flex flex-col rounded-2xl border border-border bg-card px-4 py-3 hover:border-primary/40 transition-colors">
                        <span className="font-medium">{c.first_name} {c.last_name}</span>
                        {c.specialty && <span className="text-xs text-muted-foreground">{c.specialty}</span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <aside className="hidden lg:block sticky top-36 print:hidden space-y-4">
            <PractitionerRequestCard {...requestCardProps} />
            {Object.values(practitioner.social_links || {}).some(Boolean) && (
              <div className="rounded-3xl border border-border bg-card p-5">
                <p className="text-sm font-semibold mb-3">Retrouvez {practitioner.first_name}</p>
                <ul className="flex flex-wrap gap-2">
                  {Object.entries(practitioner.social_links || {})
                    .filter(([, v]) => !!v)
                    .map(([k, v]) => (
                      <li key={k}>
                        <a href={v} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-full border border-border px-3 py-1.5 text-sm capitalize hover:border-primary/40">
                          {k === "website" ? "Site web" : k}
                        </a>
                      </li>
                    ))}
                </ul>
              </div>
            )}
          </aside>
        </div>
      </div>

      {/* Aussi à MedSquare : on fait circuler les patients entre locataires */}
      {others.length > 0 && (
        <section className="bg-card border-t border-border print:hidden">
          <div className="container mx-auto px-4 py-14 md:py-16">
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
              <h2 className="font-display text-3xl md:text-4xl font-semibold tracking-tight">Aussi à MedSquare</h2>
              <Link to={listUrl} className="text-sm font-semibold text-primary hover:underline">Les {totalActive} praticiens du centre</Link>
            </div>
            <ul className="grid grid-cols-2 md:grid-cols-4 gap-5">
              {others.map((o) => (
                <li key={o.id}>
                  <Link to={`/praticiens/${o.id}`} className="group block">
                    <div className="aspect-[3/4] rounded-2xl overflow-hidden bg-secondary mb-3">
                      {o.avatar_url && <img src={o.avatar_url} alt={`${o.first_name} ${o.last_name}`} className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-700" loading="lazy" />}
                    </div>
                    <p className="font-semibold group-hover:underline underline-offset-4">{o.first_name} {o.last_name}</p>
                    {o.specialty && <p className="text-sm text-muted-foreground line-clamp-2">{o.specialty}</p>}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Barre d'action mobile */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-background/95 backdrop-blur-sm border-t border-border p-3 z-40 print:hidden">
        <div className="flex items-center gap-3 max-w-lg mx-auto">
          {practitioner.avatar_url ? (
            <img src={practitioner.avatar_url} alt="" className="h-10 w-10 rounded-full object-cover" />
          ) : null}
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-sm truncate">{fullName}</p>
            {practitioner.specialty && <p className="text-xs text-muted-foreground truncate">{practitioner.specialty}</p>}
          </div>
          {practitioner.external_booking_url ? (
            <a href={practitioner.external_booking_url} target="_blank" rel="noopener noreferrer">
              <Button className="rounded-full">Réserver</Button>
            </a>
          ) : (
            <a href="#demande">
              <Button className="rounded-full">Écrire</Button>
            </a>
          )}
        </div>
      </div>

      <PatientBookingDialog
        open={showBooking}
        onOpenChange={setShowBooking}
        practitionerId={practitioner.id}
        practitionerName={fullName}
        activities={activities.filter((a) => a.booking_enabled).map((a) => ({
          id: a.id, title: a.title, duration_minutes: a.duration_minutes,
          price: a.price, is_free: a.is_free, max_participants: a.max_participants, category: a.category,
        }))}
      />
    </Shell>
  );
};

export default PraticienDetail;
