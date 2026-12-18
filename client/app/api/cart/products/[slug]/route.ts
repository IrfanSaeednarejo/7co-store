import { getProduct } from "../../../../../lib/product-data";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const product = await getProduct((await params).slug);
  const headers = { "Cache-Control": "no-store" };
  if (product.status !== "ready") {
    return Response.json(
      { error: product.status === "missing" ? "PRODUCT_NOT_FOUND" : "PRODUCT_UNAVAILABLE" },
      { status: product.status === "missing" ? 404 : 503, headers },
    );
  }
  const { id, name, pricePaisa, available, quantityLimit, images } = product.product.data;
  return Response.json(
    { id, name, pricePaisa, available, quantityLimit, image: images[0] ?? null },
    { headers },
  );
}
