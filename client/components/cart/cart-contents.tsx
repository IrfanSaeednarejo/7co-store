"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { clearCart, removeCartLine, updateCartLine, type CartLine } from "../../lib/cart-handoff";
import { actionClass, Button, Price, StatusPanel } from "../ui/primitives";
import { TextField } from "../ui/text-field";
import { useCart } from "./cart-context";
import styles from "./cart.module.css";

const secondaryLink = `${actionClass} border border-muted bg-surface text-primary hover:bg-raised`;
const primaryLink = `${actionClass} bg-accent text-canvas hover:bg-accent-hover`;

function CartItem({ line, afterRemove }: { line: CartLine; afterRemove: () => void }) {
  const { listings, closeDrawer } = useCart();
  const listing = listings?.[line.productId];
  const product = listing?.state === "ready" ? listing.data : null;
  const currentName = product?.name ?? line.slug.split("-").join(" ");
  const image = product?.image;
  const changed = !!product && product.pricePaisa !== line.pricePaisa;
  const overLimit = product?.quantityLimit != null && line.quantity > product.quantityLimit;
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  function mutate(action: () => void, message?: string) {
    try {
      action();
      setError("");
      if (message) setFeedback(message);
    } catch {
      setError("Your cart couldn’t be saved on this device. Try again.");
    }
  }

  function changeQuantity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const quantity = Number(new FormData(event.currentTarget).get("quantity"));
    if (
      !product?.available ||
      !Number.isSafeInteger(quantity) ||
      quantity < 1 ||
      (product.quantityLimit !== null && quantity > product.quantityLimit)
    ) {
      setError("Enter a quantity within the available limit.");
      return;
    }
    mutate(() => updateCartLine(line.productId, { quantity }), `Quantity updated to ${quantity}.`);
  }

  return (
    <li className={`${styles.item} border-b border-interactive py-5 first:pt-0`}>
      <div className="flex min-w-0 items-start gap-4">
        <div className="relative aspect-square w-16 shrink-0 overflow-hidden rounded-card bg-raised sm:w-20">
          {image ? (
            <Image src={image.secureUrl} alt="" fill sizes="80px" className="object-cover" />
          ) : null}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <h3 className="font-medium [overflow-wrap:anywhere]">
            {product ? (
              <Link
                href={`/products/${line.slug}`}
                onClick={closeDrawer}
                className="underline-offset-4 hover:underline"
              >
                {currentName}
              </Link>
            ) : (
              currentName
            )}
          </h3>
          <p className="text-sm text-secondary">
            {!listing ? (
              "Checking current price…"
            ) : product ? (
              <>
                <Price paisa={product.pricePaisa} /> each
              </>
            ) : (
              <>
                Last seen: <Price paisa={line.pricePaisa} />
              </>
            )}
          </p>
          {changed && (
            <div className="space-y-2">
              <p className="text-sm text-warning">
                Price changed from <Price paisa={line.pricePaisa} />.
              </p>
              {product.available && (
                <Button
                  variant="secondary"
                  onClick={() =>
                    mutate(
                      () => updateCartLine(line.productId, { pricePaisa: product.pricePaisa }),
                      "Price accepted.",
                    )
                  }
                >
                  Accept new price
                </Button>
              )}
            </div>
          )}
          {listing?.state === "error" && (
            <p className="text-sm text-error">Couldn’t check this watch. Try refreshing prices.</p>
          )}
          {(listing?.state === "missing" || product?.available === false) && (
            <p className="text-sm text-warning">This watch is unavailable.</p>
          )}
          {product?.available && overLimit && (
            <p className="text-sm text-warning">
              Only {product.quantityLimit} available. Update your quantity.
            </p>
          )}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        {product?.available ? (
          <form onSubmit={changeQuantity} className="flex max-w-full flex-wrap items-end gap-2">
            <div className="w-24">
              <TextField
                key={line.quantity}
                name="quantity"
                label="Quantity"
                aria-label={`Quantity for ${currentName}`}
                type="number"
                min={1}
                max={product.quantityLimit ?? undefined}
                step={1}
                defaultValue={line.quantity}
              />
            </div>
            <Button
              type="submit"
              variant="secondary"
              aria-label={`Update quantity for ${currentName}`}
            >
              Update
            </Button>
          </form>
        ) : (
          <p className="pb-3 text-sm text-secondary">Quantity: {line.quantity}</p>
        )}
        <Button
          variant="secondary"
          aria-label={`Remove ${currentName}`}
          onClick={() =>
            mutate(() => {
              removeCartLine(line.productId);
              afterRemove();
            })
          }
        >
          Remove
        </Button>
      </div>
      <p role="status" className="text-sm text-success">
        {feedback}
      </p>
      {error && (
        <p role="alert" className="mt-2 text-sm text-error">
          {error}
        </p>
      )}
    </li>
  );
}

