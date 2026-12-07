import { describe, expect, it } from "vitest";
import { VerificadorTurnstile } from "@/servidor/antibots/turnstile";
import { VerificadorAntibotsDeProva } from "../suport/antibots-de-prova";

function fetchFals(resposta: unknown, estat = 200): { peticio: typeof fetch; cossos: string[] } {
  const cossos: string[] = [];
  const peticio = ((_url: string, init?: RequestInit) => {
    cossos.push(init?.body instanceof URLSearchParams ? init.body.toString() : "");
    return Promise.resolve(new Response(JSON.stringify(resposta), { status: estat }));
  }) as typeof fetch;
  return { peticio, cossos };
}

describe("verificador antibots", () => {
  it("el doble de proves accepta només els tokens que li diem", async () => {
    const doble = new VerificadorAntibotsDeProva(new Set(["bo"]));
    expect(await doble.verifica("bo")).toEqual({ correcte: true });
    expect((await doble.verifica("dolent")).correcte).toBe(false);
    expect(doble.tokensRebuts).toEqual(["bo", "dolent"]);
  });

  it("Turnstile envia el token i el secret i interpreta la resposta", async () => {
    const { peticio, cossos } = fetchFals({ success: true });
    const v = new VerificadorTurnstile("secret-de-prova", peticio);
    expect(await v.verifica("tok", "1.2.3.4")).toEqual({ correcte: true });
    expect(cossos[0]).toContain("response=tok");
    expect(cossos[0]).toContain("remoteip=1.2.3.4");
  });

  it("Turnstile rebutja tokens buits, errors HTTP i respostes negatives", async () => {
    expect(await new VerificadorTurnstile("s", fetchFals({}).peticio).verifica(" ")).toEqual({
      correcte: false,
      motiu: "token-buit",
    });
    expect(await new VerificadorTurnstile("s", fetchFals({}, 500).peticio).verifica("t")).toEqual({
      correcte: false,
      motiu: "http-500",
    });
    expect(
      await new VerificadorTurnstile(
        "s",
        fetchFals({ success: false, "error-codes": ["timeout-or-duplicate"] }).peticio,
      ).verifica("t"),
    ).toEqual({ correcte: false, motiu: "timeout-or-duplicate" });
  });

  it("sense secret no es pot crear (Turnstile encara no està configurat)", () => {
    expect(() => new VerificadorTurnstile("")).toThrow(/TURNSTILE_SECRET_KEY/);
  });
});
