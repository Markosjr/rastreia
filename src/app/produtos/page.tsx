import { getDb, listProducts } from "@/lib/stock";
import ProductsScreen from "./products-screen";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export default function ProductsPage() {
  return <ProductsScreen initialProducts={listProducts(getDb())} />;
}