export function CartContents({
  inDrawer = false,
  afterRemove,
}: {
  inDrawer?: boolean;
  afterRemove: () => void;
}) {
  const { lines, storage, listings, deliveryPricing, refresh, closeDrawer } = useCart();
  const [resetError, setResetError] = useState(false);
  if (storage === "loading")
    return (
      <p role="status" className="text-secondary">
        Loading cart…
      </p>
    );
  if (storage === "blocked")
    return (
      <StatusPanel title="Cart storage is unavailable" error>
        Allow this site to use browser storage, then reload the page.
      </StatusPanel>
    );
  if (storage === "invalid")
    return (
      <StatusPanel title="Your saved cart couldn’t be read" error>
        <p className="mb-3">Reset the saved cart to start again.</p>
        <Button
          variant="secondary"
          onClick={() => {
            try {
              clearCart();
              afterRemove();
            } catch {
              setResetError(true);
            }
          }}
        >
          Reset saved cart
        </Button>
        {resetError && (
          <p className="mt-2 text-error">
            Your saved cart couldn’t be reset. Check your browser storage settings.
          </p>
        )}
      </StatusPanel>
    );
  if (!lines.length)
    return (
      <StatusPanel title="Your cart is empty">
        <p className="mb-3">Watches you add will appear here.</p>
        <Link href="/catalog" className={primaryLink} onClick={closeDrawer}>
          Browse watches
        </Link>
      </StatusPanel>
    );

  let subtotal = BigInt(0);
  let excluded = 0;
  let priceChanged = false;
  const SummaryHeading = inDrawer ? "h3" : "h2";
  for (const line of lines) {
    const listing = listings?.[line.productId];
    if (
      listing?.state !== "ready" ||
      !listing.data.available ||
      (listing.data.quantityLimit !== null && line.quantity > listing.data.quantityLimit)
    ) {
      excluded++;
      continue;
    }
    if (listing.data.pricePaisa !== line.pricePaisa) priceChanged = true;
    subtotal += BigInt(listing.data.pricePaisa) * BigInt(line.quantity);
  }

  return (
    <div
      className={
        inDrawer ? "space-y-6" : "grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]"
      }
    >
      <section aria-label="Cart items" aria-busy={!listings}>
        <h2 className="sr-only">Cart items</h2>
        {!listings && (
          <p role="status" className="mb-4 text-sm text-secondary">
            Checking availability and prices…
          </p>
        )}
        <ul>
          {lines.map((line) => (
            <CartItem key={line.productId} line={line} afterRemove={afterRemove} />
          ))}
        </ul>
      </section>
      <section
        aria-label="Cart summary"
        className={`${styles.summary} rounded-card border border-interactive bg-surface p-4 sm:p-5`}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <SummaryHeading className="font-semibold">
            {excluded > 0 && listings ? "Available items subtotal" : "Subtotal"}
          </SummaryHeading>
          <p role="status" className="text-lg">
            <span className="sr-only">Subtotal: </span>
            {listings && excluded < lines.length ? <Price paisa={subtotal} /> : "—"}
          </p>
        </div>
        {listings && excluded > 0 && (
          <p className="mt-2 text-sm text-secondary">
            Items with stock or verification issues are excluded.
          </p>
        )}
        {priceChanged && (
          <p className="mt-2 text-sm text-warning">
            Subtotal reflects current prices. Review the price changes above.
          </p>
        )}
        <div className="mt-3 flex justify-between gap-3 text-sm">
          <span>Delivery within Pakistan</span>
          <span>
            {deliveryPricing.state === "ready" ? (
              deliveryPricing.quote.deliveryFeePaisa === 0 ? (
                "Free"
              ) : (
                <Price paisa={deliveryPricing.quote.deliveryFeePaisa} />
              )
            ) : (
              "—"
            )}
          </span>
        </div>
        {listings &&
          excluded === 0 &&
          !priceChanged &&
          deliveryPricing.state === "ready" &&
          subtotal + BigInt(deliveryPricing.quote.deliveryFeePaisa) <=
            BigInt(Number.MAX_SAFE_INTEGER) && (
            <div className="mt-3 flex justify-between gap-3 border-t border-interactive pt-3 font-semibold">
              <span>Estimated order total</span>
              <Price paisa={subtotal + BigInt(deliveryPricing.quote.deliveryFeePaisa)} />
            </div>
          )}
        {deliveryPricing.state === "error" && (
          <p role="alert" className="mt-3 text-sm text-error">
            Delivery pricing is unavailable. Refresh to try again.
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {inDrawer && (
            <Link href="/cart" className={primaryLink} onClick={closeDrawer}>
              View cart
            </Link>
          )}
          {listings && excluded === 0 && !priceChanged && deliveryPricing.state === "ready" && (
            <Link href="/checkout" className={primaryLink} onClick={closeDrawer}>
              Continue to checkout
            </Link>
          )}
          <Link href="/catalog" className={secondaryLink} onClick={closeDrawer}>
            Continue shopping
          </Link>
          <Button variant="secondary" pending={!listings} onClick={refresh}>
            Refresh prices
          </Button>
        </div>
      </section>
    </div>
  );
}
