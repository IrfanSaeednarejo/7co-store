import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminTaxonomyQuerySchema } from "@sevenco/shared";
import { readAdminSession } from "../../../lib/admin-session";
import { adminLoginPath } from "../../../lib/admin-path";
import { getTaxonomy, type TaxonomyKind } from "../../../lib/admin-catalog";
import { AdminWorkspace } from "../workspace";
import { AdminUnavailable, adminLink } from "../order-ui";
import { RetryAdmin } from "../retry";
import { StatusPanel } from "../../ui/primitives";
import { CatalogFilters } from "./filters";
import { CatalogPagination } from "./pagination";
import { PublicationStatus } from "./status";
import { TaxonomyEditor } from "./taxonomy-editor";
import { ArchiveRecord } from "./archive";

export async function TaxonomyPage({
  kind,
  searchParams,
}: {
  kind: TaxonomyKind;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const singular = kind === "brands" ? "brand" : "category";
  const title = kind === "brands" ? "Brands" : "Categories";
  const base = `/admin/${kind}`;
  const target = adminLoginPath(base);
  const session = await readAdminSession();
  if (session.status === "signed-out") redirect(target);
  if (session.status !== "ready") return <AdminUnavailable destination={target} />;
  const parsed = AdminTaxonomyQuerySchema.safeParse(await searchParams);
  const query = parsed.success ? parsed.data : AdminTaxonomyQuerySchema.parse({});
  const result = parsed.success ? await getTaxonomy(kind, query) : null;
  if (result?.status === "signed-out") redirect(target);
  const csrfToken = session.session.csrfToken;

  return (
    <AdminWorkspace initial={session.session}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-serif text-3xl">{title}</h1>
        <TaxonomyEditor kind={kind} singular={singular} csrfToken={csrfToken} />
      </div>
      <CatalogFilters base={base} query={query} />
      {!parsed.success ? (
        <StatusPanel title="Some filters were invalid" error>
          <Link href={base} className={adminLink}>
            Reset filters
          </Link>
        </StatusPanel>
      ) : result?.status !== "ready" ? (
        <StatusPanel title={`Couldn’t load ${kind}`} error>
          <RetryAdmin />
        </StatusPanel>
      ) : !result.data.data.length ? (
        <StatusPanel title={query.q || query.status ? `No matching ${kind}` : `No ${kind} yet`}>
          {query.q || query.status ? (
            <Link href={base} className={adminLink}>
              Clear filters
            </Link>
          ) : (
            <p>Create a {singular} to use on products.</p>
          )}
        </StatusPanel>
      ) : (
        <>
          <p role="status" className="mb-3 text-sm text-secondary">
            {result.data.meta.totalItems} {result.data.meta.totalItems === 1 ? singular : kind}
          </p>
          <ul
            aria-label={title}
            className="space-y-3 md:space-y-0 md:divide-y md:divide-interactive md:rounded-card md:border md:border-interactive"
          >
            {result.data.data.map((entry) => (
              <li
                key={entry.id}
                className="grid min-w-0 items-center gap-3 rounded-card border border-interactive bg-surface p-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] md:gap-4 md:rounded-none md:border-0 md:bg-transparent md:p-4"
              >
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <h2 className="font-medium">{entry.name}</h2>
                  <p className="mt-1 text-sm text-secondary">
                    {entry.slug} · Sort order {entry.sortOrder}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <PublicationStatus status={entry.status} />
                  <p className="text-sm text-secondary">
                    {entry.referencedProducts} unarchived{" "}
                    {entry.referencedProducts === 1 ? "product" : "products"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <TaxonomyEditor
                    key={entry.revision}
                    kind={kind}
                    singular={singular}
                    entry={entry}
                    csrfToken={csrfToken}
                  />
                  {entry.status !== "archived" && (
                    <ArchiveRecord kind={kind} {...entry} csrfToken={csrfToken} />
                  )}
                </div>
              </li>
            ))}
          </ul>
          <CatalogPagination base={base} query={query} meta={result.data.meta} />
        </>
      )}
    </AdminWorkspace>
  );
}
