// Fichiers .ics (Google Agenda, Apple Calendrier, Outlook) générés dans le navigateur.

export interface IcsEvent {
  uid: string;
  start: string; // ISO
  end: string; // ISO
  title: string;
  description?: string;
  location?: string;
  url?: string;
}

const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
// Les lignes de plus de 75 octets doivent être repliées (RFC 5545)
const fold = (line: string) => {
  const out: string[] = [];
  let cur = line;
  while (cur.length > 74) {
    out.push(cur.slice(0, 74));
    cur = " " + cur.slice(74);
  }
  out.push(cur);
  return out.join("\r\n");
};

export const buildIcs = (events: IcsEvent[], calName = "MedSquare") => {
  const now = stamp(new Date().toISOString());
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//MedSquare//Cours//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", `X-WR-CALNAME:${esc(calName)}`];
  events.forEach((e) => {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.uid}@medsquare.be`,
      `DTSTAMP:${now}`,
      `DTSTART:${stamp(e.start)}`,
      `DTEND:${stamp(e.end)}`,
      `SUMMARY:${esc(e.title)}`,
    );
    if (e.description) lines.push(`DESCRIPTION:${esc(e.description)}`);
    if (e.location) lines.push(`LOCATION:${esc(e.location)}`);
    if (e.url) lines.push(`URL:${e.url}`);
    lines.push("END:VEVENT");
  });
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n");
};

export const downloadIcs = (events: IcsEvent[], filename: string, calName?: string) => {
  const blob = new Blob([buildIcs(events, calName)], { type: "text/calendar;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename.endsWith(".ics") ? filename : `${filename}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};

/** Lien « Ajouter à Google Agenda » pour une séance. */
export const googleCalUrl = (e: IcsEvent) => {
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: e.title,
    dates: `${stamp(e.start)}/${stamp(e.end)}`,
    details: [e.description, e.url].filter(Boolean).join("\n\n"),
    location: e.location || "",
  });
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
};

export const CENTRE_ADDRESS = "MedSquare, Rue de la Procession 25, 7822 Meslin-l’Évêque";
