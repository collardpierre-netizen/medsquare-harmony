/**
 * Grille d'occupation d'une salle : par jour de la semaine et par moment de la journée.
 * Calcul en heures réellement réservées (sans battement), limité aux heures d'ouverture
 * de la salle, à l'heure de Bruxelles.
 */
import { getRoomDayHours } from "./roomOpeningHours";
import { isRoomBlockedOnDay } from "./roomPrivatization";
import { isoDate, type BillingBooking, type BillingPackage, type BillingRoom } from "./roomBilling";

export type DayPart = "matin" | "après-midi" | "soir";

export const DAY_PARTS: { label: DayPart; from: number; to: number }[] = [
  { label: "matin", from: 0, to: 13 },
  { label: "après-midi", from: 13, to: 18 },
  { label: "soir", from: 18, to: 24 },
];

type Range = [number, number];

const timeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Brussels",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const toHour = (iso: string) => {
  const [h, m] = timeFmt.format(new Date(iso)).split(":").map(Number);
  return h + m / 60;
};

/** Fusionne des plages qui se chevauchent, pour ne jamais compter deux fois une heure. */
export const mergeRanges = (ranges: Range[]): Range[] => {
  const out: Range[] = [];
  [...ranges]
    .filter(([a, b]) => b > a)
    .sort((a, b) => a[0] - b[0])
    .forEach(([a, b]) => {
      const last = out[out.length - 1];
      if (last && a <= last[1]) last[1] = Math.max(last[1], b);
      else out.push([a, b]);
    });
  return out;
};

const clip = (ranges: Range[], from: number, to: number): Range[] =>
  mergeRanges(ranges.map(([a, b]) => [Math.max(a, from), Math.min(b, to)] as Range));

const total = (ranges: Range[]) => ranges.reduce((s, [a, b]) => s + b - a, 0);

const freeRanges = (busy: Range[], from: number, to: number): Range[] => {
  const free: Range[] = [];
  let cursor = from;
  clip(busy, from, to).forEach(([a, b]) => {
    if (a > cursor) free.push([cursor, a]);
    cursor = b;
  });
  if (cursor < to) free.push([cursor, to]);
  return free;
};

export interface FreeDate {
  iso: string;
  free: Range[];
}

export interface OccupancyCell {
  openHours: number;
  busyHours: number;
  /** null : salle fermée, privatisée, ou jour absent de la période. */
  pct: number | null;
  dates: FreeDate[];
}

export interface RoomGrid {
  id: string;
  name: string;
  /** Salle bloquée (privatisée ou retirée) sur toute la période. */
  blocked: boolean;
  /** Clé : jour JS (0 = dimanche). */
  days: Record<number, { all: OccupancyCell; parts: Record<DayPart, OccupancyCell> }>;
}

const emptyCell = (): OccupancyCell => ({ openHours: 0, busyHours: 0, pct: null, dates: [] });

const weekdayOf = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};

/** Occupation d'une salle pour un jour, entre deux heures, en % des heures ouvertes (null si fermé). */
export const occupancyBetween = (
  room: Pick<BillingRoom, "id" | "opening_hours">,
  bookings: Pick<BillingBooking, "room_id" | "start_time" | "end_time" | "status">[],
  day: Date,
  from: number,
  to: number,
): { open: number; busy: number; free: Range[]; pct: number | null } => {
  const hours = getRoomDayHours(room.opening_hours, day);
  const a = Math.max(from, hours.start);
  const b = Math.min(to, hours.end);
  if (hours.closed || b <= a) return { open: 0, busy: 0, free: [], pct: null };
  const iso = isoDate(day);
  const busy = clip(
    bookings
      .filter((x) => x.room_id === room.id && x.status !== "cancelled" && isoDate(new Date(x.start_time)) === iso)
      .map((x) => [toHour(x.start_time), toHour(x.end_time) || 24] as Range),
    a,
    b,
  );
  return { open: b - a, busy: total(busy), free: freeRanges(busy, a, b), pct: Math.round((total(busy) / (b - a)) * 100) };
};

export const computeOccupancyGrid = (rooms: BillingRoom[], bookings: BillingBooking[], days: Date[]): RoomGrid[] =>
  rooms.map((room) => {
    const own = bookings.filter((b) => b.room_id === room.id);
    const grid: RoomGrid = {
      id: room.id,
      name: room.name,
      blocked: days.length > 0 && days.every((d) => isRoomBlockedOnDay(room, d)),
      days: Object.fromEntries(
        Array.from({ length: 7 }, (_, i) => [
          i,
          { all: emptyCell(), parts: { matin: emptyCell(), "après-midi": emptyCell(), soir: emptyCell() } },
        ]),
      ) as RoomGrid["days"],
    };

    const add = (cell: OccupancyCell, day: Date, iso: string, from: number, to: number) => {
      const r = occupancyBetween(room, own, day, from, to);
      if (r.pct === null) return;
      cell.openHours += r.open;
      cell.busyHours += r.busy;
      cell.dates.push({ iso, free: r.free });
      cell.pct = Math.round((cell.busyHours / cell.openHours) * 100);
    };

    days.forEach((day) => {
      if (isRoomBlockedOnDay(room, day)) return;
      const iso = isoDate(day);
      const target = grid.days[weekdayOf(iso)];
      add(target.all, day, iso, 0, 24);
      DAY_PARTS.forEach((p) => add(target.parts[p.label], day, iso, p.from, p.to));
    });
    return grid;
  });

/**
 * Forfaits à l'heure ou au jour valables sur la période, mais sans aucune réservation encodée :
 * ces heures apparaissent libres alors que le locataire les paie.
 */
export const packagesWithoutBookings = <T extends BillingPackage & { package_label?: string | null }>(
  packages: T[],
  bookings: BillingBooking[],
  days: Date[],
): T[] => {
  if (days.length < 7) return [];
  const from = isoDate(days[0]);
  const to = isoDate(days[days.length - 1]);
  return packages.filter((p) => {
    if (p.is_active === false || /privati|ptivati/i.test(p.package_label ?? "")) return false;
    if ((p.start_date && p.start_date > to) || (p.end_date && p.end_date < from)) return false;
    return !bookings.some((b) => {
      const iso = isoDate(new Date(b.start_time));
      return b.status !== "cancelled" && b.room_id === p.room_id && b.practitioner_id === p.practitioner_id && iso >= from && iso <= to;
    });
  });
};

/** 9 → « 9h », 12.5 → « 12h30 » */
export const formatHour = (h: number) => {
  const m = Math.round((h % 1) * 60);
  return `${Math.floor(h)}h${m ? String(m).padStart(2, "0") : ""}`;
};
