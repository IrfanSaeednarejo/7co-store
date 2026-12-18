import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { readAdminSession } from "../../../lib/admin-session";
import { adminReturnPath } from "../../../lib/admin-path";
import { LoginForm } from "./view";

export const metadata: Metadata = { title: "Staff sign in" };

export default async function AdminLogin({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const destination = adminReturnPath((await searchParams).next);
  const current = await readAdminSession();
  if (current.status === "ready") redirect(destination);
  return (
    <main className="mx-auto w-full max-w-lg px-4 pb-16 pt-12 sm:px-6 sm:pt-20">
      <h1 className="font-serif text-3xl">Staff sign in</h1>
      <p className="mt-3 text-secondary">Use your Sevenco Store staff account.</p>
      <div className="mt-7 rounded-card border border-interactive bg-surface p-5 sm:p-7">
        <LoginForm destination={destination} />
      </div>
    </main>
  );
}
