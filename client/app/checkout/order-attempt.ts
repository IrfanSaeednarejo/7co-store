const storageKey = "sevenco.checkout.attempt.v1";
export type Attempt = { cart: string; key: string; deliveryFeePaisa: number; deliveryPolicyRevision: number };

export function getAttempt(cart: string, quote: { deliveryFeePaisa: number; revision: number }, current?: Attempt): Attempt {
  if (current?.cart === cart) return current;
  try {
    const saved = JSON.parse(
      sessionStorage.getItem(storageKey) ?? "null",
    ) as Partial<Attempt> | null;
    if (saved?.cart === cart && typeof saved.key === "string" && Number.isSafeInteger(saved.deliveryFeePaisa) && Number.isSafeInteger(saved.deliveryPolicyRevision)) return saved as Attempt;
  } catch {
    // The in-memory attempt still protects retries if session storage is unavailable.
  }
  const attempt = { cart, key: crypto.randomUUID(), deliveryFeePaisa: quote.deliveryFeePaisa, deliveryPolicyRevision: quote.revision };
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(attempt));
  } catch {
    /* Keep the in-memory attempt. */
  }
  return attempt;
}

export function forgetAttempt() {
  try {
    sessionStorage.removeItem(storageKey);
  } catch {
    /* Browser storage may be unavailable. */
  }
}
