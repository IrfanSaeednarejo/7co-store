export async function fetchCatalog(path: string): Promise<unknown> {
  const origin = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:4000/api/v1";
  const response = await fetch(`${origin.replace(/\/$/, "")}/${path}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(6500),
  });
  if (!response.ok) throw new Error(`Catalog API returned ${response.status}`);
  return response.json();
}
