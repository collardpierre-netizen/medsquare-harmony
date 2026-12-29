import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Lock, Mail, UserPlus, Stethoscope, Heart } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

const Login = () => {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [accountType, setAccountType] = useState<"patient" | "practitioner">("patient");
  const [isLoading, setIsLoading] = useState(false);
  const { signIn, signUp } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [roomPhoto, setRoomPhoto] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Espace locataire — MedSquare";
    supabase
      .from("rooms")
      .select("photos, capacity")
      .order("capacity", { ascending: false })
      .limit(1)
      .then(({ data }) => {
        const ph = (data as any[])?.[0]?.photos?.[0];
        if (ph) setRoomPhoto(ph);
      });
  }, []);

  const notifyAdminsByEmail = async (firstName: string, lastName: string, email: string) => {
    try {
      const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
      await fetch(`https://${projectId}.supabase.co/functions/v1/notify-practitioner-signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ first_name: firstName, last_name: lastName, email }),
      });
      // Also notify admin center
      fetch(`https://${projectId}.supabase.co/functions/v1/notify-admin-center`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "practitioner_signup", first_name: firstName, last_name: lastName, email }),
      }).catch(() => {});
    } catch (e) {
      // Non-blocking
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    if (isSignUp) {
      const { error } = await signUp(email, password, {
        first_name: firstName,
        last_name: lastName,
        account_type: accountType,
      });
      if (error) {
        const msg = error.message?.toLowerCase().includes("already registered")
          ? "Un compte existe déjà avec cet email. Essayez de vous connecter ou utilisez \"Mot de passe oublié\" pour réinitialiser votre mot de passe."
          : error.message;
        toast({
          variant: "destructive",
          title: "Erreur d'inscription",
          description: msg,
        });
      } else {
        if (accountType === "practitioner") {
          notifyAdminsByEmail(firstName, lastName, email);
        }
        toast({
          title: "Inscription réussie !",
          description: accountType === "practitioner"
            ? "Vérifiez votre email. Votre compte professionnel sera activé après validation par l'administration."
            : "Vérifiez votre email pour confirmer votre compte.",
        });
        setIsSignUp(false);
      }
    } else {
      const { error } = await signIn(email, password);
      if (error) {
        toast({
          variant: "destructive",
          title: "Erreur de connexion",
          description: /invalid login credentials/i.test(error.message)
            ? "E-mail ou mot de passe incorrect."
            : /email not confirmed/i.test(error.message)
              ? "Votre adresse e-mail n'est pas encore confirmée. Vérifiez votre boîte mail."
              : error.message,
        });
      } else {
        navigate("/dashboard");
      }
    }

    setIsLoading(false);
  };

  return (
    <div className="min-h-screen bg-[#F6F5F0] text-[#0B1F17] grid lg:grid-cols-2">
      <aside className="relative hidden lg:flex flex-col justify-between bg-[#052E21] text-white p-12 overflow-hidden">
        {roomPhoto && <img src={roomPhoto} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />}
        <div className="absolute inset-0 bg-gradient-to-b from-[#052E21]/40 via-[#052E21]/70 to-[#052E21]" />
        <Link to="/beta" className="relative">
          <img src="/logo-medsquare-white.png" alt="MedSquare" className="h-10 w-auto max-w-none object-contain" />
        </Link>
        <div className="relative flex flex-col gap-5 max-w-[480px]">
          <p className="text-xs font-semibold tracking-[0.08em] uppercase text-[#7FD6A8]">Espace locataire</p>
          <h1 className="font-display text-5xl font-semibold leading-[0.95] tracking-[-0.04em]">
            Vos salles, vos patients, vos cours. Au même endroit.
          </h1>
          <ul className="flex flex-col gap-2.5 text-[#C9DDD2]">
            <li>Réservez une salle en quelques clics, le prix s’affiche tout de suite.</li>
            <li>Retrouvez les demandes de patients reçues via votre fiche.</li>
            <li>Suivez les inscrits à vos cours et ateliers.</li>
          </ul>
        </div>
        <p className="relative text-sm text-[#A9C9B8]">MedSquare SRL · 25 rue de la Procession, 7822 Meslin-l’Évêque</p>
      </aside>

      <main className="flex flex-col">
        <div className="flex items-center justify-between px-6 md:px-10 h-20">
          <Link to="/beta" className="lg:hidden">
            <img src="/logo-medsquare-tight.png" alt="MedSquare" className="h-8 w-auto max-w-none object-contain" />
          </Link>
          <Link to="/beta" className="ml-auto text-sm text-[#3F5148] hover:text-[#084734]">
            ← Retour au site
          </Link>
        </div>
        <div className="flex-1 flex items-center justify-center px-6 pb-16">
          <div className="w-full max-w-[420px]">
            <h2 className="font-display text-4xl font-semibold tracking-[-0.03em] text-[#084734]">
              {isSignUp ? "Créer un compte" : "Bon retour."}
            </h2>
            <p className="text-[#3F5148] mt-2 mb-8">
              {isSignUp ? "Inscrivez-vous pour accéder à votre espace." : "Connectez-vous pour accéder à votre tableau de bord."}
            </p>
            <div className="[&_input]:h-12 [&_input]:rounded-xl [&_input]:bg-white [&_button[type=submit]]:h-12 [&_button[type=submit]]:rounded-full [&_button[type=submit]]:text-[15px] [&_button[type=submit]]:font-semibold">
              <form onSubmit={handleSubmit} className="space-y-5">
                {isSignUp && (
                  <>
                    <div>
                      <Label className="mb-3 block">Je suis</Label>
                      <RadioGroup
                        value={accountType}
                        onValueChange={(v) => setAccountType(v as "patient" | "practitioner")}
                        className="grid grid-cols-2 gap-3"
                      >
                        <label
                          htmlFor="type-patient"
                          className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                            accountType === "patient"
                              ? "border-primary bg-primary/5"
                              : "border-border hover:border-muted-foreground/30"
                          }`}
                        >
                          <RadioGroupItem value="patient" id="type-patient" className="sr-only" />
                          <Heart className="h-6 w-6 text-primary" />
                          <span className="text-sm font-medium">Patient</span>
                        </label>
                        <label
                          htmlFor="type-practitioner"
                          className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                            accountType === "practitioner"
                              ? "border-primary bg-primary/5"
                              : "border-border hover:border-muted-foreground/30"
                          }`}
                        >
                          <RadioGroupItem value="practitioner" id="type-practitioner" className="sr-only" />
                          <Stethoscope className="h-6 w-6 text-primary" />
                          <span className="text-sm font-medium">Professionnel</span>
                        </label>
                      </RadioGroup>
                      {accountType === "practitioner" && (
                        <p className="text-xs text-muted-foreground mt-2">
                          Votre compte sera activé après validation par l'administration.
                        </p>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label htmlFor="firstName">Prénom</Label>
                        <Input
                          id="firstName"
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          placeholder="Prénom"
                          required
                          className="mt-1.5"
                        />
                      </div>
                      <div>
                        <Label htmlFor="lastName">Nom</Label>
                        <Input
                          id="lastName"
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                          placeholder="Nom"
                          required
                          className="mt-1.5"
                        />
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <Label htmlFor="email">Adresse email</Label>
                  <div className="relative mt-1.5">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="votre@email.com"
                      className="pl-10"
                      required
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="password">Mot de passe</Label>
                  <div className="relative mt-1.5">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="pl-10"
                      required
                      minLength={6}
                    />
                  </div>
                </div>

                <Button type="submit" className="w-full" size="lg" disabled={isLoading}>
                  {isLoading
                    ? "Chargement..."
                    : isSignUp
                    ? "S'inscrire"
                    : "Se connecter"}
                </Button>
                {isSignUp && (
                  <p className="text-xs text-[#3F5148] leading-relaxed">
                    En créant un compte, vous acceptez les <Link to="/mentions-legales" className="underline">conditions d’utilisation</Link> et la{" "}
                    <Link to="/confidentialite" className="underline">politique de confidentialité</Link>.
                  </p>
                )}
              </form>

              {!isSignUp && (
                <div className="mt-3 text-center">
                  <Link
                    to="/forgot-password"
                    className="text-muted-foreground text-sm hover:text-primary transition-colors"
                  >
                    Mot de passe oublié ?
                  </Link>
                </div>
              )}

              <div className="mt-4 text-center">
                <button
                  type="button"
                  onClick={() => setIsSignUp(!isSignUp)}
                  className="text-primary text-sm hover:underline"
                >
                  {isSignUp
                    ? "Déjà un compte ? Se connecter"
                    : "Pas encore de compte ? S'inscrire"}
                </button>
              </div>

            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Login;
