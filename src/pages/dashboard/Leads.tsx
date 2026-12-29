import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Copy, Inbox, Mail } from "lucide-react";
import { toast } from "sonner";
import SmartDashboardLayout from "@/components/dashboard/SmartDashboardLayout";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

interface Lead {
  id: string;
  title: string;
  body: string;
  cta_url: string | null;
  is_read: boolean;
  created_at: string;
}

const TEMPLATES = [
  {
    id: "creneaux",
    label: "Proposer des créneaux",
    text: (p: string, me: string) =>
      `Bonjour ${p},\n\nMerci pour votre message. Je peux vous recevoir au centre MedSquare (25 rue de la Procession, Meslin-l’Évêque) à l’un de ces moments :\n- [jour] à [heure]\n- [jour] à [heure]\n- [jour] à [heure]\n\nDites-moi celui qui vous convient.\n\nBien à vous,\n${me}`,
  },
  {
    id: "appel",
    label: "Demander un appel",
    text: (p: string, me: string) =>
      `Bonjour ${p},\n\nMerci pour votre message. Le plus simple est d’en parler 10 minutes au téléphone. À quel numéro et à quel moment puis-je vous appeler ?\n\nBien à vous,\n${me}`,
  },
  {
    id: "confrere",
    label: "Orienter vers un confrère",
    text: (p: string, me: string) =>
      `Bonjour ${p},\n\nMerci de votre confiance. Pour ce que vous décrivez, un(e) collègue du centre MedSquare sera plus indiqué(e) que moi : [nom, discipline]. Vous pouvez prendre rendez-vous sur www.medsquare.be.\n\nBien à vous,\n${me}`,
  },
];

