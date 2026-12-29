import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { medsquareEmail, infoTable, infoRow } from "../_shared/email-template.ts";

// Demandes de visite / location d'un espace, envoyées au centre uniquement.
const ADMIN_EMAIL = "medsquare7822@gmail.com";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(key);
  if (!entry || entry.resetAt < now) {
    rateLimitMap.set(key, { count: 1, resetAt: now + 60 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 5) return false;
  entry.count++;
  return true;
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const ip =
      req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
    if (!checkRateLimit(ip)) return json({ error: "Trop de demandes. Réessayez dans une heure." }, 429);

    const raw = await req.text();
    if (raw.length > 6000) return json({ error: "Demande trop longue" }, 413);
    const b = JSON.parse(raw || "{}");
    if (b.website) return json({ success: true }); // champ piège anti-robots

    const name = String(b.name ?? "").trim().slice(0, 120);
    const email = String(b.email ?? "").trim().slice(0, 200);
    const phone = String(b.phone ?? "").trim().slice(0, 40);
    const profession = String(b.profession ?? "").trim().slice(0, 120);
    const space = String(b.space ?? "").trim().slice(0, 80);
    const formula = String(b.formula ?? "").trim().slice(0, 80);
    const message = String(b.message ?? "").trim().slice(0, 2000);
    // kind = "contact" : message du formulaire de contact général (même destinataire)
    const isContact = b.kind === "contact";
    const subjectLine = String(b.subject ?? "").trim().slice(0, 120);

    if (name.length < 2 || !EMAIL_RE.test(email)) return json({ error: "Nom et e-mail requis" }, 400);

    const resendKey = Deno.env.get("RESEND_API_KEY");
    if (!resendKey) return json({ error: "Envoi indisponible" }, 503);

    const html = medsquareEmail({
      title: isContact ? "Nouveau message de contact" : "Nouvelle demande de location",
      preheader: isContact ? `${name} vous écrit via le site` : `${name} s'intéresse à un espace MedSquare`,
      content: `
        <p>${isContact ? "Un message vient d'arriver via la page Contact." : "Une demande vient d'arriver via la page « Louer un espace »."}</p>
        ${infoTable(
          infoRow("Nom", esc(name)) +
            (profession ? infoRow("Métier", esc(profession)) : "") +
            infoRow("E-mail", `<a href="mailto:${esc(email)}" style="color:#084734;">${esc(email)}</a>`) +
            (phone ? infoRow("Téléphone", esc(phone)) : "") +
            (subjectLine ? infoRow("Sujet", esc(subjectLine)) : "") +
            (space ? infoRow("Espace", esc(space)) : "") +
            (formula ? infoRow("Formule", esc(formula)) : ""),
        )}
        ${message ? `<div style="margin:20px 0;padding:16px 20px;background:#f6f5f0;border-radius:12px;"><p style="margin:0;white-space:pre-line;">${esc(message)}</p></div>` : ""}
        <p style="color:#888;font-size:13px;">Répondez directement à cet e-mail pour joindre ${esc(name)}.</p>
      `,
    });

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${resendKey}` },
      body: JSON.stringify({
        from: "MedSquare <noreply@medsquare.be>",
        to: [ADMIN_EMAIL],
        reply_to: email,
        subject: isContact ? `Contact : ${name}${subjectLine ? ` · ${subjectLine}` : ""}` : `Location : ${name}${space ? ` · ${space}` : ""}`,
        html,
      }),
    });
    if (!res.ok) {
      console.error("Resend error:", res.status, await res.text());
      return json({ error: "Erreur d'envoi" }, 500);
    }
    return json({ success: true });
  } catch (e) {
    console.error(e);
    return json({ error: "Erreur inattendue" }, 500);
  }
});
