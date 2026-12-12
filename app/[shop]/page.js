import { notFound } from "next/navigation";
import Dashboard from "@/components/Dashboard";
import { resolveShopSlug } from "@/lib/shops";

export default async function ShopPage({ params }) {
  const { shop } = await params;
  const shopId = resolveShopSlug(shop);
  if (!shopId) notFound();
  return <Dashboard shopId={shopId} />;
}
