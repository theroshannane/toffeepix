import type { Metadata } from "next";
import { ProductPage } from "@/features/products/product-page";

export const metadata: Metadata = { title: "Product" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ProductPage id={(await params).id} />;
}
