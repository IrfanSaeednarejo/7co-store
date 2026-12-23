"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  ApiErrorSchema,
  CreateOrderRequestSchema,
  OrderContactSchema,
  OrderCreatedResponseSchema,
  OrderDeliverySchema,
  type DeliveryQuote,
} from "@sevenco/shared";
import { useCart } from "../../components/cart/cart-context";
import { actionClass, Button, Container, Price, StatusPanel } from "../../components/ui/primitives";
import { TextField } from "../../components/ui/text-field";
import { removeSubmittedCartLines } from "../../lib/cart-handoff";
import { forgetAttempt, getAttempt, type Attempt } from "./order-attempt";
import styles from "./checkout.module.css";

const contactFields = [
  {
    key: "fullName",
    label: "Full name",
    autoComplete: "name",
    required: true,
    limit: 120,
    type: "text",
  },
  {
    key: "email",
    label: "Email address",
    autoComplete: "email",
    required: true,
    limit: 254,
    type: "email",
  },
  {
    key: "phone",
    label: "Phone number",
    autoComplete: "tel",
    required: true,
    limit: 40,
    type: "tel",
  },
] as const;
const deliveryFields = [
  {
    key: "addressLine1",
    label: "Street address",
    autoComplete: "shipping address-line1",
    required: true,
    limit: 180,
  },
  {
    key: "addressLine2",
    label: "Apartment, suite or landmark",
    autoComplete: "shipping address-line2",
    required: false,
    limit: 180,
  },
  {
    key: "city",
    label: "City",
    autoComplete: "shipping address-level2",
    required: true,
    limit: 100,
  },
  {
    key: "region",
    label: "Province or region",
    autoComplete: "shipping address-level1",
    required: false,
    limit: 100,
  },
  {
    key: "postalCode",
    label: "Postal code",
    autoComplete: "shipping postal-code",
    required: false,
    limit: 25,
  },
  {
    key: "country",
    label: "Country",
    autoComplete: "shipping country-name",
    required: true,
    limit: 100,
  },
] as const;
const cartLink = `${actionClass} border border-muted bg-surface text-primary hover:bg-raised`;
const conflictCodes = new Set(["ITEM_UNAVAILABLE", "PRICE_CHANGED"]);

