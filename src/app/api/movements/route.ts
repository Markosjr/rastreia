import { NextResponse } from "next/server";
import { getDb, listMovements, moveStock, StockError } from "@/lib/stock";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(listMovements(getDb()));
}

export async function POST(request: Request) {
  try {
    return NextResponse.json(moveStock(getDb(), await request.json()), {
      status: 201,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof StockError
            ? error.message
            : "Não foi possível registrar a movimentação. Confira os dados e tente novamente.",
      },
      { status: error instanceof StockError ? error.status : 500 },
    );
  }
}
