import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CancelSubscriptionDialog } from "./CancelSubscriptionDialog";

const invoke = vi.fn();
const checkSubscription = vi.fn();
let status: Record<string, unknown> = { subscribed: true, product_id: "prod_TQEkp6iEC7tmTK", subscription_end: "2027-03-01T12:00:00Z" };

vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: (...args: unknown[]) => invoke(...args) } } }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ session: { access_token: "token" }, subscriptionStatus: status, checkSubscription }),
}));

afterEach(() => { cleanup(); invoke.mockReset(); checkSubscription.mockReset(); });

describe("Unsubscribe confirmation", () => {
  it("only cancels after the member confirms, and never opens Stripe's portal", async () => {
    invoke.mockResolvedValue({ data: { cancelled: true, access_until: "2027-03-01T12:00:00Z" }, error: null });
    const onOpenChange = vi.fn();
    render(<CancelSubscriptionDialog open onOpenChange={onOpenChange} />);

    expect(screen.getByRole("alertdialog", { name: "Do you want to unsubscribe?" })).toBeInTheDocument();
    expect(invoke).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Yes, unsubscribe" }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(invoke.mock.calls[0][0]).toBe("cancel-subscription");
    expect(checkSubscription).toHaveBeenCalled();
  });

  it("keeps the subscription when the member backs out", () => {
    const onOpenChange = vi.fn();
    render(<CancelSubscriptionDialog open onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Keep my subscription" }));
    expect(invoke).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("offers nothing to cancel once the member has already unsubscribed", () => {
    status = { ...status, cancel_at_period_end: true };
    render(<CancelSubscriptionDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByRole("alertdialog", { name: "You're already unsubscribed" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Yes, unsubscribe" })).not.toBeInTheDocument();
  });
});
