import type { BdParticipacio } from "@/servidor/participacio/bd";

const noSHaDeCridar = () => Promise.reject(new Error("no s'ha de cridar"));

/** Base de dades falsa: cada funció falla si el test no l'ha preparada, i la sal és fixa. */
export function bdDeProva(preparades: Partial<BdParticipacio>): BdParticipacio {
  return {
    salDeXarxa: () => Promise.resolve(Buffer.alloc(32, 7)),
    proposaSignificat: noSHaDeCridar,
    diuTambe: noSHaDeCridar,
    proposaVariant: noSHaDeCridar,
    proposaRefrany: noSHaDeCridar,
    consumeixEnllacPanell: noSHaDeCridar,
    ...preparades,
  };
}
