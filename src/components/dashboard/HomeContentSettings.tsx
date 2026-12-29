import { useEffect, useMemo, useState } from "react";
import { ExternalLink, Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { HOME_DEFAULTS, HOME_FIELDS, HomeContent, normalizeHome } from "@/lib/homeContent";

// Onglet « Accueil » : les textes de la page d'accueil, avec les textes actuels par défaut.
const HomeContentSettings = () => {
  const [v, setV] = useState<HomeContent>(HOME_DEFAULTS);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase
      .from("settings")
      .select("value")
      .eq("key", "home_content")
      .maybeSingle()
      .then(({ data }) => {
        setV(normalizeHome(data?.value));
        setLoaded(true);
      });
  }, []);

  const groups = useMemo(() => Array.from(new Set(HOME_FIELDS.map((f) => f.group))), []);

  const save = async () => {
    setSaving(true);
    // On n'enregistre que ce qui diffère du texte par défaut
    const value = Object.fromEntries(HOME_FIELDS.filter((f) => v[f.key].trim() && v[f.key].trim() !== f.def).map((f) => [f.key, v[f.key].trim()]));
    const { error } = await supabase.from("settings").upsert({ key: "home_content", value: value as any, updated_at: new Date().toISOString() }, { onConflict: "key" });
    setSaving(false);
    if (error) toast.error("Enregistrement impossible");
    else toast.success("Textes de l’accueil enregistrés. Ils sont en ligne.");
  };

  if (!loaded) return <Loader2 className="h-5 w-5 animate-spin text-primary" />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Un champ vide reprend le texte d’origine. Les praticiens, cours et photos se mettent à jour tout seuls.</p>
        <a href="/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
          <ExternalLink className="h-4 w-4" /> Voir l’accueil
        </a>
      </div>
      {groups.map((g) => (
        <Card key={g}>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">{g}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {HOME_FIELDS.filter((f) => f.group === g).map((f) => {
              const val = v[f.key];
              const changed = val.trim() !== f.def;
              const Field = "long" in f && f.long ? Textarea : Input;
              return (
                <label key={f.key} className="block space-y-1.5">
                  <span className="flex items-center justify-between gap-2 text-sm font-medium">
                    {f.label}
                    <span className="flex items-center gap-2 text-xs font-normal text-muted-foreground">
                      {val.length}/{f.max}
                      {changed && (
                        <button type="button" onClick={() => setV({ ...v, [f.key]: f.def })} className="inline-flex items-center gap-1 text-primary hover:underline">
                          <RotateCcw className="h-3 w-3" /> Texte d’origine
                        </button>
                      )}
                    </span>
                  </span>
                  <Field value={val} maxLength={f.max} onChange={(e: any) => setV({ ...v, [f.key]: e.target.value })} placeholder={f.def} rows={2} />
                </label>
              );
            })}
          </CardContent>
        </Card>
      ))}
      <div className="flex justify-end">
        <Button type="button" onClick={save} disabled={saving}>
          {saving && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
          Enregistrer les textes
        </Button>
      </div>
    </div>
  );
};

export default HomeContentSettings;
