import type { ComponentProps, ReactNode } from "react";

export const actionClass =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-control px-4 py-2 text-sm font-semibold transition-colors duration-fast disabled:cursor-not-allowed disabled:opacity-50";
const variants = {
  primary: "bg-accent text-canvas enabled:hover:bg-accent-hover",
  secondary: "border border-muted bg-surface text-primary enabled:hover:bg-raised",
};

export function Button({
  variant = "primary",
  pending = false,
  disabled,
  children,
  type = "button",
  className = "",
  ...props
}: ComponentProps<"button"> & {
  variant?: keyof typeof variants;
  pending?: boolean;
}) {
  return (
    <button
      {...props}
      type={type}
      className={`${actionClass} ${variants[variant]} ${className}`}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
    >
      {children}
    </button>
  );
}

export function Container({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10">{children}</div>;
}

const pkr = new Intl.NumberFormat("en-PK", {
  style: "currency",
  currency: "PKR",
  currencyDisplay: "code",
});

const pkrFractional = new Intl.NumberFormat("en-PK", {
  style: "currency",
  currency: "PKR",
  currencyDisplay: "code",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function Price({ paisa }: { paisa: number | bigint }) {
  const amount = BigInt(paisa);
  const remainder = amount % BigInt(100);
  const whole = amount / BigInt(100);
  const formatted =
    remainder === BigInt(0)
      ? pkr.format(whole)
      : pkrFractional
          .formatToParts(whole)
          .map(({ type, value }) =>
            type === "fraction" ? String(remainder).padStart(2, "0") : value,
          )
          .join("");
  return <span className="tabular-nums">{formatted}</span>;
}

export function Availability({ available }: { available: boolean }) {
  return (
    <span className={available ? "text-success" : "text-secondary"}>
      {available ? "In stock" : "Unavailable"}
    </span>
  );
}

export function StatusPanel({
  title,
  children,
  error = false,
}: {
  title: string;
  children?: ReactNode;
  error?: boolean;
}) {
  return (
    <div
      role={error ? "alert" : undefined}
      className="rounded-card border border-interactive bg-surface p-4"
    >
      <p className={error ? "font-semibold text-error" : "font-semibold"}>{title}</p>
      {children && <div className="mt-1 text-sm text-secondary">{children}</div>}
    </div>
  );
}

export function Disclosure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="border-y border-interactive">
      <summary className="min-h-11 cursor-pointer py-3 font-medium">{label}</summary>
      <div className="pb-4 text-secondary">{children}</div>
    </details>
  );
}
