import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

// Profil patient : juste ce qui sert (nom, téléphone), le mot de passe et ses données. Rien des champs praticiens.

const field = "w-full h-12 rounded-xl border border-[#D8DDD5] bg-white px-4 text-[15px] outline-none focus:border-[#084734] focus:ring-4 focus:ring-[#7FD6A8]/30";

const PatientProfile = () => {
  const { profile, user, refreshProfile } = useAuth();
  const [form, setForm] = useState({ first_name: "", last_name: "", phone: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) setForm({ first_name: profile.first_name || "", last_name: profile.last_name || "", phone: profile.phone || "" });
  }, [profile]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ first_name: form.first_name.trim(), last_name: form.last_name.trim(), phone: form.phone.trim() || null })
      .eq("id", profile.id);
    setSaving(false);
    if (error) return toast.error("Enregistrement impossible.");
    await refreshProfile();
    toast.success("Profil enregistré.");
  };

  return (
    <div className="flex flex-col gap-8 max-w-[880px]">
      <div>
        <h1 className="ms-page-title">Mon profil</h1>
        <p className="text-[#3F5148] mt-2">Ces informations servent à vos inscriptions aux cours. Elles ne sont pas publiques.</p>
      </div>

      <form onSubmit={save} className="rounded-[24px] bg-white border border-[#E3E5DE] p-6 md:p-7 grid sm:grid-cols-2 gap-4">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Prénom
          <input value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} required maxLength={80} className={field} autoComplete="given-name" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Nom
          <input value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} maxLength={80} className={field} autoComplete="family-name" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Téléphone <span className="font-normal text-[#3F5148]">(pour qu’un enseignant puisse vous prévenir d’un changement)</span>
          <input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} maxLength={40} className={field} autoComplete="tel" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          E-mail <span className="font-normal text-[#3F5148]">(adresse de connexion)</span>
          <input value={user?.email || ""} readOnly className={`${field} bg-[#F6F5F0] text-[#3F5148]`} />
        </label>
        <div className="sm:col-span-2 flex justify-end">
          <button type="submit" disabled={saving} className="rounded-full bg-[#084734] text-white px-6 py-3 font-semibold inline-flex items-center gap-2">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Enregistrer
          </button>
        </div>
      </form>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="rounded-[24px] bg-white border border-[#E3E5DE] p-6 flex flex-col gap-2">
          <h2 className="font-display text-xl font-semibold">Mot de passe</h2>
          <p className="text-[#3F5148] text-[15px]">Pour le changer, on vous envoie un lien par e-mail.</p>
          <Link to="/forgot-password" className="mt-2 self-start rounded-full border border-[#C9D3CC] px-5 py-2.5 text-sm font-semibold hover:border-[#084734]">
            Changer mon mot de passe
          </Link>
        </div>
        <div className="rounded-[24px] bg-[#DCE8E0] p-6 flex flex-col gap-2">
          <h2 className="font-display text-xl font-semibold text-[#084734]">Vos données</h2>
          <p className="text-[#1F3329] text-[15px]">
            Vous pouvez demander une copie de vos données ou la suppression de votre compte. Voir la <Link to="/confidentialite" className="underline">politique de confidentialité</Link>.
          </p>
          <a
            href={`mailto:medsquare7822@gmail.com?subject=${encodeURIComponent("Mes données personnelles")}&body=${encodeURIComponent(`Bonjour,\n\nJe souhaite (copie / suppression) de mes données. Mon e-mail de compte : ${user?.email || ""}\n\nMerci`)}`}
            className="mt-2 self-start rounded-full bg-[#084734] text-white px-5 py-2.5 text-sm font-semibold"
          >
            Faire une demande
          </a>
        </div>
      </div>
    </div>
  );
};

export default PatientProfile;
