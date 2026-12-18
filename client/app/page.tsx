import Link from "next/link";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-[calc(100svh-4rem)] max-w-7xl items-center px-5 py-16 sm:px-8">
      <section aria-labelledby="foundation-title" className="max-w-2xl">
        <p className="text-sm font-medium tracking-[0.12em] text-accent">SEVENCO STORE</p>
        <h1
          id="foundation-title"
          className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl"
        >
          Storefront foundation
        </h1>
        <p className="mt-4 max-w-prose text-base leading-7 text-secondary">
          Explore the Sevenco Store watch catalog.
        </p>
        <Link
          href="/catalog"
          className="mt-6 inline-flex min-h-11 items-center rounded-control bg-accent px-4 font-semibold text-canvas hover:bg-accent-hover"
        >
          Browse watches
        </Link>
      </section>
    </main>
  );
}
