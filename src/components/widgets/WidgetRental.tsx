import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import WidgetQRCode from "./WidgetQRCode";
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

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#04241A] text-white font-sans">
      <div aria-hidden="true" className="absolute left-[40%] -top-[25%] w-[45vw] h-[45vw] rounded-full bg-[#1F8A5E] blur-[120px] opacity-60" />
      <div className="relative h-full grid grid-cols-[1.25fr_1fr] gap-[3vw] p-[4.5vw]">
        <div className="flex flex-col min-w-0">
          <span className="self-start rounded-full bg-[#7FD6A8] text-[#052E21] font-semibold px-[1.4vw] py-[0.6vw] text-[1.4vw]">
            Praticiens, thérapeutes, profs
          </span>
          <h1 className="font-display font-semibold leading-[0.95] tracking-tight text-[6.4vw] mt-[2vw]">
            {config.settings.title || "Un cabinet vous attend à Ath."}
          </h1>
          <p className="text-[1.9vw] leading-snug text-white/75 mt-[1.6vw] max-w-[44vw]">
            À l'heure pour tester, au forfait pour s'installer. Parking, réservation en ligne, et votre page sur medsquare.be.
          </p>
          <div className="flex flex-wrap gap-[0.8vw] mt-[2vw]">
            {items.map((x, i) => (
              <span
                key={x.room.id}
                className={`rounded-full px-[1.3vw] py-[0.6vw] text-[1.5vw] transition-colors duration-500 ${
                  i === index % items.length ? "bg-white text-[#052E21] font-semibold" : "bg-white/10"
                }`}
              >
                {x.room.name} · {x.free.freeHours} h libres
              </span>
            ))}
          </div>
          <div className="mt-auto flex items-center gap-[1.6vw]">
            <WidgetQRCode url={RENT_URL} size={Math.round(window.innerWidth * 0.075)} className="!rounded-[1.2vw] !p-[0.5vw]" />
            <div>
              <p className="text-[2vw] font-semibold">Scannez pour voir ce qui est libre</p>
              <p className="text-[1.5vw] text-[#8FB5A2]">
                medsquare.be/louer{Number.isFinite(minRate) ? ` · dès ${minRate} €/h HTVA` : ""} · Meslin-l'Évêque
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-[1.2vw] min-h-0">
          <div className="relative flex-1 min-h-0 overflow-hidden rounded-t-[16vw] rounded-b-[1.8vw] bg-white/5">
            {items.map((x, i) =>
              x.room.photos?.[0] ? (
                <img
                  key={x.room.id}
                  src={x.room.photos[0]}
                  alt={x.room.name}
                  className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ${
                    i === index % items.length ? "opacity-100" : "opacity-0"
                  }`}
                />
              ) : null,
            )}
          </div>
          {current && (
            <div className="flex items-end justify-between gap-[1vw]">
              <div>
                <p className="font-display font-semibold text-[2.6vw] leading-none">{current.room.name}</p>
                <p className="text-[1.4vw] text-white/70 mt-[0.4vw]">
                  {[current.room.surface_area ? `${current.room.surface_area} m²` : null, current.room.capacity ? `${current.room.capacity} pers.` : null]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              {current.room.hourly_rate ? (
                <p className="text-[1.5vw] text-white/80">
                  <span className="font-display font-semibold text-[2.6vw] text-[#7FD6A8]">{current.room.hourly_rate} €</span> / h
                </p>
              ) : null}
            </div>
          )}
          <img src="/logo-medsquare.png" alt="MedSquare" className="self-end h-[3.6vw] brightness-0 invert opacity-90" />
        </div>
      </div>
    </div>
  );
};

export default WidgetRental;
