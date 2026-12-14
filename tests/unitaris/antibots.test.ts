import { describe, expect, it } from "vitest";
import { VerificadorTurnstile } from "@/servidor/antibots/turnstile";
import { avaluaTurnstile } from "@/domini/participacio";
import { VerificadorAntibotsDeProva } from "../suport/antibots-de-prova";

function fetchFals(resposta: unknown, estat = 200): { peticio: typeof fetch; cossos: string[] } {
  const cossos: string[] = [];
  const peticio = ((_url: string, init?: RequestInit) => {
    cossos.push(init?.body instanceof URLSearchParams ? init.body.toString() : "");
    return Promise.resolve(new Response(JSON.stringify(resposta), { status: estat }));
  }) as typeof fetch;
  return { peticio, cossos };
}

const REAL = { success: true, "error-codes": [], hostname: "atlesderefranys.cat", action: "significat" };
const DE_PROVA = {
  success: true,
  "error-codes": [],
  hostname: "example.com",
  metadata: { result_with_testing_key: true },
};
const opcions = (peticio: typeof fetch, entorn: "local" | "produccio" = "produccio") => ({
  secret: "secret-de-prova",
  entorn,
  hosts: ["atlesderefranys.cat"],
  peticio,
});

describe("verificador antibots", () => {
  it("el doble de proves accepta només els tokens que li diem", async () => {
    const doble = new VerificadorAntibotsDeProva(new Set(["bo"]));
    expect(await doble.verifica("bo", "significat")).toEqual({ correcte: true });
    expect((await doble.verifica("dolent", "significat")).correcte).toBe(false);
    expect(doble.tokensRebuts).toEqual(["bo", "dolent"]);
  });

  it("envia el token i el secret, però no la IP (minimització)", async () => {
    const { peticio, cossos } = fetchFals(REAL);
    expect(await new VerificadorTurnstile(opcions(peticio)).verifica("tok", "significat")).toEqual({
      correcte: true,
    });
    expect(cossos[0]).toContain("response=tok");
    expect(cossos[0]).not.toContain("remoteip");
  });

  it("a producció exigeix el host propi i l'acció del formulari", async () => {
    const amb = async (resposta: unknown) =>
      new VerificadorTurnstile(opcions(fetchFals(resposta).peticio)).verifica("t", "significat");
    expect(await amb({ ...REAL, hostname: "atacant.example" })).toEqual({ correcte: false, motiu: "host" });
    expect(await amb({ ...REAL, action: "una-altra" })).toEqual({ correcte: false, motiu: "accio" });
    expect(await amb({ ...REAL, action: undefined })).toEqual({ correcte: false, motiu: "accio" });
  });

  it("una clau de prova de Cloudflare a producció es rebutja; en local s'accepta", async () => {
    expect(
      await new VerificadorTurnstile(opcions(fetchFals(DE_PROVA).peticio)).verifica("t", "significat"),
    ).toEqual({
      correcte: false,
      motiu: "clau-de-prova-a-produccio",
    });
    expect(
      await new VerificadorTurnstile(opcions(fetchFals(DE_PROVA).peticio, "local")).verifica(
        "t",
        "significat",
      ),
    ).toEqual({ correcte: true });
  });

  it("falla en tancat: token buit o massa llarg, error HTTP, error de xarxa i resposta estranya", async () => {
    const v = (peticio: typeof fetch) => new VerificadorTurnstile(opcions(peticio));
    expect(await v(fetchFals(REAL).peticio).verifica(" ", "significat")).toEqual({
      correcte: false,
      motiu: "token-buit",
    });
    expect((await v(fetchFals(REAL).peticio).verifica("x".repeat(2049), "significat")).motiu).toBe(
      "token-massa-llarg",
    );
    expect(await v(fetchFals({}, 500).peticio).verifica("t", "significat")).toEqual({
      correcte: false,
      motiu: "http-500",
    });
    const caiguda = (() => Promise.reject(new Error("sense xarxa"))) as typeof fetch;
    expect(await v(caiguda).verifica("t", "significat")).toEqual({ correcte: false, motiu: "xarxa" });
    expect(await v(fetchFals({ hola: 1 }).peticio).verifica("t", "significat")).toEqual({
      correcte: false,
      motiu: "resposta-invalida",
    });
    expect(
      await v(fetchFals({ success: false, "error-codes": ["timeout-or-duplicate"] }).peticio).verifica(
        "t",
        "significat",
      ),
    ).toEqual({ correcte: false, motiu: "timeout-or-duplicate" });
  });

  it("posa un temps màxim a la petició", async () => {
    let senyal: AbortSignal | null | undefined;
    const peticio = ((_u: string, init?: RequestInit) => {
      senyal = init?.signal;
      return Promise.resolve(new Response(JSON.stringify(REAL)));
    }) as typeof fetch;
    await new VerificadorTurnstile(opcions(peticio)).verifica("t", "significat");
    expect(senyal).toBeInstanceOf(AbortSignal);
  });

  it("sense secret no es pot crear (Turnstile encara no està configurat)", () => {
    expect(() => new VerificadorTurnstile({ ...opcions(fetch), secret: "" })).toThrow(/TURNSTILE_SECRET_KEY/);
  });

  it("avaluaTurnstile no accepta mai un success fals", () => {
    expect(
      avaluaTurnstile(
        { success: false, "error-codes": [] },
        { accio: "significat", entorn: "local", hosts: [] },
      ),
    ).toEqual({ correcte: false, motiu: "rebutjat" });
  });
});
