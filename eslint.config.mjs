import js from "@eslint/js";
import nextPlugin from "@next/eslint-plugin-next";
import prettier from "eslint-config-prettier";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";
import atles from "./eslint/regles-atles.mjs";

const EFECTES =
  "Prohibit a l'Atles: els efectes i els temporitzadors amaguen errors de sincronització. Deriva l'estat en renderitzar, fes servir un gestor d'esdeveniment o una ref de callback amb neteja (vegeu src/components/mapa/MapaAtles.tsx).";

const capa = (prohibits) => prohibits.map(([grup, motiu]) => ({ group: [grup], message: motiu }));

const REACT_SENSE_EFECTES = {
  name: "react",
  importNames: ["useEffect", "useLayoutEffect", "useInsertionEffect"],
  message: EFECTES,
};

const importsProhibits = (patrons, camins = []) => [
  "error",
  { paths: [REACT_SENSE_EFECTES, ...camins], patterns: capa(patrons) },
];

const PROPIETATS_PROHIBIDES = [
  { object: "window", property: "setTimeout", message: EFECTES },
  { object: "window", property: "setInterval", message: EFECTES },
  { object: "window", property: "requestAnimationFrame", message: EFECTES },
  { object: "React", property: "useEffect", message: EFECTES },
  { object: "React", property: "useLayoutEffect", message: EFECTES },
];

const REGISTRE =
  "Al servidor no es fa servir console: crida registra() de src/servidor/registre.ts, que només deixa passar els camps de la llista blanca (mai IP, galetes, hashos ni tokens).";

const PG_NOMES_BD = {
  name: "pg",
  message:
    "Només src/servidor/participacio/bd.ts parla amb Postgres (rol limitat atles_participacio, criteri de seguretat 1). Afegeix-hi una funció i crida-la des d'aquí.",
};

const IMPORTS_SERVIDOR = [
  ["@/components/*", "servidor/ no pot importar la interfície."],
  ["@/app/*", "servidor/ no pot importar rutes d'app/."],
  ["@/importacio/*", "servidor/ no pot importar importacio/ (és només per als scripts)."],
  ["react", "servidor/ no renderitza: retorna dades."],
  ["maplibre-gl", "servidor/ no dibuixa mapes."],
];

