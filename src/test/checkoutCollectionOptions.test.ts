import { describe, expect, it } from "vitest";
import { checkoutCollectionOptions } from "../../supabase/functions/create-checkout/collectionOptions";

describe("Card checkout collection preferences", () => {
  it("does not require or collect a phone number", () => {
    expect(checkoutCollectionOptions.phone_number_collection.enabled).toBe(false);
  });

  it("disables Link enrollment without restricting other payment methods", () => {
    expect(checkoutCollectionOptions.wallet_options.link.display).toBe("never");
    expect(checkoutCollectionOptions).not.toHaveProperty("payment_method_types");
  });
});