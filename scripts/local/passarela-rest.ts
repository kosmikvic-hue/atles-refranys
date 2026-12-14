import { createServer, request } from "node:http";

const PORT = Number(process.env["ATLES_API_PORT"] ?? 54321);
const DESTINS: readonly { prefix: string; port: number }[] = [
  { prefix: "/rest/v1", port: PORT + 10 },
  { prefix: "/auth/v1", port: PORT + 11 },
];

createServer((entrada, sortida) => {
  const ruta = entrada.url ?? "/";
  const desti = DESTINS.find(
    (d) => ruta === d.prefix || ruta.startsWith(`${d.prefix}/`) || ruta.startsWith(`${d.prefix}?`),
  );
  if (!desti) {
    sortida.writeHead(404).end("Només s'emulen /rest/v1 (PostgREST) i /auth/v1 (Supabase Auth).");
    return;
  }
  const peticio = request(
    {
      host: "127.0.0.1",
      port: desti.port,
      path: ruta.slice(desti.prefix.length) || "/",
      method: entrada.method,
      headers: entrada.headers,
    },
    (resposta) => {
      sortida.writeHead(resposta.statusCode ?? 502, resposta.headers);
      resposta.pipe(sortida);
    },
  );
  peticio.on("error", (error) => sortida.writeHead(502).end(`${desti.prefix} no respon: ${error.message}`));
  entrada.pipe(peticio);
}).listen(PORT, "127.0.0.1", () => {
  console.log(`Passarela Supabase local: http://127.0.0.1:${String(PORT)} (/rest/v1 i /auth/v1)`);
});
