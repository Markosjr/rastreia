import { getDb, listProducts } from "@/lib/stock";
import MovementsScreen from "./movements-screen";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export default function MovementsPage() {
  return <MovementsScreen initialProducts={listProducts(getDb())} />;
}
