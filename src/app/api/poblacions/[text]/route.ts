import { NextResponse } from "next/server";
import { MIDA_CERCA_POBLE } from "@/domini/poblacions";
import { cercaPoblacions } from "@/servidor/consultes";

export async function GET(
  _peticio: Request,
  { params }: { params: Promise<{ text: string }> },
): Promise<NextResponse> {
  const { text } = await params;
  if (text.length > MIDA_CERCA_POBLE.maxim) return NextResponse.json([], { status: 400 });
  const pobles = await cercaPoblacions(text);
  return NextResponse.json(pobles, {
    headers: { "Cache-Control": "public, max-age=300, s-maxage=86400" },
  });
}
