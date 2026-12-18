"use client";

import { useState, type FormEvent } from "react";
import { Button } from "../../../components/ui/primitives";
import { TextField } from "../../../components/ui/text-field";
import { saveCartSelection } from "../../../lib/cart-handoff";
import { useCart } from "../../../components/cart/cart-context";

export function Purchase({
  id,
  slug,
  pricePaisa,
  quantityLimit,
  available,
}: {
  id: string;
  slug: string;
  pricePaisa: number;
  quantityLimit: number | null;
  available: boolean;
}) {
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const { openDrawer } = useCart();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback("");
    setError("");
    const quantity = Number(new FormData(event.currentTarget).get("quantity"));
    if (
      !available ||
      !Number.isSafeInteger(quantity) ||
      quantity < 1 ||
      (quantityLimit !== null && quantity > quantityLimit)
    ) {
      setError("Enter a quantity within the available limit.");
      return;
    }
    try {
      if (!saveCartSelection({ productId: id, slug, pricePaisa, quantity }, quantityLimit)) {
        setError("This quantity plus what you’ve already added exceeds available stock.");
        return;
      }
      const message = `Added ${quantity} ${quantity === 1 ? "watch" : "watches"} to your cart.`;
      setFeedback(message);
      const submitter = (event.nativeEvent as SubmitEvent).submitter;
      openDrawer(submitter instanceof HTMLElement ? submitter : undefined, message);
    } catch {
      setError(
        "Your cart couldn’t be saved on this device. Check your browser storage settings and try again.",
      );
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-28">
          <TextField
            label="Quantity"
            name="quantity"
            type="number"
            min={1}
            step={1}
            max={quantityLimit ?? undefined}
            defaultValue={1}
            disabled={!available}
          />
        </div>
        <Button type="submit" className="flex-1" disabled={!available}>
          {available ? "Add to cart" : "Unavailable"}
        </Button>
      </div>
      <p role="status" className="text-sm text-success">
        {feedback}
      </p>
      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
    </form>
  );
}
