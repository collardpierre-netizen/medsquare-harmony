import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Copy, ExternalLink, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DEFAULT_PLAYLIST, FeaturedSlot, PLAYLIST_SCREENS, PlaylistConfig, normalizePlaylist } from "@/lib/playlist";

// Réglages de la playlist automatique de la salle d'attente (/widget/salle-attente).
const DAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const label = (id: string) => PLAYLIST_SCREENS.find((s) => s.id === id)?.label || id;

const BaloohPlaylistSettings = () => {
  const [cfg, setCfg] = useState<PlaylistConfig>(DEFAULT_PLAYLIST);
  const [acts, setActs] = useState<{ id: string; title: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const url = `${window.location.origin}/widget/salle-attente`;

  useEffect(() => {
    Promise.all([
      supabase.from("settings").select("value").eq("key", "balooh_playlist").maybeSingle(),
      supabase.from("activities").select("id, title").eq("is_active", true).order("title"),
    ]).then(([s, a]) => {
      setCfg(normalizePlaylist(s.data?.value));
      setActs((a.data as any[]) || []);
      setLoaded(true);
    });
  }, []);

  const set = (patch: Partial<PlaylistConfig>) => setCfg((c) => ({ ...c, ...patch }));
  const move = (i: number, dir: -1 | 1) => {
    const s = cfg.screens.slice();
    const j = i + dir;
    if (j < 0 || j >= s.length) return;
    [s[i], s[j]] = [s[j], s[i]];
    set({ screens: s });
  };
  const setSlot = (id: string, patch: Partial<FeaturedSlot>) => set({ featured: cfg.featured.map((f) => (f.id === id ? { ...f, ...patch } : f)) });

  const save = async () => {
    setSaving(true);
    const { error } = await supabase
      .from("settings")
      .upsert({ key: "balooh_playlist", value: cfg as any, updated_at: new Date().toISOString() }, { onConflict: "key" });
    setSaving(false);
    if (error) toast.error("Enregistrement impossible");
    else toast.success("Playlist enregistrée. Les écrans la prennent en compte à leur prochaine mise à jour (10 min max).");
  };

  const input = "h-10 rounded-xl border border-input bg-background px-3 text-sm";

  return (
    <Card className="rounded-[24px]">
      <CardHeader>
        <CardTitle className="font-display text-2xl">Playlist de la salle d’attente</CardTitle>
        <p className="text-sm text-muted-foreground">
          Une seule adresse à mettre dans Balooh (page web, plein écran 16:9). Les écrans s’enchaînent tout seuls et se mettent à jour avec le site.
        </p>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <code className="rounded-lg bg-muted px-3 py-2 text-sm">{url}</code>
          <Button type="button" variant="outline" size="sm" onClick={() => { navigator.clipboard.writeText(url); toast.success("Adresse copiée"); }}>
            <Copy className="h-4 w-4 mr-1.5" /> Copier
          </Button>
          <a href={`${url}?nuit=0`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary px-2">
            <ExternalLink className="h-4 w-4" /> Aperçu (sans mode nuit)
          </a>
        </div>
      </CardHeader>
      <CardContent className="space-y-7">
        {!loaded ? (
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
        ) : (
          <>
            <div className="grid md:grid-cols-3 gap-4">
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                Durée de chaque écran
                <span className="flex items-center gap-2">
                  <input type="number" min={5} max={60} value={cfg.slideSeconds} onChange={(e) => set({ slideSeconds: Number(e.target.value) })} className={cn(input, "w-24")} />
                  secondes
                </span>
              </label>
              <div className="flex flex-col gap-1.5 text-sm font-medium">
                Mode nuit (heure et infos seulement)
                <span className="flex items-center gap-2 font-normal">
                  <input type="checkbox" checked={cfg.night.enabled} onChange={(e) => set({ night: { ...cfg.night, enabled: e.target.checked } })} className="h-4 w-4 accent-primary" />
                  de
                  <input type="number" min={0} max={23} value={cfg.night.from} onChange={(e) => set({ night: { ...cfg.night, from: Number(e.target.value) } })} className={cn(input, "w-16")} disabled={!cfg.night.enabled} />
                  h à
                  <input type="number" min={0} max={23} value={cfg.night.to} onChange={(e) => set({ night: { ...cfg.night, to: Number(e.target.value) } })} className={cn(input, "w-16")} disabled={!cfg.night.enabled} />
                  h
                </span>
              </div>
              <label className="flex items-start gap-2 text-sm pt-6">
                <input type="checkbox" checked={cfg.countdown} onChange={(e) => set({ countdown: e.target.checked })} className="h-4 w-4 mt-0.5 accent-primary" />
                Compte à rebours une heure avant chaque cours (un écran sur deux)
              </label>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-semibold">Ordre de passage</p>
              <div className="flex flex-col gap-1.5">
                {cfg.screens.map((id, i) => (
                  <div key={`${id}-${i}`} className="flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm">
                    <span className="w-6 text-muted-foreground tabular-nums">{i + 1}</span>
                    <span className="flex-1">{label(id)}</span>
                    <Button type="button" variant="ghost" size="icon" aria-label="Monter" onClick={() => move(i, -1)} disabled={i === 0}>
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" aria-label="Descendre" onClick={() => move(i, 1)} disabled={i === cfg.screens.length - 1}>
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" aria-label="Retirer" onClick={() => set({ screens: cfg.screens.filter((_, k) => k !== i) })}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {PLAYLIST_SCREENS.map((s) => (
                  <button key={s.id} type="button" onClick={() => set({ screens: [...cfg.screens, s.id] })} className="rounded-full border border-border px-3 py-1.5 text-xs hover:border-primary">
                    + {s.label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                Les écrans « Praticien » et « Activité » montrent une personne ou une activité différente à chaque passage. Un écran sans contenu (pas de cours cette
                semaine, par exemple) est sauté automatiquement.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <p className="text-sm font-semibold">Mises en avant programmées</p>
                <p className="text-xs text-muted-foreground">Une activité prend la main sur les créneaux que vous choisissez, par exemple le cours de yoga le mardi de 17 h à 19 h.</p>
              </div>
              {cfg.featured.map((f) => (
                <div key={f.id} className="rounded-2xl border border-border p-3 flex flex-col gap-3">
                  <div className="flex flex-wrap gap-2 items-center">
                    <select value={f.activity_id} onChange={(e) => setSlot(f.id, { activity_id: e.target.value })} className={cn(input, "flex-1 min-w-[220px]")}>
                      <option value="">Choisir une activité…</option>
                      {acts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.title}
                        </option>
                      ))}
                    </select>
                    <input type="time" value={f.from} onChange={(e) => setSlot(f.id, { from: e.target.value })} className={input} aria-label="Début" />
                    <span className="text-sm">à</span>
                    <input type="time" value={f.to} onChange={(e) => setSlot(f.id, { to: e.target.value })} className={input} aria-label="Fin" />
                    <Button type="button" variant="ghost" size="icon" aria-label="Supprimer cette mise en avant" onClick={() => set({ featured: cfg.featured.filter((x) => x.id !== f.id) })}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {DAYS.map((dname, k) => {
                      const v = k + 1;
                      const on = f.days.includes(v);
                      return (
                        <button
                          key={dname}
                          type="button"
                          aria-pressed={on}
                          onClick={() => setSlot(f.id, { days: on ? f.days.filter((x) => x !== v) : [...f.days, v].sort() })}
                          className={cn("rounded-full px-3 py-1.5 text-xs border", on ? "bg-primary text-primary-foreground border-primary" : "border-border")}
                        >
                          {dname}
                        </button>
                      );
                    })}
                    <select value={f.mode} onChange={(e) => setSlot(f.id, { mode: e.target.value as FeaturedSlot["mode"] })} className={cn(input, "ml-auto")}>
                      <option value="alternate">Un écran sur deux</option>
                      <option value="only">Uniquement cette activité</option>
                    </select>
                  </div>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                onClick={() => set({ featured: [...cfg.featured, { id: crypto.randomUUID(), activity_id: "", days: [1, 2, 3, 4, 5], from: "17:00", to: "19:00", mode: "alternate" }] })}
              >
                <Plus className="h-4 w-4 mr-1.5" /> Ajouter une mise en avant
              </Button>
            </div>

            <div className="flex flex-wrap gap-2 justify-end border-t border-border pt-5">
              <Button type="button" variant="ghost" onClick={() => setCfg(DEFAULT_PLAYLIST)}>
                Revenir aux réglages par défaut
              </Button>
              <Button type="button" onClick={save} disabled={saving} className="rounded-full">
                {saving && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
                Enregistrer la playlist
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
};

export default BaloohPlaylistSettings;
