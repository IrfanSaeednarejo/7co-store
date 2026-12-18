import Link from "next/link";
import { orderStatusLabels, type OrderStatus } from "@sevenco/shared";
import { actionClass, Container, StatusPanel } from "../ui/primitives";
import { RetryAdmin } from "./retry";

export const adminLink = `${actionClass} border border-muted bg-surface text-primary hover:bg-raised`;

const tones: Record<OrderStatus, string> = {
  new: "border-accent text-accent",
  reviewed: "border-muted text-primary",
  confirmed: "border-success text-success",
  fulfilled: "border-success text-success",
  cancelled: "border-muted text-secondary",
};

export function OrderStatus({ status }: { status: OrderStatus }) {
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${tones[status]}`}
    >
      {orderStatusLabels[status]}
    </span>
  );
}

export function AdminUnavailable({ destination }: { destination: string }) {
  return (
    <main className="py-10">
      <Container>
        <h1 className="mb-5 font-serif text-2xl">Staff workspace</h1>
        <StatusPanel title="Couldn’t verify your staff session" error>
          <div className="mt-3 flex flex-wrap gap-2">
            <RetryAdmin />
            <Link className={adminLink} href={destination}>
              Return to sign in
            </Link>
          </div>
        </StatusPanel>
      </Container>
    </main>
  );
}
