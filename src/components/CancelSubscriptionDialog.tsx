import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const formatDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString() : null);

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Asks the member to confirm unsubscribing, without leaving the site. */
export function CancelSubscriptionDialog({ open, onOpenChange }: Props) {
  const { session, subscriptionStatus, checkSubscription } = useAuth();
  const { toast } = useToast();
  const [working, setWorking] = useState(false);

  const endDate = formatDate(subscriptionStatus?.subscription_end);
  const alreadyCancelled = subscriptionStatus?.cancel_at_period_end === true;

  const handleConfirm = async () => {
    if (!session) return;
    setWorking(true);
    try {
      const { data, error } = await supabase.functions.invoke("cancel-subscription", {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (error) throw error;
      if (!data?.cancelled) {
        toast({
          title: "No paid subscription found",
          description: "There is no active paid subscription on this account to cancel.",
        });
      } else {
        const until = formatDate(data.access_until);
        toast({
          title: "You've been unsubscribed",
          description: until
            ? `You keep Pro access until ${until} and won't be charged again.`
            : "You won't be charged again.",
        });
      }
      await checkSubscription();
      onOpenChange(false);
    } catch (error) {
      console.error("Error cancelling subscription:", error);
      toast({
        title: "Error",
        description: "We couldn't unsubscribe you. Please try again.",
        variant: "destructive",
      });
    } finally {
      setWorking(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={(next) => !working && onOpenChange(next)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {alreadyCancelled ? "You're already unsubscribed" : "Do you want to unsubscribe?"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {alreadyCancelled
              ? `Your Pro membership won't renew.${endDate ? ` You keep access until ${endDate}.` : ""}`
              : `You'll keep Pro access until ${endDate ?? "the end of your current period"} and won't be charged again.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          {alreadyCancelled ? (
            <AlertDialogCancel>Close</AlertDialogCancel>
          ) : (
            <>
              <AlertDialogCancel disabled={working}>Keep my subscription</AlertDialogCancel>
              <Button variant="destructive" onClick={handleConfirm} disabled={working}>
                {working && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Yes, unsubscribe
              </Button>
            </>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
