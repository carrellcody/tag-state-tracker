import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Subscription from "./Subscription";
import { STRIPE_PUBLISHABLE_KEY } from "@/utils/stripeConfig";
import { SUBSCRIPTION_TIERS } from "@/utils/subscriptionTiers";

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke } },
}));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    user: { id: "test-member" },
    session: { access_token: "test-token" },
    subscriptionStatus: { subscribed: false },
    checkSubscription: vi.fn(),
  }),
}));
vi.mock("@/components/EmbeddedProCheckout", () => ({
  EmbeddedProCheckout: ({ clientSecret }: { clientSecret: string }) => (
    <div role="region" aria-label="Inline payment form">{clientSecret}</div>
  ),
}));

afterEach(() => { cleanup(); invoke.mockReset(); });

describe("Inline Pro checkout", () => {
  it("requests embedded checkout with the existing price and shows it on the subscription page", async () => {
    expect(STRIPE_PUBLISHABLE_KEY).toMatch(/^pk_live_/);
    invoke.mockResolvedValue({ data: { client_secret: "test-checkout-session" }, error: null });
    render(<MemoryRouter><Subscription /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: /^Subscribe Now$/ }));
    expect(await screen.findByRole("region", { name: "Inline payment form" })).toHaveTextContent("test-checkout-session");
    expect(invoke).toHaveBeenCalledWith("create-checkout", {
      body: { price_id: SUBSCRIPTION_TIERS.pro.price_id, embedded: true },
      headers: { Authorization: "Bearer test-token" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Back to plans$/ }));
    expect(screen.getByRole("button", { name: /^Subscribe Now$/ })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Inline payment form" })).not.toBeInTheDocument();
  });
});