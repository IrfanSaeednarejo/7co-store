"use client";

import { useId, type ComponentProps } from "react";

export function TextField({
  id,
  label,
  hint,
  error,
  className = "",
  "aria-describedby": describedBy,
  ...input
}: ComponentProps<"input"> & {
  label: string;
  hint?: string;
  error?: string;
}) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const description = [describedBy, hint && `${inputId}-hint`, error && `${inputId}-error`]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium" htmlFor={inputId}>
        {label}
        {input.required && <span className="text-secondary"> (required)</span>}
      </label>
      <input
        {...input}
        id={inputId}
        aria-invalid={error ? true : input["aria-invalid"]}
        aria-describedby={description || undefined}
        className={`min-h-11 w-full rounded-control border bg-surface px-3 py-2 text-primary placeholder:text-muted disabled:opacity-50 ${error ? "border-error" : "border-muted"} ${className}`}
      />
      {hint && (
        <p id={`${inputId}-hint`} className="text-sm text-secondary">
          {hint}
        </p>
      )}
      <p id={`${inputId}-error`} aria-live="polite" className="text-sm text-error" hidden={!error}>
        {error}
      </p>
    </div>
  );
}
