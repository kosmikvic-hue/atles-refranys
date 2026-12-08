import { comprovaGitleaks, einesReals } from "./gitleaks";

const comprovacio = comprovaGitleaks(einesReals, process.cwd());
console.error(comprovacio.missatge);
process.exit(comprovacio.ok ? 0 : 1);
