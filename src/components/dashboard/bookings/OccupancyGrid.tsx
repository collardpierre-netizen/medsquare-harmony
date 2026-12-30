import { Fragment, useMemo, useState } from "react";
import { AlertTriangle, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { BillingBooking, BillingPackage, BillingRoom } from "@/lib/roomBilling";
import { DAY_PARTS, computeOccupancyGrid, formatHour, packagesWithoutBookings, type DayPart, type OccupancyCell } from "@/lib/occupancyGrid";

const WEEK = [
  { dow: 1, short: "Lun", long: "Lundi" },
  { dow: 2, short: "Mar", long: "Mardi" },
  { dow: 3, short: "Mer", long: "Mercredi" },
  { dow: 4, short: "Jeu", long: "Jeudi" },
  { dow: 5, short: "Ven", long: "Vendredi" },
  { dow: 6, short: "Sam", long: "Samedi" },
  { dow: 0, short: "Dim", long: "Dimanche" },
];

const tone = (v: number) =>
  v >= 75 ? "bg-[#084734] text-white" : v >= 50 ? "bg-[#2E7A5C] text-white" : v >= 25 ? "bg-[#9FD2B5] text-[#052E21]" : "bg-[#EEF3EF] text-[#3F5148]";

const dateFmt = new Intl.DateTimeFormat("fr-BE", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const COLS = "grid grid-cols-[150px_repeat(7,minmax(0,1fr))] gap-1.5 items-center";

interface Props {
  rooms: BillingRoom[];
  bookings: BillingBooking[];
  packages: (BillingPackage & { package_label?: string | null })[];
  practitioners: { id: string; first_name: string; last_name: string }[];
  days: Date[];
  label: string;
}

type Selection = { roomId: string; dow: number; part: DayPart | null };

const OccupancyGrid = ({ rooms, bookings, packages, practitioners, days, label }: Props) => {
  const [selected, setSelected] = useState<Selection | null>(null);
  const grid = useMemo(() => computeOccupancyGrid(rooms, bookings, days), [rooms, bookings, days]);
  const missing = useMemo(
    () => packagesWithoutBookings(packages, bookings, days).filter((p) => rooms.some((r) => r.id === p.room_id)),
    [packages, bookings, days, rooms],
  );

  const open = grid.filter((g) => !g.blocked);
  const blocked = grid.filter((g) => g.blocked);
  const selRoom = selected && open.find((g) => g.id === selected.roomId);
  const selCell = selected && selRoom ? (selected.part ? selRoom.days[selected.dow].parts[selected.part] : selRoom.days[selected.dow].all) : null;

  const renderCell = (cell: OccupancyCell, sel: Selection, name: string, big: boolean) => {
    const isSel = selected?.roomId === sel.roomId && selected.dow === sel.dow && selected.part === sel.part;
    const day = WEEK.find((w) => w.dow === sel.dow)!;
    if (cell.pct === null)
      return (
        <span key={sel.dow} className={cn("grid place-items-center text-xs text-muted-foreground", big ? "h-10" : "h-8")}>
          –
        </span>
      );
    return (
      <button
        key={sel.dow}
        type="button"
        aria-pressed={isSel}
        aria-label={`${name}, ${day.long}${sel.part ? ` ${sel.part}` : ""} : ${cell.pct} % occupé. Voir les heures libres`}
        onClick={() => setSelected(isSel ? null : sel)}
        className={cn(
          "rounded-[10px] font-semibold hover:ring-2 hover:ring-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
          big ? "h-10 text-sm" : "h-8 text-xs",
          tone(cell.pct),
          isSel && "ring-2 ring-primary ring-offset-2 ring-offset-card",
        )}
      >
        {cell.pct} %
      </button>
    );
  };

  return (
    <section className="min-w-0 rounded-[24px] bg-card border border-border p-5 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-display text-2xl font-semibold">Où reste-t-il de la place ?</h2>
        <p className="text-xs text-muted-foreground">{label} · plus c’est clair, plus c’est vide</p>
      </div>

      {missing.length > 0 && (
        <div className="flex gap-3 rounded-2xl bg-[#FBF1E6] px-4 py-3 text-sm text-[#6B3A10]">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
          <div className="space-y-1">
            <p className="font-semibold">Forfait actif, mais aucune réservation encodée sur la période</p>
            {missing.map((p) => {
              const who = practitioners.find((x) => x.id === p.practitioner_id);
              return (
                <p key={`${p.practitioner_id}-${p.room_id}-${p.start_date}`}>
                  {who ? `${who.first_name} ${who.last_name}`.trim() : "Un locataire"} · {rooms.find((r) => r.id === p.room_id)?.name}
                  {p.package_label ? ` (forfait ${p.package_label})` : ""} : ses heures apparaissent libres ci-dessous.
                </p>
              );
            })}
          </div>
        </div>
      )}

      <div className="w-0 min-w-full overflow-x-auto py-1">
        <div className="min-w-[640px] space-y-5">
          <div className={cn(COLS, "text-xs text-muted-foreground")}>
            <span />
            {WEEK.map((w) => (
              <span key={w.dow} className="text-center">
                {w.short}
              </span>
            ))}
          </div>
          {open.map((g) => (
            <div key={g.id} className="space-y-1.5">
              <div className={COLS}>
                <span className="text-sm font-semibold truncate">{g.name}</span>
                {WEEK.map((w) => renderCell(g.days[w.dow].all, { roomId: g.id, dow: w.dow, part: null }, g.name, true))}
              </div>
              {DAY_PARTS.map((p) => (
                <div key={p.label} className={COLS}>
                  <span className="text-xs text-muted-foreground pl-3">{p.label}</span>
                  {WEEK.map((w) => (
                    <Fragment key={w.dow}>{renderCell(g.days[w.dow].parts[p.label], { roomId: g.id, dow: w.dow, part: p.label }, g.name, false)}</Fragment>
                  ))}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      {selected && selRoom && selCell ? (
        <div className="rounded-2xl bg-muted/50 px-4 py-3 space-y-2" aria-live="polite">
          <p className="text-sm font-semibold">
            {selRoom.name} · {WEEK.find((w) => w.dow === selected.dow)!.long}
            {selected.part ? ` ${selected.part}` : ""} : heures libres
          </p>
          <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2 text-sm">
            {selCell.dates.map((d) => (
              <li key={d.iso} className="flex gap-2">
                <span className="w-28 shrink-0 text-muted-foreground">{dateFmt.format(new Date(`${d.iso}T12:00:00Z`))}</span>
                <span>{d.free.length ? d.free.map(([a, b]) => `${formatHour(a)}–${formatHour(b)}`).join(", ") : "complet"}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Cliquez sur une case pour voir les heures libres, date par date.</p>
      )}

      {blocked.length > 0 && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Lock className="h-3.5 w-3.5" /> Privatisé ou indisponible : {blocked.map((b) => b.name).join(", ")}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Heures réservées ou en attente de validation, rapportées aux heures d’ouverture de chaque salle, sans les 15 min de battement.
      </p>
    </section>
  );
};

export default OccupancyGrid;
