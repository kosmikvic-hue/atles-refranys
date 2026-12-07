import { createServer, request } from "node:http";

const PORT = Number(process.env["ATLES_API_PORT"] ?? 54321);
const DESTI = PORT + 10;
const PREFIX = "/rest/v1";

createServer((entrada, sortida) => {
  const ruta = entrada.url ?? "/";
  if (!ruta.startsWith(PREFIX)) {
    sortida.writeHead(404).end("Només s'emula /rest/v1 (PostgREST).");
    return;
  }
  const peticio = request(
    {
      host: "127.0.0.1",
      port: DESTI,
      path: ruta.slice(PREFIX.length) || "/",
      method: entrada.method,
      headers: entrada.headers,
    },
    (resposta) => {
      sortida.writeHead(resposta.statusCode ?? 502, resposta.headers);
      resposta.pipe(sortida);
    },
  );
  peticio.on("error", (error) => sortida.writeHead(502).end(`PostgREST no respon: ${error.message}`));
  entrada.pipe(peticio);
}).listen(PORT, "127.0.0.1", () => {
  console.log(`Passarela Supabase local: http://127.0.0.1:${PORT}${PREFIX} -> PostgREST :${DESTI}`);
});