const dateFmt = new Intl.DateTimeFormat("fr-BE", { timeZone: "Europe/Brussels", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const since = (iso: string) => {
  const h = Math.floor((Date.now() - new Date(iso).getTime()) / 3600000);
  if (h < 1) return "à l’instant";
  if (h < 24) return `depuis ${h} h`;
  return `depuis ${Math.floor(h / 24)} j`;
};

const Leads = () => {
  const { profile } = useAuth();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [sel, setSel] = useState<string | null>(null);
  const [tpl, setTpl] = useState(TEMPLATES[0].id);
  const [draft, setDraft] = useState("");

  useEffect(() => {
    if (!profile?.id) return;
    (async () => {
      const { data } = await supabase
        .from("practitioner_notifications")
        .select("id, title, body, cta_url, is_read, created_at")
        .eq("practitioner_id", profile.id)
        .eq("type", "lead")
        .order("created_at", { ascending: false })
        .limit(100);
      const list = (data as Lead[]) || [];
      setLeads(list);
      setSel(list[0]?.id || null);
      setLoading(false);
    })();
  }, [profile?.id]);

  const current = leads.find((l) => l.id === sel) || null;
  const email = current?.cta_url?.startsWith("mailto:") ? current.cta_url.slice(7) : "";
  const person = useMemo(() => {
    const m = current?.title.match(/ de (.+)$/);
    return m ? m[1].split(" ")[0] : "";
  }, [current]);
  const me = profile ? `${profile.first_name} ${profile.last_name}` : "";

  useEffect(() => {
    const t = TEMPLATES.find((x) => x.id === tpl)!;
    setDraft(t.text(person, me));
  }, [tpl, person, me]);

  const markRead = async (id: string, value = true) => {
    await supabase.from("practitioner_notifications").update({ is_read: value } as any).eq("id", id);
    setLeads((ls) => ls.map((l) => (l.id === id ? { ...l, is_read: value } : l)));
  };

  const open = (id: string) => {
    setSel(id);
    setTpl(TEMPLATES[0].id);
  };

  const unread = leads.filter((l) => !l.is_read).length;
  const mailto = email ? `mailto:${email}?subject=${encodeURIComponent("Votre demande à MedSquare")}&body=${encodeURIComponent(draft)}` : "";

  return (
    <SmartDashboardLayout>
      <div className="max-w-6xl space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight flex items-center gap-3">
              <Inbox className="h-7 w-7 text-primary" />
              Mes demandes
            </h1>
            <p className="text-muted-foreground mt-1">
              Les messages envoyés depuis votre page MedSquare. {unread > 0 ? `${unread} à traiter.` : "Tout est à jour."}
            </p>
          </div>
          <Link to="/dashboard/profile" className="text-sm font-semibold text-primary">
            Améliorer ma fiche pour recevoir plus de demandes →
          </Link>
        </div>

        {loading ? (
          <p className="text-muted-foreground">Chargement…</p>
        ) : leads.length === 0 ? (
          <div className="rounded-3xl bg-card border border-border p-8 text-center space-y-3">
            <p className="font-display text-2xl font-semibold">Pas encore de demande.</p>
            <p className="text-muted-foreground max-w-lg mx-auto">
              Quand un patient vous écrit depuis votre page MedSquare, sa demande arrive ici et par e-mail. Une fiche complète, avec photo et tarifs, en reçoit davantage.
            </p>
          </div>
        ) : (
          <div className="flex flex-wrap gap-5 items-start">
            <div className="flex-[1_1_320px] min-w-0 flex flex-col gap-2" role="list">
              {leads.map((l) => (
                <button
                  key={l.id}
                  role="listitem"
                  type="button"
                  onClick={() => open(l.id)}
                  aria-pressed={sel === l.id}
                  className={cn(
                    "text-left rounded-[22px] px-4 py-3.5 flex flex-col gap-1.5 border transition-colors",
                    sel === l.id ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border hover:border-primary",
                  )}
                >
                  <div className="flex justify-between gap-3 w-full">
                    <span className="font-semibold truncate">{l.title}</span>
                    <span className="text-xs opacity-80 whitespace-nowrap capitalize">{dateFmt.format(new Date(l.created_at))}</span>
                  </div>
                  <span className="text-sm opacity-85 line-clamp-1">{l.body}</span>
                  <span
                    className={cn(
                      "self-start rounded-full px-2.5 py-0.5 text-xs font-semibold",
                      l.is_read ? "bg-muted text-muted-foreground" : "bg-[#FBE7D3] text-[#7A3E0A]",
                    )}
                  >
                    {l.is_read ? "Traitée" : `À traiter ${since(l.created_at)}`}
                  </span>
                </button>
              ))}
            </div>

            {current && (
              <section className="flex-[999_1_520px] min-w-0 rounded-[28px] bg-card border border-border p-6 flex flex-col gap-4">
                <div className="flex flex-wrap justify-between items-start gap-3">
                  <div>
                    <h2 className="font-display text-2xl font-semibold">{current.title}</h2>
                    <p className="text-sm text-muted-foreground">{email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => markRead(current.id, !current.is_read)}
                    className="rounded-full border border-border px-4 py-2 text-sm inline-flex items-center gap-2"
                  >
                    <Check className="h-4 w-4" />
                    {current.is_read ? "Remettre à traiter" : "Marquer traitée"}
                  </button>
                </div>
                <p className="rounded-2xl bg-muted/60 p-4 leading-relaxed whitespace-pre-line">{current.body}</p>
                <p className="text-xs font-semibold text-muted-foreground tracking-wide uppercase">Répondre en un clic</p>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Modèles de réponse">
                  {TEMPLATES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      aria-pressed={tpl === t.id}
                      onClick={() => setTpl(t.id)}
                      className={cn("rounded-full px-4 py-2 text-sm", tpl === t.id ? "bg-[#052E21] text-white" : "border border-border")}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <label className="text-sm font-medium" htmlFor="lead-draft">
                  Votre réponse, modifiable
                </label>
                <textarea id="lead-draft" rows={9} value={draft} onChange={(e) => setDraft(e.target.value)} className="rounded-2xl border border-border bg-background p-4 text-[15px] leading-relaxed" />
                <div className="flex flex-wrap gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(draft);
                      toast.success("Réponse copiée");
                    }}
                    className="rounded-full border border-border px-5 py-3 text-sm inline-flex items-center gap-2"
                  >
                    <Copy className="h-4 w-4" />
                    Copier
                  </button>
                  {mailto && (
                    <a href={mailto} onClick={() => markRead(current.id)} className="rounded-full bg-primary text-primary-foreground px-5 py-3 text-sm font-semibold inline-flex items-center gap-2">
                      <Mail className="h-4 w-4" />
                      Ouvrir dans ma messagerie
                    </a>
                  )}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </SmartDashboardLayout>
  );
};

export default Leads;
