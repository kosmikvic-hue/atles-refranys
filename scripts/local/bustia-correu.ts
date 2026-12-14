import { mkdirSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";

const PORT = Number(process.env["ATLES_CORREU_PORT"] ?? 54325);
const CARPETA = ".local/correu";

mkdirSync(CARPETA, { recursive: true });

createServer((socol) => {
  let dades = false;
  let missatge: string[] = [];
  let pendent = "";
  const respon = (linia: string) => socol.write(`${linia}\r\n`);
  respon("220 bustia-atles ESMTP");
  socol.on("data", (tros) => {
    pendent += tros.toString("utf8");
    let fi = pendent.indexOf("\r\n");
    while (fi >= 0) {
      const linia = pendent.slice(0, fi);
      pendent = pendent.slice(fi + 2);
      if (dades) {
        if (linia === ".") {
          dades = false;
          writeFileSync(
            join(CARPETA, `${String(Date.now())}-${String(process.hrtime.bigint())}.eml`),
            missatge.join("\n"),
          );
          missatge = [];
          respon("250 desat");
        } else missatge.push(linia.startsWith("..") ? linia.slice(1) : linia);
      } else {
        const ordre = linia.slice(0, 4).toUpperCase();
        if (ordre === "EHLO") socol.write("250-bustia-atles\r\n250 8BITMIME\r\n");
        else if (ordre === "DATA") {
          dades = true;
          respon("354 endavant");
        } else if (ordre === "QUIT") {
          respon("221 adeu");
          socol.end();
        } else respon("250 d'acord");
      }
      fi = pendent.indexOf("\r\n");
    }
  });
  socol.on("error", () => socol.destroy());
}).listen(PORT, "127.0.0.1", () => {
  console.log(`Bústia de correu local (només proves): smtp://127.0.0.1:${String(PORT)} -> ${CARPETA}`);
});
