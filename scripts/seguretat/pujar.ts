import { spawnSync } from "node:child_process";
import { comprovaArbreNet } from "./arbre-net";
import { comprovaGitleaks, einesReals } from "./gitleaks";

const arguments_ = process.argv.slice(2);
if (arguments_.length !== 1 || !/^[\w.-]+$/.test(arguments_[0] ?? "")) {
  console.error(
    "Ús: pnpm pujar <branca>. Puja la branca actual a origin després de passar gitleaks (tot l'historial de git).",
  );
  process.exit(2);
}
const branca = arguments_[0] ?? "";

const arbre = comprovaArbreNet(process.cwd());
if (!arbre.net) {
  console.error(arbre.missatge);
  process.exit(1);
}

const comprovacio = comprovaGitleaks(einesReals, process.cwd());
console.log(comprovacio.missatge);
if (!comprovacio.ok) process.exit(1);

const pujada = spawnSync(
  "git",
  [
    "-c",
    "credential.helper=",
    "-c",
    "credential.helper=!/usr/local/bin/gh auth git-credential",
    "push",
    "origin",
    `HEAD:refs/heads/${branca}`,
  ],
  { stdio: "inherit" },
);
process.exit(pujada.status ?? 1);