export function Checkout() {
  const router = useRouter();
  const { lines, storage, listings, deliveryPricing, refresh } = useCart();
  const attempt = useRef<Attempt>(undefined);
  const locked = useRef(false);
  const completed = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const alert = useRef<HTMLDivElement>(null);
  const noteId = useId();
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [validationSubmitted, setValidationSubmitted] = useState(false);
  const [failure, setFailure] = useState("");
  const [priorAttempt, setPriorAttempt] = useState(false);
  const [needsCart, setNeedsCart] = useState(false);
  const [changedQuote, setChangedQuote] = useState<DeliveryQuote>();
  const [acknowledgedQuote, setAcknowledgedQuote] = useState<DeliveryQuote>();
  const quote =
    changedQuote ??
    acknowledgedQuote ??
    (deliveryPricing.state === "ready" ? deliveryPricing.quote : undefined);

  useEffect(() => {
    if (storage === "ready" && !lines.length && !pending && !completed.current)
      router.replace("/cart?checkout=empty");
  }, [lines.length, pending, router, storage]);

  const review = lines.map((line) => {
    const listing = listings?.[line.productId];
    return { line, product: listing?.state === "ready" ? listing.data : null };
  });
  const invalidCart =
    !!listings &&
    review.some(
      ({ line, product }) =>
        !product ||
        !product.available ||
        product.pricePaisa !== line.pricePaisa ||
        (product.quantityLimit !== null && line.quantity > product.quantityLimit),
    );
  const subtotal = review.reduce(
    (sum, { line, product }) =>
      sum + BigInt(product?.pricePaisa ?? line.pricePaisa) * BigInt(line.quantity),
    BigInt(0),
  );
  const visibleFailure =
    failure ||
    (validationSubmitted && Object.keys(errors).length ? "Check the highlighted details." : "");

  function focusFailure(fields: Record<string, string>) {
    requestAnimationFrame(() => {
      const first = Object.keys(fields).find(
        (key) => formRef.current?.elements.namedItem(key) instanceof HTMLElement,
      );
      const input = first && formRef.current?.elements.namedItem(first);
      if (input instanceof HTMLElement) input.focus();
      else alert.current?.focus();
    });
  }

  function updateField(name: string, value: string) {
    setErrors((previous) => {
      const next = { ...previous };
      if (value) next[name] = value;
      else delete next[name];
      return next;
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      locked.current ||
      !listings ||
      invalidCart ||
      needsCart ||
      changedQuote ||
      !quote ||
      !lines.length ||
      lines.length > 50
    )
      return;
    const form = new FormData(event.currentTarget);
    const read = (name: string) => String(form.get(name) ?? "");
    const values = {
      customer: Object.fromEntries(contactFields.map(({ key }) => [key, read(`customer.${key}`)])),
      delivery: Object.fromEntries(deliveryFields.map(({ key }) => [key, read(`delivery.${key}`)])),
      customerNote: read("customerNote"),
      items: lines.map(({ productId, quantity, pricePaisa }) => ({
        productId,
        quantity,
        expectedPricePaisa: pricePaisa,
      })),
    };
    setFailure("");
    setPriorAttempt(false);
    const cart = JSON.stringify(
      [...values.items].sort((a, b) => a.productId.localeCompare(b.productId)),
    );
    let active: Attempt;
    try {
      active = getAttempt(cart, quote, attempt.current);
    } catch {
      setFailure("A secure connection is needed to submit your order request.");
      focusFailure({});
      return;
    }
    attempt.current = active;
    const parsed = CreateOrderRequestSchema.safeParse({
      ...values,
      idempotencyKey: active.key,
      expectedDeliveryFeePaisa: active.deliveryFeePaisa,
      expectedDeliveryPolicyRevision: active.deliveryPolicyRevision,
    });
    if (!parsed.success) {
      const fields = Object.fromEntries(
        parsed.error.issues.map((issue) => [issue.path.join("."), issue.message]),
      );
      setErrors(fields);
      setValidationSubmitted(true);
      focusFailure(fields);
      return;
    }
    setErrors({});
    setValidationSubmitted(false);
    locked.current = true;
    setPending(true);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
        signal: AbortSignal.timeout(20000),
      });
      const result: unknown = await response.json();
      if (response.ok) {
        const { data } = OrderCreatedResponseSchema.parse(result);
        completed.current = true;
        forgetAttempt();
        try {
          removeSubmittedCartLines(lines);
        } catch {
          /* A saved request remains valid if local storage fails. */
        }
        router.replace(`/order-confirmation/${data.reference}`);
        return;
      }
      const { error } = ApiErrorSchema.parse(result);
      if (error.code === "DELIVERY_PRICE_CHANGED" && error.currentPricing) {
        setChangedQuote(error.currentPricing);
        setFailure(error.message);
        refresh();
        focusFailure({});
        return;
      }
      const fields = Object.fromEntries(
        Object.entries(error.fieldErrors ?? {}).map(([name, messages]) => [
          name,
          messages[0] ?? "Check this field.",
        ]),
      );
      setErrors(fields);
      const fieldValidation =
        error.code === "INVALID_ORDER" &&
        Object.keys(fields).some(
          (name) => formRef.current?.elements.namedItem(name) instanceof HTMLElement,
        );
      setValidationSubmitted(fieldValidation);
      setFailure(fieldValidation ? "" : error.message);
      setPriorAttempt(error.code === "ORDER_ATTEMPT_CONFLICT");
      if (conflictCodes.has(error.code)) {
        setNeedsCart(true);
        refresh();
      }
      focusFailure(fields);
    } catch {
      setFailure("Couldn’t confirm the submission. Try again with the same details.");
      focusFailure({});
    } finally {
      if (!completed.current) {
        locked.current = false;
        setPending(false);
      }
    }
  }

  return (
    <main className={styles.checkout}>
      <Container>
        <nav
          aria-label="Breadcrumb"
          className={styles.breadcrumb}
        >
          <Link href="/cart" className="inline-flex min-h-11 items-center hover:underline">
            Cart
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Checkout</span>
        </nav>
        <h1 className={styles.title}>Checkout</h1>
        <p className={styles.intro}>
          Send an order request. Sevenco Store will contact you to confirm availability and delivery
          details. No payment is taken online.
        </p>
        {storage === "ready" && !lines.length ? (
          <p role="status" className="text-secondary">
            {pending ? "Finishing your order request…" : "Returning to your cart…"}
          </p>
        ) : storage === "blocked" || storage === "invalid" ? (
          <StatusPanel title="Your cart couldn’t be read" error>
            <Link className={cartLink} href="/cart">
              Return to cart
            </Link>
          </StatusPanel>
        ) : (
          <form
            ref={formRef}
            onSubmit={submit}
            method="post"
            noValidate
            className={`${styles.form} grid max-w-6xl items-start gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]`}
          >
            <div className="min-w-0 space-y-7">
              {visibleFailure && (
                <div ref={alert} tabIndex={-1}>
                  <StatusPanel title={visibleFailure} error>
                    {needsCart && (
                      <Link href="/cart" className={cartLink}>
                        Review cart
                      </Link>
                    )}
                    {priorAttempt && (
                      <>
                        <p className="my-2">
                          Retry with the original details to retrieve its receipt. Start a separate
                          request only if you intend to submit another order.
                        </p>
                        <Button
                          variant="secondary"
                          onClick={() => {
                            forgetAttempt();
                            attempt.current = undefined;
                            setPriorAttempt(false);
                            setFailure("");
                          }}
                        >
                          Start a separate request
                        </Button>
                      </>
                    )}
                  </StatusPanel>
                </div>
              )}
              <fieldset disabled={pending} className="space-y-4">
                <legend className="mb-3 text-lg font-semibold">Contact details</legend>
                {contactFields.map(({ key, label, type, limit, ...props }) => (
                  <TextField
                    key={key}
                    {...props}
                    label={label}
                    name={`customer.${key}`}
                    type={type}
                    maxLength={limit}
                    error={errors[`customer.${key}`]}
                    onBlur={(event) => {
                      const parsed = OrderContactSchema.shape[key].safeParse(event.target.value);
                      window.setTimeout(
                        () =>
                          updateField(
                            `customer.${key}`,
                            parsed.success ? "" : (parsed.error.issues[0]?.message ?? ""),
                          ),
                        0,
                      );
                    }}
                  />
                ))}
              </fieldset>
              <fieldset disabled={pending} className="space-y-4">
                <legend className="mb-3 text-lg font-semibold">Delivery address</legend>
                {deliveryFields
                  .filter(({ key }) => key !== "country")
                  .map(({ key, label, limit, ...props }) => (
                    <TextField
                      key={key}
                      {...props}
                      label={label}
                      name={`delivery.${key}`}
                      maxLength={limit}
                      error={errors[`delivery.${key}`]}
                      onBlur={(event) => {
                        const parsed = OrderDeliverySchema.shape[key].safeParse(event.target.value);
                        window.setTimeout(
                          () =>
                            updateField(
                              `delivery.${key}`,
                              parsed.success ? "" : (parsed.error.issues[0]?.message ?? ""),
                            ),
                          0,
                        );
                      }}
                    />
                  ))}
                <div>
                  <label htmlFor="delivery-country" className="block text-sm font-medium">
                    Country
                  </label>
                  <select
                    id="delivery-country"
                    name="delivery.country"
                    defaultValue="Pakistan"
                    className="mt-1 min-h-11 w-full rounded-control border border-muted bg-surface px-3 text-primary"
                  >
                    <option value="Pakistan">Pakistan</option>
                  </select>
                  <p className="mt-1 text-sm text-secondary">
                    Delivery is available within Pakistan only.
                  </p>
                </div>
              </fieldset>
              <div className="space-y-2">
                <label htmlFor={noteId} className="block text-sm font-medium">
                  Order note (optional)
                </label>
                <textarea
                  id={noteId}
                  name="customerNote"
                  maxLength={500}
                  rows={3}
                  disabled={pending}
                  aria-invalid={!!errors.customerNote}
                  aria-describedby={errors.customerNote ? `${noteId}-error` : undefined}
                  className="w-full rounded-control border border-muted bg-surface p-3 text-primary"
                />
                {errors.customerNote && (
                  <p id={`${noteId}-error`} className="text-sm text-error">
                    {errors.customerNote}
                  </p>
                )}
              </div>
            </div>
            <section
              aria-labelledby="checkout-summary"
              className={`${styles.summary} min-w-0 rounded-card border border-interactive bg-surface p-4 sm:p-5`}
            >
              <h2 id="checkout-summary" className="mb-4 text-lg font-semibold">
                Order summary
              </h2>
              {!listings && (
                <p role="status" className="mb-3 text-sm text-secondary">
                  Checking current prices and availability…
                </p>
              )}
              <ul className="divide-y divide-interactive">
                {review.map(({ line, product }) => (
                  <li
                    key={line.productId}
                    className="flex flex-wrap justify-between gap-x-3 gap-y-1 py-3 text-sm"
                  >
                    <span className="[overflow-wrap:anywhere]">
                      {product?.name ?? line.slug.split("-").join(" ")} × {line.quantity}
                    </span>
                    <Price
                      paisa={BigInt(product?.pricePaisa ?? line.pricePaisa) * BigInt(line.quantity)}
                    />
                  </li>
                ))}
              </ul>
              <div className="my-4 flex flex-wrap justify-between gap-2 border-t border-interactive pt-4 font-semibold">
                <span>Merchandise subtotal</span>
                {listings && !invalidCart ? <Price paisa={subtotal} /> : "—"}
              </div>
              {quote ? (
                <>
                  <div className="mb-2 flex justify-between gap-3">
                    <span>Delivery within Pakistan</span>
                    <span>
                      {quote.deliveryFeePaisa === 0 ? (
                        "Free"
                      ) : (
                        <Price paisa={quote.deliveryFeePaisa} />
                      )}
                    </span>
                  </div>
                  <p className="mb-3 text-sm text-secondary">
                    Product prices include tax. No separate tax is added.
                  </p>
                  {listings &&
                    !invalidCart &&
                    subtotal + BigInt(quote.deliveryFeePaisa) <=
                      BigInt(Number.MAX_SAFE_INTEGER) && (
                      <div className="mb-4 flex justify-between gap-3 border-t border-interactive pt-3 font-semibold">
                        <span>Order total</span>
                        <Price paisa={subtotal + BigInt(quote.deliveryFeePaisa)} />
                      </div>
                    )}
                </>
              ) : (
                <div className="mb-4">
                  <StatusPanel title="Delivery pricing is unavailable" error>
                    <Button type="button" variant="secondary" onClick={refresh}>
                      Retry pricing
                    </Button>
                  </StatusPanel>
                </div>
              )}
              {changedQuote && (
                <div className="mb-4">
                  <StatusPanel title="Delivery charge changed" error>
                    <p className="mb-2">
                      New delivery charge: <Price paisa={changedQuote.deliveryFeePaisa} />. Review
                      the updated total before submitting.
                    </p>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => {
                        forgetAttempt();
                        attempt.current = undefined;
                        setAcknowledgedQuote(changedQuote);
                        setChangedQuote(undefined);
                        setFailure("");
                      }}
                    >
                      Accept updated delivery charge
                    </Button>
                  </StatusPanel>
                </div>
              )}
              {(invalidCart || lines.length > 50) && (
                <div className="mb-4">
                  <StatusPanel
                    title={
                      lines.length > 50
                        ? "Submit up to 50 different watches per request"
                        : "Review your cart before submitting"
                    }
                    error
                  >
                    <Link href="/cart" className={cartLink}>
                      Return to cart
                    </Link>
                  </StatusPanel>
                </div>
              )}
              <Button
                type="submit"
                pending={pending}
                disabled={
                  !listings ||
                  invalidCart ||
                  needsCart ||
                  !quote ||
                  !!changedQuote ||
                  lines.length > 50
                }
                className="w-full"
              >
                {pending ? "Submitting request…" : "Submit order request"}
              </Button>
              <p className="mt-3 text-sm text-secondary">
                Your contact and delivery details are used to process this request.
              </p>
            </section>
          </form>
        )}
      </Container>
    </main>
  );
}
