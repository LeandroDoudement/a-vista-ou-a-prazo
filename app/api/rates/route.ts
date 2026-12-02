import { NextResponse } from "next/server";
import { getRates } from "../../lib/rates";

// Sempre na hora da requisição: taxa em cache é taxa antiga
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await getRates());
}
