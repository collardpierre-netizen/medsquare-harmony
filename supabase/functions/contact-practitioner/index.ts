import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { medsquareEmail, infoTable, infoRow } from "../_shared/email-template.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")!;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

// Limite simple par IP (au mieux, par instance) : 5 demandes par heure
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(key);
  if (!entry || entry.resetAt < now) {
    rateLimitMap.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX) return false;
  entry.count++;
  return true;
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID_RE = /^[0-9a-f-]{36}$/i;

const REASONS: Record<string, string> = {
  rdv: "Demande de rendez-vous",
  info: "Question",
  cours: "Inscription à un cours ou atelier",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const ip =
      req.headers.get("cf-connecting-ip") ||
      req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
      "unknown";
    if (!checkRateLimit(ip)) {
      return json({ error: "Trop de demandes envoyées. Réessayez dans une heure." }, 429);
    }

    const body = await req.json().catch(() => ({}));
    const {
      practitioner_id,
      sender_name,
      sender_email,
      sender_phone,
      message,
      reason,
      preferred_slot,
      website, // champ piège : rempli uniquement par les robots
    } = body ?? {};

    // Robot : on fait comme si tout allait bien
    if (website) return json({ success: true });

    const name = String(sender_name ?? "").trim().slice(0, 120);
    const email = String(sender_email ?? "").trim().slice(0, 200);
    const phone = String(sender_phone ?? "").trim().slice(0, 40);
    const text = String(message ?? "").trim().slice(0, 3000);
    const slot = String(preferred_slot ?? "").trim().slice(0, 200);
    const reasonLabel = REASONS[String(reason ?? "")] ?? "Message";

    if (!UUID_RE.test(String(practitioner_id ?? "")) || name.length < 2 || !EMAIL_RE.test(email) || text.length < 10) {
      return json({ error: "Champs requis manquants ou invalides" }, 400);
    }

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    // L'adresse du praticien est lue côté serveur : le client ne peut pas choisir le destinataire
    const { data: profile } = await admin
      .from("profiles")
      .select("id, first_name, last_name, contact_email, is_active")
      .eq("id", practitioner_id)
      .maybeSingle();

    if (!profile || !profile.is_active) return json({ error: "Praticien introuvable" }, 404);

    let to = profile.contact_email as string | null;
    if (!to) {
      const { data: authUser } = await admin.auth.admin.getUserById(profile.id);
      to = authUser?.user?.email ?? null;
    }
    if (!to) return json({ error: "Ce praticien n'a pas encore d'adresse de contact." }, 422);

    const practitionerName = `${profile.first_name ?? ""} ${profile.last_name ?? ""}`.trim();

    const html = medsquareEmail({
      title: reasonLabel,
      preheader: `${name} vous écrit via votre page MedSquare`,
      content: `
        <p>Bonjour <strong>${esc(practitionerName)}</strong>,</p>
        <p>Une nouvelle demande vous arrive via votre page sur medsquare.be :</p>
        ${infoTable(
          infoRow("Objet", esc(reasonLabel)) +
            infoRow("Nom", esc(name)) +
            infoRow("E-mail", `<a href="mailto:${esc(email)}" style="color:#084734;">${esc(email)}</a>`) +
            (phone ? infoRow("Téléphone", `<a href="tel:${esc(phone.replace(/[^\d+]/g, ""))}" style="color:#084734;">${esc(phone)}</a>`) : "") +
            (slot ? infoRow("Disponibilités", esc(slot)) : ""),
        )}
        <div style="margin:20px 0;padding:16px 20px;background:#f6f5f0;border-radius:12px;">
          <p style="margin:0;white-space:pre-line;">${esc(text)}</p>
        </div>
        <p style="color:#888;font-size:13px;">Répondez directement à cet e-mail pour joindre ${esc(name)}. Conseil : une réponse dans les 24 h double les chances de transformer la demande en rendez-vous.</p>
      `,
    });

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${RESEND_API_KEY}` },
      body: JSON.stringify({
        from: "MedSquare <noreply@medsquare.be>",
        to: [to],
        reply_to: email,
        subject: `${reasonLabel} de ${name} via MedSquare`,
        html,
      }),
    });

    const result = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error("Resend error:", res.status, JSON.stringify(result));
      return json({ error: "Erreur d'envoi" }, 500);
    }

    // Trace dans le portail du locataire (sans bloquer si ça échoue)
    const { error: notifErr } = await admin.from("practitioner_notifications").insert({
      practitioner_id: profile.id,
      type: "lead",
      title: `${reasonLabel} de ${name}`,
      body: text.length > 220 ? `${text.slice(0, 217)}…` : text,
      cta_label: "Répondre",
      cta_url: `mailto:${email}`,
    });
    if (notifErr) console.error("Notification insert error:", notifErr.message);

    return json({ success: true });
  } catch (error) {
    console.error("Error:", error);
    return json({ error: "Erreur inattendue" }, 500);
  }
});
