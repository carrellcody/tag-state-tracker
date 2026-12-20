import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';
import { SUBSCRIPTION_TIERS } from '@/utils/subscriptionTiers';
import { STRIPE_PUBLISHABLE_KEY } from '@/utils/stripeConfig';
import { EmbeddedProCheckout } from '@/components/EmbeddedProCheckout';
import { CancelSubscriptionDialog } from '@/components/CancelSubscriptionDialog';

export default function Subscription() {
  const { user, session, subscriptionStatus, checkSubscription } = useAuth();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  // Set once a payment form has been prepared; the form then replaces the plan cards.
  const [checkoutSecret, setCheckoutSecret] = useState<string | null>(null);
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get('session_id');
    const success = params.get('success');

    if (success === 'true' && sessionId && session) {
      syncAfterCheckout(sessionId);
      // Clean up URL
      window.history.replaceState({}, '', '/subscription');
    }
  }, [session]);

  const syncAfterCheckout = async (sessionId: string) => {
    try {
      // This now also syncs stripe_customer_id based on client_reference_id
      await supabase.functions.invoke('update-promo-code', {
        body: { session_id: sessionId },
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
      });
      // Force subscription check to update UI
      await checkSubscription();
      toast({
        title: "Subscription activated!",
        description: "Your Pro subscription is now active.",
      });
    } catch (error) {
      console.error('Error syncing after checkout:', error);
      toast({
        title: "Payment successful",
        description: "Your subscription may take a moment to activate.",
      });
    }
  };

  const handleCheckout = async () => {
    if (!session) {
      toast({
        title: 'Authentication Required',
        description: 'Please sign in to subscribe.',
        variant: 'destructive',
      });
      navigate('/auth');
      return;
    }

    // Without a publishable key the payment form can't load here, so use Stripe's hosted page.
    const embedded = Boolean(STRIPE_PUBLISHABLE_KEY);
    setCheckoutLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('create-checkout', {
        body: { price_id: SUBSCRIPTION_TIERS.pro.price_id, embedded },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (error) throw error;

      if (embedded && data?.client_secret) {
        setCheckoutSecret(data.client_secret);
      } else if (data?.url) {
        window.location.href = data.url;
      } else {
        throw new Error('Checkout could not be started');
      }
    } catch (error) {
      console.error('Error creating checkout:', error);
      toast({
        title: "Error",
        description: "Failed to start checkout. Please try again.",
        variant: "destructive",
      });
    } finally {
      setCheckoutLoading(false);
    }
  };

  const handleManageSubscription = () => {
    if (!session) return;
    setCancelOpen(true);
  };

  const getUserTier = () => {
    if (subscriptionStatus === null) return 'loading';
    if (!subscriptionStatus?.subscribed) return 'free';
    const productId = subscriptionStatus.product_id;
    return Object.entries(SUBSCRIPTION_TIERS).find(([_, tier]) => tier.product_id === productId)?.[0] || 'free';
  };

  const currentTier = getUserTier() as 'pro' | 'free' | 'loading';

  if (!user) {
    return (
      <div className="container mx-auto py-8 px-4">
        <Card>
          <CardHeader>
            <CardTitle>Sign in Required</CardTitle>
            <CardDescription>Please sign in to manage your subscription</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => navigate('/auth')}>Sign In</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-6 sm:py-8 px-2 sm:px-4">
      <div className="max-w-4xl mx-auto space-y-4 sm:space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">Subscription Plans</h1>
          <p className="text-sm sm:text-base text-muted-foreground mt-2">
            Choose the plan that works best for you
          </p>
        </div>

        {checkoutSecret ? (
          <Card className="max-w-3xl mx-auto">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>Start your Pro membership</CardTitle>
                <Button variant="outline" size="sm" onClick={() => setCheckoutSecret(null)}>
                  Back to plans
                </Button>
              </div>
              <CardDescription>
                30 day free trial for new members, then {SUBSCRIPTION_TIERS.pro.price}. Cancel anytime.
              </CardDescription>
            </CardHeader>
            <CardContent className="px-0 sm:px-6">
              <EmbeddedProCheckout clientSecret={checkoutSecret} />
            </CardContent>
          </Card>
        ) : (
        <div className="grid md:grid-cols-2 gap-4 sm:gap-6 max-w-3xl mx-auto">
          {/* Free Plan */}
          <Card className={currentTier === 'free' ? "border-primary" : ""}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>{SUBSCRIPTION_TIERS.free.name}</CardTitle>
                {currentTier === 'loading' ? (
                  <Badge variant="outline">Checking...</Badge>
                ) : currentTier === 'free' && <Badge>Your Plan</Badge>}
              </div>
              <CardDescription>Basic access to pronghorn data</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="text-3xl font-bold">{SUBSCRIPTION_TIERS.free.price}</div>
              <ul className="space-y-2">
                {SUBSCRIPTION_TIERS.free.features.map((feature) => (
                  <li key={feature} className="flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-green-600" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
              
              {currentTier === 'free' && (
                <Button variant="outline" className="w-full" disabled>
                  Current Plan
                </Button>
              )}
            </CardContent>
          </Card>

          {/* Pro Plan */}
          <Card className={currentTier === 'pro' ? "border-primary" : ""}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>{SUBSCRIPTION_TIERS.pro.name}</CardTitle>
                {currentTier === 'loading' ? (
                  <Badge variant="outline">Checking...</Badge>
                ) : currentTier === 'pro' && <Badge>Your Plan</Badge>}
              </div>
              <CardDescription>Complete hunting data access and leftover tag alerts</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="text-3xl font-bold">30 Day Free Trial</div>
                <div className="text-lg font-semibold text-muted-foreground mt-1">Then only {SUBSCRIPTION_TIERS.pro.price}</div>
              </div>
              <ul className="space-y-2">
                {SUBSCRIPTION_TIERS.pro.features.map((feature) => (
                  <li key={feature} className="flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-green-600" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
              
              {currentTier === 'loading' ? (
                <Button disabled className="w-full">
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Checking subscription...
                </Button>
              ) : currentTier === 'pro' ? (
                <Button 
                  onClick={handleManageSubscription}
                  className="w-full"
                >
                  Manage Subscription
                </Button>
              ) : (
                <Button 
                  onClick={handleCheckout}
                  disabled={checkoutLoading}
                  className="w-full"
                >
                  {checkoutLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Subscribe Now
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Subscription Status</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">
                  Current Plan: <Badge variant={currentTier === 'pro' ? "default" : "secondary"}>
                    {currentTier === 'loading' ? 'Checking...' : SUBSCRIPTION_TIERS[currentTier].name}
                  </Badge>
                </p>
              </div>
              <Button onClick={checkSubscription} variant="outline" size="sm">
                Refresh Status
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
      <CancelSubscriptionDialog open={cancelOpen} onOpenChange={setCancelOpen} />
    </div>
  );
}
