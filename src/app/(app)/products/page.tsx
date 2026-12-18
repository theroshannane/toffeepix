import type { Metadata } from "next";
import { ProductsView } from "@/features/products/products-view";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("/products");

export default function Page() {
  return <ProductsView />;
}
