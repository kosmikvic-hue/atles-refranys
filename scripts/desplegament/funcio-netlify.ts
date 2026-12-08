import { z } from "zod";
import { capcaleresDePeticioAmbNonce, politicaCsp } from "../../src/seguretat/capcaleres";
import { errorsNonceScripts } from "./publicacio";

export const CARPETA_FUNCIO = ".netlify/functions-internal/___netlify-server-handler";
export const MANIFEST_FUNCIO = ".next/server/functions-config-manifest.json";
export const PROXY_DESACTIVAT = "(?!.*)";
export const RUTES_FUNCIO: readonly string[] = ["/", "/privacitat"];

const COM_CORREGIR_MANIFEST =
  "Com corregir-ho: el proxy (src/proxy.ts) s'ha d'executar només a la funció edge de Netlify; si també s'executa a la funció de servidor, genera un altre nonce i els <script> no coincideixen amb la capçalera CSP. L'adaptador @netlify/plugin-nextjs el desactiva escrivint el matcher «(?!.*)» a la còpia de functions-config-manifest.json de la funció (dist/build/content/server.js). Torna a la versió fixada de l'adaptador o de Next.js que ho fa, o revisa per què ja no ho fa.";

const Manifest = z.object({
  functions: z.record(z.string(), z.object({ matchers: z.array(z.object({ regexp: z.string() })) })),
});

export function errorsManifestFuncio(json: unknown): string[] {
  const manifest = Manifest.safeParse(json);
  if (!manifest.success)
    return [`${MANIFEST_FUNCIO} de la funció no té el format esperat. ${COM_CORREGIR_MANIFEST}`];
  const proxy = manifest.data.functions["/_middleware"];
  if (proxy === undefined)
    return [
      `${MANIFEST_FUNCIO} de la funció no declara el proxy («/_middleware»): src/proxy.ts no s'ha compilat o ha canviat de nom.`,
    ];
  return proxy.matchers
    .filter((m) => m.regexp !== PROXY_DESACTIVAT)
    .map(
      (m) =>
        `${MANIFEST_FUNCIO} de la funció activa el proxy amb «${m.regexp}» en lloc de «${PROXY_DESACTIVAT}». ${COM_CORREGIR_MANIFEST}`,
    );
}

export function peticioDeLEdge(url: URL, nonce: string): Request {
  return new Request(url, {
    headers: capcaleresDePeticioAmbNonce(
      new Headers({ accept: "text/html" }),
      nonce,
      politicaCsp(nonce, false),
    ),
  });
}

export function errorsRespostaFuncio(
  resposta: { ruta: string; estat: number; capcaleres: Headers; html: string },
  nonceEdge: string,
): string[] {
  const context = `funció de servidor ${resposta.ruta}`;
  if (resposta.estat !== 200) return [`${context}: respon ${String(resposta.estat)} en lloc de 200.`];
  const errors: string[] = [];
  if (resposta.capcaleres.get("content-security-policy") !== null)
    errors.push(
      `${context}: la resposta porta una capçalera CSP pròpia, és a dir, el proxy s'ha tornat a executar dins la funció. ${COM_CORREGIR_MANIFEST}`,
    );
  errors.push(...errorsNonceScripts(resposta.html, nonceEdge, context));
  return errors;
}