export default tseslint.config(
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "public/**",
      "dades/**",
      "playwright-report/**",
      "test-results/**",
      "next-env.d.ts",
      ".local/**",
      ".netlify/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  {
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    plugins: { atles, "react-hooks": reactHooks, "@next/next": nextPlugin, "jsx-a11y": jsxA11y },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs["core-web-vitals"].rules,
      ...jsxA11y.flatConfigs.strict.rules,
      "atles/client-sense-servidor": "error",
      "atles/sense-valors-de-marca": "error",
      "no-restricted-imports": importsProhibits([]),
      "no-restricted-globals": [
        "error",
        { name: "setTimeout", message: EFECTES },
        { name: "setInterval", message: EFECTES },
        { name: "requestAnimationFrame", message: EFECTES },
      ],
      "no-restricted-properties": ["error", ...PROPIETATS_PROHIBIDES],
      "no-restricted-syntax": [
        "error",
        {
          selector: "JSXAttribute[name.name='style']",
          message:
            "Res d'estils en línia: posa'ls al CSS del component amb les variables de tokens.css i marca.css.",
        },
        {
          selector:
            ":matches(CallExpression, NewExpression) > MemberExpression.callee > Identifier.property[name=/^(setHTML|insertAdjacentHTML)$/], AssignmentExpression > MemberExpression.left > Identifier.property[name='innerHTML'], AssignmentExpression > MemberExpression.left > Identifier.property[name='outerHTML']",
          message:
            "No s'insereix HTML en brut (innerHTML, outerHTML, insertAdjacentHTML, setHTML): construeix el DOM amb createElement i posa el text amb textContent (per exemple, popup.setDOMContent).",
        },
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: "No s'insereix HTML en brut: renderitza el text com a fills de React.",
        },
      ],
      "no-console": ["error", { allow: ["warn", "error"] }],
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
    },
  },
  {
    files: ["src/domini/**"],
    rules: {
      "no-restricted-imports": importsProhibits([
        ["react", "domini/ és lògica pura: no pot dependre de React."],
        ["react-dom", "domini/ és lògica pura: no pot dependre de React."],
        ["next", "domini/ és lògica pura: no pot dependre de Next."],
        ["next/*", "domini/ és lògica pura: no pot dependre de Next."],
        ["@supabase/*", "domini/ no accedeix a dades: fes-ho a servidor/ o importacio/."],
        ["pg", "domini/ no accedeix a dades: fes-ho a servidor/ o importacio/."],
        ["maplibre-gl", "domini/ no dibuixa: el mapa és a components/mapa/."],
        ["node:*", "domini/ ha de funcionar al navegador i al servidor: res de mòduls de Node."],
        ["@/servidor/*", "domini/ no pot importar capes superiors (servidor/)."],
        ["@/components/*", "domini/ no pot importar capes superiors (components/)."],
        ["@/app/*", "domini/ no pot importar capes superiors (app/)."],
        ["@/importacio/*", "domini/ no pot importar importacio/."],
      ]),
    },
  },
  {
    files: ["src/components/**"],
    rules: {
      "no-restricted-imports": importsProhibits([
        ["@/servidor/*", "components/ només rep dades per props: les pàgines d'app/ criden servidor/."],
        ["@/importacio/*", "components/ no pot importar importacio/."],
        ["@/app/*", "components/ no pot importar rutes d'app/."],
        ["@supabase/*", "components/ no parla amb Supabase: ho fa servidor/."],
        ["pg", "components/ no parla amb Postgres: ho fa servidor/ o importacio/."],
      ]),
    },
  },
  {
    files: ["src/servidor/**"],
    rules: {
      "no-restricted-imports": importsProhibits(IMPORTS_SERVIDOR, [PG_NOMES_BD]),
      "no-restricted-properties": [
        "error",
        ...PROPIETATS_PROHIBIDES,
        ...["log", "info", "debug", "warn", "error", "dir", "table"].map((property) => ({
          object: "console",
          property,
          message: REGISTRE,
        })),
        {
          object: "Math",
          property: "random",
          message:
            "Math.random no és aleatori de debò: fes servir randomBytes o randomUUID de node:crypto (criteri de seguretat, forat 10).",
        },
      ],
    },
  },
  {
    files: ["src/servidor/participacio/bd.ts"],
    rules: { "no-restricted-imports": importsProhibits(IMPORTS_SERVIDOR) },
  },
  {
    files: ["src/servidor/registre.ts"],
    rules: { "no-restricted-properties": ["error", ...PROPIETATS_PROHIBIDES] },
  },
  {
    files: ["src/app/**"],
    rules: {
      "no-restricted-imports": importsProhibits([
        ["@/importacio/*", "app/ no pot importar importacio/."],
        ["@supabase/*", "app/ no parla directament amb Supabase: fes servir les funcions de @/servidor."],
        ["pg", "app/ no parla directament amb Postgres: fes servir les funcions de @/servidor."],
      ]),
    },
  },
  {
    files: ["src/importacio/**"],
    rules: {
      "no-restricted-imports": importsProhibits([
        ["@/app/*", "importacio/ no pot importar la web."],
        ["@/components/*", "importacio/ no pot importar la web."],
        ["@/servidor/*", "importacio/ és independent de la web: fes servir pg i domini/."],
        ["react", "importacio/ no renderitza."],
        ["next", "importacio/ no depèn de Next."],
        ["next/*", "importacio/ no depèn de Next."],
      ]),
    },
  },
  {
    files: ["tests/**", "scripts/**", "*.config.ts", "*.config.mjs", "eslint/**"],
    rules: {
      "no-restricted-globals": "off",
      "no-console": "off",
    },
  },
  {
    files: ["tests/**"],
    rules: { "atles/sense-valors-de-marca": "off" },
  },
  {
    files: ["eslint/**", "*.config.mjs"],
    ...tseslint.configs.disableTypeChecked,
  },
  prettier,
);
