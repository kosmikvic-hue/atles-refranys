const IMPORTS_DE_SERVIDOR = [
  /^@\/servidor(\/|$)/,
  /^@\/importacio(\/|$)/,
  /^server-only$/,
  /^pg$/,
  /^@supabase\//,
];
const VALOR_DE_MARCA = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\(/;

function esClient(programa) {
  return programa.body.some((n) => n.type === "ExpressionStatement" && n.directive === "use client");
}

const clientSenseServidor = {
  meta: {
    type: "problem",
    docs: { description: "Els components de client no poden importar codi de servidor." },
    messages: {
      prohibit:
        "Un fitxer «use client» no pot importar «{{font}}»: les claus, Supabase i pg no poden arribar al navegador. Llegeix les dades en un component de servidor (app/) amb @/servidor i passa-les com a props.",
    },
    schema: [],
  },
  create(context) {
    let client = false;
    const comprova = (node, font) => {
      if (client && typeof font === "string" && IMPORTS_DE_SERVIDOR.some((re) => re.test(font))) {
        context.report({ node, messageId: "prohibit", data: { font } });
      }
    };
    return {
      Program(node) {
        client = esClient(node);
      },
      ImportDeclaration(node) {
        comprova(node, node.source.value);
      },
      ImportExpression(node) {
        if (node.source.type === "Literal") comprova(node, node.source.value);
      },
    };
  },
};

const senseValorsDeMarca = {
  meta: {
    type: "problem",
    docs: { description: "Cap color de marca fix al codi." },
    messages: {
      prohibit:
        "Valor de marca fix («{{valor}}»). Tota la marca surt de tokens.css i marca.css: fes servir var(--…) al CSS o llegeix la variable amb llegeixToken() al mapa.",
    },
    schema: [],
  },
  create(context) {
    const comprova = (node, text) => {
      const m = VALOR_DE_MARCA.exec(text);
      if (m) context.report({ node, messageId: "prohibit", data: { valor: m[0] } });
    };
    return {
      Literal(node) {
        if (typeof node.value === "string") comprova(node, node.value);
      },
      TemplateElement(node) {
        comprova(node, node.value.raw);
      },
    };
  },
};

export default {
  meta: { name: "atles" },
  rules: {
    "client-sense-servidor": clientSenseServidor,
    "sense-valors-de-marca": senseValorsDeMarca,
  },
};
