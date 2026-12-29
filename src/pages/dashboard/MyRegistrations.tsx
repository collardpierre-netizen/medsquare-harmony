import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format, isPast } from "date-fns";
import { fr } from "date-fns/locale";
import { CalendarDays, Clock, MapPin, XCircle, CheckCircle, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "react-router-dom";
import { CENTRE_ADDRESS, downloadIcs } from "@/lib/ics";
import { useAuth } from "@/contexts/AuthContext";
import SmartDashboardLayout from "@/components/dashboard/SmartDashboardLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";

const MyRegistrations = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [cancelId, setCancelId] = useState<string | null>(null);

  const { data: registrations = [], isLoading } = useQuery({
    queryKey: ["my-registrations", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("activity_registrations")
        .select(`
          id,
          status,
          created_at,
          session_id,
          activity_sessions (
            id,
            start_time,
            end_time,
            max_participants,
            rooms ( name ),
            activities ( title, category, photo_url )
          )
        `)
        .eq("user_id", user.id)
        .eq("status", "registered")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data || [];
    },
    enabled: !!user,
  });

  const cancelMutation = useMutation({
    mutationFn: async (registrationId: string) => {
      // Find session_id before deleting so we can trigger waitlist promotion email
      const reg = registrations.find((r) => r.id === registrationId);
      const sessionId = reg?.session_id;

      const { error } = await supabase
        .from("activity_registrations")
        .update({ status: "cancelled" })
        .eq("id", registrationId)
        .eq("user_id", user!.id);
      if (error) throw error;

      // Trigger waitlist promotion email (best-effort)
      if (sessionId) {
        supabase.functions.invoke("notify-waitlist-promoted", {
          body: { session_id: sessionId },
        }).catch(() => {});
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-registrations"] });
      toast({ title: "Inscription annulée" });
      setCancelId(null);
    },
    onError: () => {
      toast({ variant: "destructive", title: "Erreur", description: "Impossible d'annuler l'inscription." });
      setCancelId(null);
    },
  });

  const upcoming = registrations.filter(
    (r: any) => r.activity_sessions && !isPast(new Date(r.activity_sessions.start_time))
  );
  const past = registrations.filter(
    (r: any) => r.activity_sessions && isPast(new Date(r.activity_sessions.start_time))
  );

  const RegistrationCard = ({ reg, showCancel }: { reg: any; showCancel: boolean }) => {
    const session = reg.activity_sessions;
    if (!session) return null;
    const activity = session.activities;
    const start = new Date(session.start_time);
    const end = new Date(session.end_time);
    const [base, ...lvl] = (activity?.title || "Activité").split(" / ");
    const day = format(start, "EEEE d MMMM", { locale: fr });

    return (
      <div className={`rounded-[22px] bg-white border border-[#E3E5DE] overflow-hidden flex flex-col sm:flex-row ${showCancel ? "" : "opacity-75"}`}>
        {activity?.photo_url && (
          <div className="sm:w-40 h-32 sm:h-auto shrink-0 bg-[#DCE8E0]">
            <img src={activity.photo_url} alt="" className="w-full h-full object-cover" loading="lazy" />
          </div>
        )}
        <div className="flex-1 p-5 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex-1 min-w-0">
            <p className="text-sm text-[#3F5148] first-letter:uppercase">{day}</p>
            <p className="font-display text-xl font-semibold leading-tight mt-0.5">{base}</p>
            {lvl.length > 0 && <p className="text-sm text-[#3F5148]">{lvl.join(" / ")}</p>}
            <p className="text-sm text-[#3F5148] mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {format(start, "HH:mm")} – {format(end, "HH:mm")}
              </span>
              {session.rooms?.name && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {session.rooms.name}
                </span>
              )}
            </p>
          </div>
          {showCancel ? (
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  downloadIcs([{ uid: session.id, start: session.start_time, end: session.end_time, title: `${activity?.title || "Séance"} · MedSquare`, location: CENTRE_ADDRESS }], "medsquare-seance")
                }
                className="rounded-full border border-[#C9D3CC] bg-white px-4 py-2.5 text-sm font-semibold inline-flex items-center gap-1.5 hover:border-[#084734]"
              >
                <CalendarDays className="h-4 w-4" /> Agenda
              </button>
              <button type="button" onClick={() => setCancelId(reg.id)} className="rounded-full px-4 py-2.5 text-sm font-semibold text-[#8A2B1E] hover:bg-[#F3E1DE] inline-flex items-center gap-1.5">
                <XCircle className="h-4 w-4" /> Annuler
              </button>
            </div>
          ) : (
            <span className="rounded-full bg-[#F6F5F0] text-[#3F5148] px-3 py-1 text-xs shrink-0">Passée</span>
          )}
        </div>
      </div>
    );
  };

  return (
    <SmartDashboardLayout>
      <div className="max-w-[880px] space-y-6">
        <div>
          <h1 className="ms-page-title">Mes inscriptions</h1>
          <p className="text-[#3F5148] mt-2">Vos séances à venir, à ajouter à votre agenda ou à annuler si vous ne pouvez plus venir.</p>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : registrations.length === 0 ? (
          <div className="rounded-[24px] bg-white border border-[#E3E5DE] p-8 flex flex-col items-start gap-3">
            <CheckCircle className="h-8 w-8 text-[#7FD6A8]" />
            <p className="font-display text-2xl font-semibold">Aucune inscription pour le moment.</p>
            <p className="text-[#3F5148]">Yoga, pilates, danse, ateliers : choisissez une séance, vous recevez une confirmation et un rappel.</p>
            <Link to="/beta/activites" className="mt-1 rounded-full bg-[#084734] text-white px-5 py-3 font-semibold">
              Voir les cours & ateliers
            </Link>
          </div>
        ) : (
          <Tabs defaultValue="upcoming">
            <TabsList>
              <TabsTrigger value="upcoming">
                À venir ({upcoming.length})
              </TabsTrigger>
              <TabsTrigger value="past">
                Passées ({past.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="upcoming" className="space-y-3 mt-4">
              {upcoming.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  Aucune séance à venir.
                </p>
              ) : (
                upcoming.map((reg: any) => (
                  <RegistrationCard key={reg.id} reg={reg} showCancel />
                ))
              )}
            </TabsContent>

            <TabsContent value="past" className="space-y-3 mt-4">
              {past.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  Aucune séance passée.
                </p>
              ) : (
                past.map((reg: any) => (
                  <RegistrationCard key={reg.id} reg={reg} showCancel={false} />
                ))
              )}
            </TabsContent>
          </Tabs>
        )}
      </div>

      {/* Cancel confirmation */}
      <AlertDialog open={!!cancelId} onOpenChange={(open) => !open && setCancelId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Annuler l'inscription ?</AlertDialogTitle>
            <AlertDialogDescription>
              Votre place sera libérée pour d'autres participants. Cette action est irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Retour</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => cancelId && cancelMutation.mutate(cancelId)}
              disabled={cancelMutation.isPending}
            >
              {cancelMutation.isPending ? "Annulation..." : "Confirmer l'annulation"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SmartDashboardLayout>
  );
};

export default MyRegistrations;
