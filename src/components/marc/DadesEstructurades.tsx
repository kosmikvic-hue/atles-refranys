import { headers } from "next/headers";
import { dadesEstructurades } from "@/domini/seo";

export async function DadesEstructurades() {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <script type="application/ld+json" nonce={nonce}>
      {dadesEstructurades()}
    </script>
  );
}
