import { describe, expect, it } from "vitest";
import { computeOccupancyGrid, formatHour, mergeRanges, occupancyBetween, packagesWithoutBookings } from "../occupancyGrid";

const opening = {
  weekly: Object.fromEntries(Array.from({ length: 7 }, (_, i) => [String(i), { closed: false, start: 9, end: i === 0 || i === 6 ? 21 : 22 }])),
  periods: [],
};
const room = { id: "r1", name: "Cabinet", is_available: true, opening_hours: opening };
const jan = Array.from({ length: 31 }, (_, i) => new Date(Date.UTC(2027, 0, i + 1, 11)));
const bk = (start: string, end: string, extra = {}) => ({ room_id: "r1", practitioner_id: "p1", start_time: start, end_time: end, status: "confirmed", ...extra });
const thursday = new Date("2027-01-07T11:00:00Z");

describe("occupancyGrid", () => {
  it("compte 100 % le matin quand la réservation couvre l'ouverture (9h) jusqu'à 13h", () => {
    expect(occupancyBetween(room, [bk("2027-01-07T08:00:00Z", "2027-01-07T12:00:00Z")], thursday, 0, 13).pct).toBe(100);
  });
  it("ignore les heures avant l'ouverture et les annulations", () => {
    const list = [bk("2027-01-07T07:00:00Z", "2027-01-07T17:00:00Z"), bk("2027-01-07T18:00:00Z", "2027-01-07T21:00:00Z", { status: "cancelled" })];
    const r = occupancyBetween(room, list, thursday, 0, 24);
    expect(r.busy).toBe(9);
    expect(r.free).toEqual([[18, 22]]);
  });
  it("ne compte pas deux fois des réservations qui se chevauchent", () => {
    expect(mergeRanges([[10, 12], [11, 13]])).toEqual([[10, 13]]);
  });
  it("moyenne par jour de semaine sur le mois", () => {
    // janvier 2027 : 4 jeudis, un seul occupé de 9h à 22h
    const [g] = computeOccupancyGrid([room], [bk("2027-01-07T08:00:00Z", "2027-01-07T21:00:00Z")], jan);
    expect(g.days[4].all.pct).toBe(25);
    expect(g.days[4].all.dates).toHaveLength(4);
    expect(g.days[1].all.pct).toBe(0);
  });
  it("respecte l'heure d'été", () => {
    expect(occupancyBetween(room, [bk("2027-06-03T07:00:00Z", "2027-06-03T11:00:00Z")], new Date("2027-06-03T10:00:00Z"), 0, 13).pct).toBe(100);
  });
  it("marque une salle privatisée comme bloquée", () => {
    const [g] = computeOccupancyGrid([{ ...room, privatized_from: "2026-11-01", privatized_until: "2030-12-31" }], [], jan);
    expect(g.blocked).toBe(true);
    expect(g.days[1].all.pct).toBeNull();
  });
  it("signale un forfait actif sans réservation, pas une privatisation", () => {
    const pk = { practitioner_id: "p1", room_id: "r1", monthly_fee: 168, package_label: "8h/sem.", start_date: "2026-11-01", end_date: "2027-06-30" };
    expect(packagesWithoutBookings([pk], [], jan)).toHaveLength(1);
    expect(packagesWithoutBookings([pk], [bk("2027-01-05T11:30:00Z", "2027-01-05T19:00:00Z")], jan)).toHaveLength(0);
    expect(packagesWithoutBookings([{ ...pk, package_label: "Privatisation" }], [], jan)).toHaveLength(0);
    expect(packagesWithoutBookings([{ ...pk, end_date: "2026-12-31" }], [], jan)).toHaveLength(0);
  });
  it("formate les heures", () => {
    expect(formatHour(12.5)).toBe("12h30");
    expect(formatHour(9)).toBe("9h");
  });
});
