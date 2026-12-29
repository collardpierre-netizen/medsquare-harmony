// Calcul des heures libres d'une salle, à l'heure de Bruxelles, à partir des réservations publiques.

export interface AvailabilityBooking {
  room_id: string;
  start_time: string;
  end_time: string;
}

export interface OpeningDay {
  start: number;
  end: number;
  closed?: boolean;
}

export interface RoomForAvailability {
  id: string;
  opening_hours?: { weekly?: Record<string, OpeningDay> } | null;
}

export interface FreeSlot {
  key: string;
  label: string; // ex. « Lun. 5 · matin »
}

export interface RoomFreeSummary {
  freeHours: number;
  openHours: number;
  slots: FreeSlot[];
}

const TZ = "Europe/Brussels";
const DAY_SHORT = ["Dim.", "Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam."];

const partsFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
  weekday: "short",
});
const WD: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export const brusselsParts = (date: Date) => {
  const p = Object.fromEntries(partsFmt.formatToParts(date).map((x) => [x.type, x.value]));
  return {
    y: Number(p.year),
    m: Number(p.month),
    d: Number(p.day),
    h: Number(p.hour),
    dow: WD[p.weekday as string] ?? 0,
  };
};

const dayKey = (y: number, m: number, d: number) => `${y}-${m}-${d}`;

const defaultOpening = (dow: number): OpeningDay =>
  dow === 0 || dow === 6 ? { start: 9, end: 21 } : { start: 8, end: 22 };

/** Heures occupées : ensemble de clés « y-m-d-h » (heure de Bruxelles). */
const busyHours = (bookings: AvailabilityBooking[]) => {
  const set = new Set<string>();
  for (const b of bookings) {
    const start = new Date(b.start_time).getTime();
    const end = new Date(b.end_time).getTime();
    for (let t = start; t < end; t += 30 * 60 * 1000) {
      const p = brusselsParts(new Date(t));
      set.add(`${dayKey(p.y, p.m, p.d)}-${p.h}`);
    }
  }
  return set;
};

const PARTS = [
  { name: "matin", from: 0, to: 12 },
  { name: "après-midi", from: 12, to: 17 },
  { name: "soir", from: 17, to: 24 },
];

export function summarizeRoomAvailability(
  room: RoomForAvailability,
  bookings: AvailabilityBooking[],
  days = 7,
  now = new Date(),
): RoomFreeSummary {
  const busy = busyHours(bookings.filter((b) => b.room_id === room.id));
  const today = brusselsParts(now);
  let freeHours = 0;
  let openHours = 0;
  const slots: FreeSlot[] = [];

  for (let i = 0; i < days; i++) {
    // Midi UTC du jour i : évite tout souci de changement d'heure
    const noon = new Date(Date.UTC(today.y, today.m - 1, today.d + i, 12));
    const p = brusselsParts(noon);
    const opening = room.opening_hours?.weekly?.[String(p.dow)] ?? defaultOpening(p.dow);
    if (opening.closed) continue;

    const key = dayKey(p.y, p.m, p.d);
    const firstHour = i === 0 ? Math.max(opening.start, today.h + 1) : opening.start;

    for (const part of PARTS) {
      let partFree = 0;
      for (let h = Math.max(firstHour, part.from); h < Math.min(opening.end, part.to); h++) {
        openHours++;
        if (!busy.has(`${key}-${h}`)) {
          freeHours++;
          partFree++;
        }
      }
      if (partFree >= 2) {
        slots.push({ key: `${key}-${part.name}`, label: `${DAY_SHORT[p.dow]} ${p.d} · ${part.name}` });
      }
    }
  }
  return { freeHours, openHours, slots };
}

/**
 * Une salle est à louer si elle n'est pas privatisée aujourd'hui
 * et n'est pas attribuée en permanence à un locataire.
 */
export const isRoomRentableNow = (room: {
  privatized_from?: string | null;
  privatized_until?: string | null;
  assigned_practitioner_id?: string | null;
}) => {
  const today = new Date().toISOString().slice(0, 10);
  if (!room.privatized_until) return !room.assigned_practitioner_id;
  if (room.privatized_from && room.privatized_from > today) return true;
  return room.privatized_until < today;
};
