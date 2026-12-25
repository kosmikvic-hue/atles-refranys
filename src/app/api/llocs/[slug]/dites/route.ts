import { NextResponse } from "next/server";
import { ditesDelLloc, lloc } from "@/servidor/consultes";

const SLUG_VALID = /^[a-z0-9-]{1,80}$/;

export async function GET(
  _peticio: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  if (!SLUG_VALID.test(slug)) {
    return NextResponse.json({ error: "Lloc no vàlid." }, { status: 400 });
  }
  const trobat = await lloc(slug);
  if (!trobat) {
    return NextResponse.json({ error: "Lloc no trobat." }, { status: 404 });
  }
  const dites = await ditesDelLloc(trobat.id, "on_es_diu");
  return NextResponse.json(
    {
      lloc: {
        slug: trobat.slug,
        nom: trobat.nom_ca,
        nDites: trobat.n_on_es_diu,
      },
      dites: dites.slice(0, 5).map((d) => ({ id: d.id, text: d.text })),
    },
    {
      headers: {
        "Cache-Control": "public, max-age=300, s-maxage=3600",
      },
    },
  );
}
