/** Keep the card form free of phone collection and Link enrollment. */
export const checkoutCollectionOptions = {
  phone_number_collection: { enabled: false },
  wallet_options: { link: { display: "never" as const } },
};