import { comprovaArbreNet } from "./arbre-net";

const resultat = comprovaArbreNet(process.cwd());
console.log(resultat.missatge);
process.exit(resultat.net ? 0 : 1);
