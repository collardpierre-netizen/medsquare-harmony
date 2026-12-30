import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import WidgetQRCode from "./WidgetQRCode";
import { useZone } from "@/lib/zone";
import { photoEcran, preparer } from "@/lib/photoEcran";
import type { WidgetConfig } from "@/pages/Widget";
import {
  AvailabilityBooking,
  isRoomRentableNow,
  summarizeRoomAvailability,
} from "@/lib/roomAvailability";

// Écran « Un cabinet vous attend » pour le réseau Balooh : plein écran, lisible à 3 m, données réelles.

interface Room {
  id: string;
  name: string;
  surface_area: number | null;
  capacity: number | null;
  hourly_rate: number | null;
  photos: string[] | null;
  opening_hours: any;
  privatized_from: string | null;
  privatized_until: string | null;
  assigned_practitioner_id: string | null;
}

const RENT_URL = "https://www.medsquare.be/louer";

const WidgetRental = ({ config }: { config: WidgetConfig }) => {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [bookings, setBookings] = useState<AvailabilityBooking[]>([]);
  const [index, setIndex] = useState(0);
  const zone = useZone();

  useEffect(() => {
    const load = async () => {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const end = new Date(start.getTime() + 8 * 24 * 3600 * 1000);
      const [r, b] = await Promise.all([
        supabase
          .from("rooms")
          .select("id, name, surface_area, capacity, hourly_rate, photos, opening_hours, privatized_from, privatized_until, assigned_practitioner_id")
          .eq("is_available", true),
        supabase
          .from("bookings")
          .select("room_id, start_time, end_time")
          .gte("end_time", start.toISOString())
          .lte("start_time", end.toISOString())
          .in("status", ["confirmed", "pending"]),
      ]);
      setRooms(((r.data as unknown as Room[]) || []).filter(isRoomRentableNow));
      setBookings((b.data as AvailabilityBooking[]) || []);
    };
    load();
    const refresh = setInterval(load, 15 * 60 * 1000); // mise à jour toutes les 15 min
    return () => clearInterval(refresh);
  }, []);

  const items = useMemo(
    () =>
      rooms
        .map((room) => ({ room, free: summarizeRoomAvailability(room, bookings) }))
        .filter((x) => x.free.freeHours > 0)
        .sort((a, b) => b.free.freeHours - a.free.freeHours)
        .slice(0, config.settings.maxItems || 4),
    [rooms, bookings, config.settings.maxItems],
  );

  useEffect(() => {
    if (items.length < 2) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || config.settings.autoScroll === false) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % items.length), (config.settings.scrollInterval || 6) * 1000);
    return () => clearInterval(t);
  }, [items.length, config.settings.autoScroll, config.settings.scrollInterval]);

  const minRate = Math.min(...items.map((x) => x.room.hourly_rate || Infinity));
  const current = items[index % Math.max(items.length, 1)];
  const photos = (current?.room.photos || []).filter(Boolean);

  // L'espace suivant : ses photos se préparent pendant que celui-ci est affiché
  const suivantes = items.length > 1 ? (items[(index + 1) % items.length]?.room.photos || []).filter(Boolean).join("\n") : "";
  useEffect(() => {
    suivantes.split("\n").forEach((src) => preparer(src || null));
  }, [suivantes]);

  // Plusieurs photos pour un même espace : elles défilent pendant que l'espace est affiché
  const [shot, setShot] = useState(0);
  useEffect(() => {
    setShot(0);
    if (photos.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const every = Math.max(2000, ((config.settings.scrollInterval || 6) * 1000) / Math.min(photos.length, 3));
    const t = setInterval(() => setShot((x) => x + 1), every);
    return () => clearInterval(t);
  }, [current?.room.id, photos.length, config.settings.scrollInterval]);
  const qrPx = Math.round(zone.u * (zone.shape === "ban" ? 9 : 8));

  return (
    <div className="ms-screen relative h-full w-full overflow-hidden bg-[#04241A] text-white font-sans">
      <div aria-hidden="true" className="absolute left-[40%] -top-[25%] w-[calc(var(--u)*45)] h-[calc(var(--u)*45)] rounded-full bg-[#1F8A5E] blur-[120px] opacity-60" />
      <div className="relative h-full grid grid-cols-[1.2fr_1fr] tall:grid-cols-1 tall:grid-rows-[auto_1fr] sq:grid-cols-1 sq:grid-rows-[1fr_auto] ban:grid-cols-[1.5fr_1fr] gap-[calc(var(--u)*3.5)] sq:gap-[calc(var(--u)*2.6)] ban:gap-[calc(var(--u)*3)] p-[calc(var(--u)*4.5)] ban:p-[calc(var(--u)*2.8)]">
        <div className="flex flex-col min-w-0 tall:order-2 sq:order-2">
          <span className="self-start rounded-full bg-[#7FD6A8] text-[#052E21] font-semibold px-[calc(var(--u)*1.4)] py-[calc(var(--u)*0.6)] text-[calc(var(--u)*1.4)]">
            Praticiens, thérapeutes, profs
          </span>
          <h1 className="font-display font-semibold leading-[0.95] tracking-tight text-[calc(var(--u)*6)] sq:text-[calc(var(--u)*5)] ban:text-[calc(var(--u)*4.6)] mt-[calc(var(--u)*2)] ban:mt-[calc(var(--u)*1.2)]">
            {config.settings.title || "Un cabinet vous attend à Ath."}
          </h1>
          <p className="text-[calc(var(--u)*1.9)] leading-snug text-white/75 mt-[calc(var(--u)*1.6)] max-w-[calc(var(--u)*44)] tall:max-w-none sq:max-w-none ban:hidden">
            À l'heure pour tester, au forfait pour s'installer. Parking, réservation en ligne, et votre page sur medsquare.be.
          </p>
          <div className="flex flex-wrap gap-[calc(var(--u)*0.8)] mt-[calc(var(--u)*2)] ban:mt-[calc(var(--u)*1.2)]">
            {items.map((x, i) => (
              <span
                key={x.room.id}
                className={`rounded-full px-[calc(var(--u)*1.3)] py-[calc(var(--u)*0.6)] text-[calc(var(--u)*1.5)] transition-colors duration-500 ${
                  i === index % items.length ? "bg-white text-[#052E21] font-semibold" : "bg-white/10"
                }`}
              >
                {x.room.name} · {x.free.freeHours} h libres
              </span>
            ))}
          </div>
          <div className="mt-auto pt-[calc(var(--u)*3)] sq:pt-[calc(var(--u)*2.4)] ban:pt-[calc(var(--u)*1.4)] flex items-center gap-[calc(var(--u)*2.4)]">
            <div className="bg-white rounded-[calc(var(--u)*1.8)] p-[calc(var(--u)*1.1)] shrink-0">
              <WidgetQRCode url={RENT_URL} size={qrPx} className="!p-0 !shadow-none" />
            </div>
            <div className="flex flex-col gap-[calc(var(--u)*0.6)]">
              <p className="text-[calc(var(--u)*2)] font-semibold leading-tight">Scannez pour voir ce qui est libre</p>
              <p className="text-[calc(var(--u)*1.5)] text-[#8FB5A2] leading-snug">
                medsquare.be/louer{Number.isFinite(minRate) ? ` · dès ${minRate} €/h TTC` : ""}
                <br />
                Meslin-l'Évêque
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-[calc(var(--u)*1.4)] min-h-0 tall:order-1 sq:order-1">
          <div className="relative flex-1 min-h-[calc(var(--u)*40)] sq:min-h-[calc(var(--u)*20)] ban:min-h-0 overflow-hidden rounded-[calc(var(--u)*2.6)] bg-white/5">
            {photos.map((src, i) => (
              <img
                key={src}
                src={photoEcran(src)}
                onError={(e) => {
                  if (e.currentTarget.src !== src) e.currentTarget.src = src;
                }}
                alt={current?.room.name || ""}
                className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ${i === shot % photos.length ? "opacity-100" : "opacity-0"}`}
              />
            ))}
            {photos.length > 1 && (
              <div className="absolute left-0 right-0 bottom-[calc(var(--u)*1.4)] flex justify-center gap-[calc(var(--u)*0.6)]">
                {photos.map((_, i) => (
                  <span key={i} className={`h-[calc(var(--u)*0.6)] rounded-full transition-all duration-500 ${i === shot % photos.length ? "w-[calc(var(--u)*2.2)] bg-white" : "w-[calc(var(--u)*0.6)] bg-white/50"}`} />
                ))}
              </div>
            )}
          </div>
          {current && (
            <div className="flex items-end justify-between gap-[calc(var(--u)*1)]">
              <div>
                <p className="font-display font-semibold text-[calc(var(--u)*2.6)] leading-none">{current.room.name}</p>
                <p className="text-[calc(var(--u)*1.4)] text-white/70 mt-[calc(var(--u)*0.5)]">
                  {[current.room.surface_area ? `${current.room.surface_area} m²` : null, current.room.capacity ? `${current.room.capacity} pers.` : null]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              {current.room.hourly_rate ? (
                <p className="text-[calc(var(--u)*1.5)] text-white/80">
                  <span className="font-display font-semibold text-[calc(var(--u)*2.6)] text-[#7FD6A8]">{current.room.hourly_rate} €</span> / h
                </p>
              ) : null}
            </div>
          )}
          <img src="/logo-medsquare-white.png" alt="MedSquare" className="self-end h-[calc(var(--u)*2.7)] w-auto tall:hidden sq:hidden ban:hidden" />
        </div>
      </div>
    </div>
  );
};

export default WidgetRental;
