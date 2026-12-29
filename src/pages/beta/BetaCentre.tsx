import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Accessibility, ArrowRight, Clock, MapPin, SquareParking } from "lucide-react";
import BetaLayout from "@/components/beta/BetaLayout";
import ConsentEmbed from "@/components/legal/ConsentEmbed";
import { supabase } from "@/integrations/supabase/client";
import { NEEDS, PublicPractitioner, fetchPractitioners, matchNeed } from "@/lib/beta";

// Le centre : le lieu en vraies photos, ce qu'on y trouve, comment venir.

interface Room {
  id: string;
  name: string;
  photos: string[] | null;
  surface_area: number | null;
  capacity: number | null;
  floor: string | null;
}

const VALUES = [
  ["Des métiers qui se complètent", "Psychologues, thérapeutes, enseignants de yoga ou de pilates : chacun garde sa pratique, tous partagent le lieu."],
  ["Des espaces faits pour soigner", "Cabinets fermés au rez-de-chaussée et à l’étage, tables de soin, une salle de 60 m² pour les cours collectifs."],
  ["Facile d’accès", "Un grand parking sur place, des cabinets de plain-pied, ouvert en soirée et le week-end."],
];

const BetaCentre = () => {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [pros, setPros] = useState<PublicPractitioner[]>([]);
  const [video, setVideo] = useState<string | null>(null);
  const [gallery, setGallery] = useState<{ url: string; alt: string }[]>([]);

  useEffect(() => {
    document.title = "Le centre — MedSquare, Meslin-l’Évêque";
    supabase
      .from("rooms")
      .select("id, name, photos, surface_area, capacity, floor")
      .order("capacity", { ascending: false })
      .then(({ data }) => setRooms((data as Room[]) || []));
    fetchPractitioners().then(setPros);
    supabase
      .from("settings")
      .select("key, value")
      .in("key", ["centre_video", "centre_gallery"])
      .then(({ data }) => {
        (data || []).forEach((row: any) => {
          if (row.key === "centre_video" && typeof row.value?.url === "string") setVideo(row.value.url);
          // On n'affiche la galerie réglée dans l'admin que si ce ne sont pas les photos d'illustration par défaut
          if (row.key === "centre_gallery" && Array.isArray(row.value?.images))
            setGallery(row.value.images.filter((i: any) => i?.url && !String(i.url).includes("unsplash.com")));
        });
      });
  }, []);

  const photos = useMemo(() => {
    const fromRooms = rooms.flatMap((r) => (r.photos || []).slice(0, 2).map((url) => ({ url, alt: r.name })));
    return [...gallery, ...fromRooms].slice(0, 7);
  }, [rooms, gallery]);

  const disciplines = NEEDS.map((n) => ({ n, count: matchNeed(pros, n).length })).filter((x) => x.count > 0);

  return (
    <BetaLayout>
      <section className="bg-[#052E21] text-white">
        <div className="mx-auto max-w-[1320px] px-5 md:px-8 pt-10 pb-14 grid lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-6 flex flex-col gap-5">
            <p className="text-sm font-semibold tracking-[0.08em] uppercase text-[#7FD6A8]">Le centre</p>
            <h1 className="font-display text-[44px] md:text-[72px] font-semibold leading-[0.95] tracking-[-0.045em]">Un lieu de soins à taille humaine, à deux pas d’Ath.</h1>
            <p className="text-[17px] text-[#C9DDD2] max-w-[560px]">
              {pros.length ? `${pros.length} praticiens et enseignants` : "Des praticiens et des enseignants"} réunis sous un même toit, à Meslin-l’Évêque. On vient pour un
              soin, on revient pour un cours.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <Link to="/beta/praticiens" className="rounded-full bg-[#7FD6A8] text-[#052E21] px-5 py-3.5 font-semibold inline-flex items-center gap-2">
                Voir les praticiens <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#venir" className="rounded-full border border-[#2C6B55] px-5 py-3.5 font-semibold hover:bg-[#0D3D2E]">
                Comment venir
              </a>
            </div>
          </div>
          <div className="lg:col-span-6 grid grid-cols-3 grid-rows-2 gap-3 h-[300px] md:h-[420px]">
            {photos.slice(0, 3).map((p, i) => (
              <div key={p.url} className={`relative rounded-[24px] overflow-hidden bg-[#0D3D2E] ${i === 0 ? "col-span-2 row-span-2" : ""}`}>
                <img src={p.url} alt={p.alt} className="absolute inset-0 h-full w-full object-cover" loading={i ? "lazy" : undefined} />
              </div>
            ))}
            {photos.length === 0 && <div className="col-span-3 row-span-2 rounded-[24px] bg-[#0D3D2E] animate-pulse" />}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-5 md:px-8 py-14 grid md:grid-cols-3 gap-4">
        {VALUES.map(([t, d], i) => (
          <div key={t} className="rounded-[24px] bg-white border border-[#E3E5DE] p-6 flex flex-col gap-3">
            <span className="font-display text-4xl font-semibold text-[#7FD6A8]">0{i + 1}</span>
            <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#084734]">{t}</h2>
            <p className="text-[#3F5148] leading-relaxed">{d}</p>
          </div>
        ))}
      </section>

      {disciplines.length > 0 && (
        <section className="mx-auto max-w-[1320px] px-5 md:px-8 py-6 flex flex-col gap-5">
          <h2 className="font-display text-3xl md:text-5xl font-semibold tracking-[-0.035em] text-[#084734]">Ce qu’on trouve au centre</h2>
          <div className="flex flex-wrap gap-2.5">
            {disciplines.map(({ n, count }) => (
              <Link
                key={n.id}
                to={`/beta/praticiens?besoin=${n.id}`}
                className="rounded-full bg-white border border-[#C9D3CC] hover:border-[#084734] px-5 py-3 text-[15px] inline-flex items-center gap-2"
              >
                {n.label}
                <span className="rounded-full bg-[#DCE8E0] text-[#084734] text-xs font-semibold px-2 py-0.5">{count}</span>
              </Link>
            ))}
            <Link to="/beta/activites" className="rounded-full bg-[#084734] text-white px-5 py-3 text-[15px] font-semibold inline-flex items-center gap-2">
              Cours & ateliers <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      )}

      <section className="mx-auto max-w-[1320px] px-5 md:px-8 py-14 flex flex-col gap-6">
        <div className="flex flex-wrap justify-between items-end gap-4">
          <h2 className="font-display text-3xl md:text-5xl font-semibold tracking-[-0.035em] text-[#084734]">Les espaces</h2>
          <Link to="/beta/louer" className="font-semibold text-[#084734]">
            Louer un espace →
          </Link>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {rooms.map((r) => (
            <Link key={r.id} to={(r.capacity || 0) >= 20 ? "/beta/salle" : `/beta/espaces/${r.id}`} className="group rounded-[24px] bg-white border border-[#E3E5DE] overflow-hidden hover:border-[#084734] transition-colors">
              <div className="relative aspect-[4/3] bg-[#DCE8E0]">
                {r.photos?.[0] && <img src={r.photos[0]} alt={r.name} loading="lazy" className="absolute inset-0 h-full w-full object-cover group-hover:scale-[1.02] transition-transform duration-500" />}
              </div>
              <div className="p-5">
                <p className="font-display text-xl font-semibold">{r.name}</p>
                <p className="text-sm text-[#3F5148] mt-1">{[r.surface_area ? `${r.surface_area} m²` : null, r.floor, (r.capacity || 0) > 4 ? `jusqu’à ${r.capacity} personnes` : null].filter(Boolean).join(" · ")}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {video && (
        <section className="mx-auto max-w-[1100px] px-5 md:px-8 py-6">
          <div className="relative w-full rounded-[28px] overflow-hidden bg-[#DCE8E0]" style={{ paddingBottom: "56.25%" }}>
            <ConsentEmbed
              kind="video"
              placeholderClassName="absolute inset-0"
              src={video}
              className="absolute inset-0 w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              loading="lazy"
              title="Vidéo de présentation du centre"
            />
          </div>
        </section>
      )}

      <section id="venir" className="mx-auto max-w-[1320px] px-5 md:px-8 py-14 grid lg:grid-cols-12 gap-4 scroll-mt-28">
        <div className="lg:col-span-5 rounded-[28px] bg-[#052E21] text-white p-8 flex flex-col gap-5">
          <h2 className="font-display text-3xl md:text-4xl font-semibold tracking-[-0.03em]">Comment venir</h2>
          {[
            [MapPin, "Rue de la Procession 25, 7822 Meslin-l’Évêque (Ath)"],
            [SquareParking, "Grand parking gratuit sur place"],
            [Accessibility, "Cabinets de plain-pied au rez-de-chaussée"],
            [Clock, "Lun – ven 08h00 – 22h00 · sam – dim 09h00 – 21h00"],
          ].map(([Icon, t]: any) => (
            <p key={t} className="flex gap-3 items-start text-[#C9DDD2]">
              <Icon className="h-5 w-5 text-[#7FD6A8] shrink-0 mt-0.5" aria-hidden />
              {t}
            </p>
          ))}
          <div className="flex flex-wrap gap-2.5 mt-auto pt-2">
            <a
              href="https://www.google.com/maps/dir/?api=1&destination=25+rue+de+la+Procession+7822+Meslin-l%27%C3%89v%C3%AAque"
              target="_blank"
              rel="noreferrer"
              className="rounded-full bg-[#7FD6A8] text-[#052E21] px-5 py-3 font-semibold"
            >
              Itinéraire
            </a>
            <Link to="/beta/contact" className="rounded-full border border-[#2C6B55] px-5 py-3 font-semibold">
              Nous écrire
            </Link>
          </div>
        </div>
        <div className="lg:col-span-7 rounded-[28px] overflow-hidden min-h-[360px] bg-[#DCE8E0]">
          <ConsentEmbed
            placeholderClassName="h-full min-h-[360px] w-full"
            src="https://www.google.com/maps?q=Rue+de+la+Procession+25,+7822+Meslin-l%27%C3%89v%C3%AAque,+Belgium&output=embed"
            className="w-full h-full min-h-[360px]"
            style={{ border: 0 }}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            title="Plan d’accès MedSquare"
          />
        </div>
      </section>
    </BetaLayout>
  );
};

export default BetaCentre;
