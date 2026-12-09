import { NextResponse } from "next/server";
import { addProduct, getDb, listProducts, StockError } from "@/lib/stock";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(listProducts(getDb()));
}

export async function POST(request: Request) {
  try {
    return NextResponse.json(addProduct(getDb(), await request.json()), {
      status: 201,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof StockError
            ? error.message
            : "Não foi possível cadastrar o produto. Tente novamente.",
      },
      { status: error instanceof StockError ? error.status : 500 },
    );
  }
}
