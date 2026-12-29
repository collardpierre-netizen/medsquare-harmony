import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarPlus, MapPin } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { UpcomingSession, fetchUpcomingSessions, fmtDay, fmtTime, placesLabel } from "@/lib/beta";
import { CENTRE_ADDRESS, downloadIcs } from "@/lib/ics";

// Accueil de l'espace patient : la prochaine séance en grand, ce qui arrive au centre, et où chercher de l'aide.

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const PatientHome = () => {
  const { profile, user } = useAuth();
  const [discover, setDiscover] = useState<UpcomingSession[]>([]);

  const { data: regs = [] } = useQuery({
    queryKey: ["my-registrations-home", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("activity_registrations")
        .select("id, status, activity_sessions ( id, start_time, end_time, rooms ( name ), activities ( id, title ) )")
        .eq("user_id", user!.id)
        .eq("status", "registered");
      return ((data as any[]) || [])
        .filter((r) => r.activity_sessions && new Date(r.activity_sessions.end_time) > new Date())
        .sort((a, b) => +new Date(a.activity_sessions.start_time) - +new Date(b.activity_sessions.start_time));
    },
  });

  useEffect(() => {
    fetchUpcomingSessions(14).then((list) => {
      const seen = new Set<string>();
      setDiscover(list.filter((s) => s.activity && !seen.has(s.activity.id) && seen.add(s.activity.id)).slice(0, 3));
    });
  }, []);

  const next = regs[0]?.activity_sessions;
  const others = regs.slice(1, 4);

  return (
    <div className="flex flex-col gap-10">
      <div>
        <h1 className="ms-page-title">Bonjour {profile?.first_name || ""}.</h1>
        <p className="text-[#3F5148] mt-2 text-[17px]">{next ? "Voici ce qui vous attend au centre." : "Bienvenue dans votre espace MedSquare."}</p>
      </div>

      <div className="grid lg:grid-cols-12 gap-4">
        <section className="lg:col-span-7 rounded-[28px] bg-[#052E21] text-white p-7 md:p-8 flex flex-col gap-4 min-h-[260px]">
          <p className="text-xs font-semibold tracking-[0.08em] uppercase text-[#7FD6A8]">Votre prochaine séance</p>
          {next ? (
            <>
              <h2 className="font-display text-3xl md:text-4xl font-semibold tracking-[-0.03em] leading-tight">{next.activities?.title?.split(" / ")[0]}</h2>
              <p className="font-display text-2xl text-[#7FD6A8] font-semibold">
                {cap(fmtDay(next.start_time))} · {fmtTime(next.start_time)} – {fmtTime(next.end_time)}
              </p>
              {next.rooms?.name && (
                <p className="text-[#C9DDD2] inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4" /> {next.rooms.name}, MedSquare
                </p>
              )}
              <div className="mt-auto flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    downloadIcs(
                      [{ uid: next.id, start: next.start_time, end: next.end_time, title: `${next.activities?.title} · MedSquare`, location: CENTRE_ADDRESS }],
                      "medsquare-seance",
                    )
                  }
                  className="rounded-full bg-[#7FD6A8] text-[#052E21] px-5 py-3 font-semibold inline-flex items-center gap-2"
                >
                  <CalendarPlus className="h-4 w-4" /> Ajouter à mon agenda
                </button>
                <Link to="/dashboard/registrations" className="rounded-full border border-[#2C6B55] px-5 py-3 font-semibold hover:bg-[#0D3D2E]">
                  Gérer mes inscriptions
                </Link>
              </div>
            </>
          ) : (
            <>
              <h2 className="font-display text-3xl font-semibold tracking-[-0.03em] leading-tight">Pas de séance prévue pour l’instant.</h2>
              <p className="text-[#C9DDD2]">Yoga, pilates, danse, ateliers : inscrivez-vous en ligne, vous recevez une confirmation et un rappel.</p>
              <Link to="/beta/activites" className="mt-auto self-start rounded-full bg-[#7FD6A8] text-[#052E21] px-5 py-3 font-semibold inline-flex items-center gap-2">
                Voir les cours & ateliers <ArrowRight className="h-4 w-4" />
              </Link>
            </>
          )}
        </section>

        <section className="lg:col-span-5 flex flex-col gap-4">
          <Link to="/beta/orientation" className="rounded-[28px] bg-[#7FD6A8] text-[#052E21] p-6 flex flex-col gap-2 group">
            <p className="font-display text-2xl font-semibold tracking-[-0.02em]">Besoin d’un praticien ?</p>
            <p className="text-[#0B3326]">Trois questions, et on vous montre qui peut vous aider, avec ses prochaines dates au centre.</p>
            <span className="mt-1 font-semibold inline-flex items-center gap-1.5">
              Me laisser orienter <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
            </span>
          </Link>
          <div className="rounded-[28px] bg-white border border-[#E3E5DE] p-6 flex flex-col gap-3">
            <p className="font-display text-xl font-semibold">Vos autres séances</p>
            {others.length ? (
              others.map((r: any) => (
                <div key={r.id} className="flex justify-between gap-3 text-[15px] border-b border-[#EDEFEA] pb-2 last:border-0">
                  <span className="truncate">{r.activity_sessions.activities?.title?.split(" / ")[0]}</span>
                  <span className="text-[#3F5148] shrink-0 capitalize">
                    {fmtDay(r.activity_sessions.start_time)} {fmtTime(r.activity_sessions.start_time)}
                  </span>
                </div>
              ))
            ) : (
              <p className="text-[#3F5148] text-[15px]">Rien d’autre de prévu.</p>
            )}
          </div>
        </section>
      </div>

      {discover.length > 0 && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap justify-between items-end gap-3">
            <h2 className="font-display text-2xl md:text-3xl font-semibold tracking-[-0.03em] text-[#084734]">Bientôt au centre</h2>
            <Link to="/beta/activites" className="font-semibold text-[#084734]">
              Tout l’agenda →
            </Link>
          </div>
          <div className="grid md:grid-cols-3 gap-4">
            {discover.map((s) => {
              const pl = placesLabel(s);
              const [base, ...lvl] = s.activity!.title.split(" / ");
              return (
                <Link key={s.id} to={`/beta/activites/${s.activity!.id}`} className="rounded-[22px] bg-white border border-[#E3E5DE] hover:border-[#084734] p-5 flex flex-col gap-1.5 transition-colors">
                  <p className="text-sm text-[#3F5148] capitalize">
                    {fmtDay(s.start_time)} · {fmtTime(s.start_time)}
                  </p>
                  <p className="font-display text-lg font-semibold leading-tight">{base}</p>
                  {lvl.length > 0 && <p className="text-sm text-[#3F5148]">{lvl.join(" / ")}</p>}
                  {pl && <span className="mt-1 self-start rounded-full bg-[#DCE8E0] text-[#084734] px-3 py-1 text-xs font-semibold">{pl.text}</span>}
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};

export default PatientHome;
