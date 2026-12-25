import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Pagina } from "@/components/marc/Marc";
import {
  CONSERVACIO,
  DARRERA_ACTUALITZACIO,
  FRASE_PURGA_HORARIA,
  PER_CONFIRMAR,
  RESPONSABLE,
  TURNSTILE_AL_NAVEGADOR,
} from "@/domini/privacitat";
import { metadadesPagina } from "@/domini/seo";
import estils from "../pagines.module.css";

export const metadata: Metadata = {
  ...metadadesPagina(
    "/privacitat",
    "Privacitat i galetes",
    "Informació sobre privacitat, galetes i verificació antirobots de l'Atles de refranys dels Països Catalans.",
  ),
  robots: { index: false, follow: false },
};

const LLICENCIA = "https://creativecommons.org/licenses/by-sa/4.0/deed.ca";

function Seccio({ titol, children }: { titol: string; children: ReactNode }) {
  return (
    <section className={estils.seccioText}>
      <h2 className={estils.titolSeccio}>{titol}</h2>
      {children}
    </section>
  );
}

interface Fila {
  titol: string;
  camps: readonly (readonly [string, ReactNode])[];
}

function Fitxes({ files }: { files: readonly Fila[] }) {
  return (
    <ul>
      {files.map((f) => (
        <li key={f.titol}>
          <strong>{f.titol}</strong>
          <ul>
            {f.camps.map(([nom, valor]) => (
              <li key={nom}>
                {nom}: {valor}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

const DADES_ENVIAMENT: readonly Fila[] = [
  {
    titol: "Text del significat i refrany al qual es refereix",
    camps: [
      ["Per a què", "revisar-lo i, si s’accepta, publicar-lo"],
      ["Base jurídica", "consentiment (art. 6.1.a RGPD), que dones en enviar-lo"],
      [
        "Quant de temps es conserva",
        <>
          si s’accepta, mentre sigui publicat; si és pendent o es rebutja, {CONSERVACIO.propostes} des de
          l’enviament
        </>,
      ],
    ],
  },
  {
    titol: "«Jo també ho dic»: refrany i poble que tries de la llista de poblacions",
    camps: [
      ["Per a què", "revisar la resposta i, si s’accepta, comptar-la i marcar el poble al mapa del refrany"],
      ["Base jurídica", "consentiment (art. 6.1.a RGPD), que dones en enviar-la"],
      [
        "Quant de temps es conserva",
        <>
          si s’accepta, mentre sigui publicada; si és pendent o es rebutja, {CONSERVACIO.propostes} des de
          l’enviament
        </>,
      ],
    ],
  },
  {
    titol: "Variant d’un refrany: text de la variant, refrany i, si l’indiques, poble triat de la llista",
    camps: [
      ["Per a què", "revisar-la i, si s’accepta, publicar-la com a forma del refrany, amb el poble al mapa"],
      ["Base jurídica", "consentiment (art. 6.1.a RGPD), que dones en enviar-la"],
      [
        "Quant de temps es conserva",
        <>
          si s’accepta, mentre sigui publicada; si és pendent o es rebutja, {CONSERVACIO.propostes} des de
          l’enviament
        </>,
      ],
    ],
  },
  {
    titol: "Refrany nou: text del refrany i, si l’indiques, poble triat de la llista",
    camps: [
      ["Per a què", "revisar-lo i, si s’accepta, publicar-lo a l’Atles, amb el poble al mapa"],
      ["Base jurídica", "consentiment (art. 6.1.a RGPD), que dones en enviar-lo"],
      [
        "Quant de temps es conserva",
        <>
          si s’accepta, mentre sigui publicat; si és pendent o es rebutja, {CONSERVACIO.propostes} des de
          l’enviament
        </>,
      ],
    ],
  },
  {
    titol:
      "Declaració «Tinc 14 anys o més» (a les propostes de significat, de variant i de refrany nou; no a «Jo també ho dic»), cessió de la llicència i data i hora de l’enviament",
    camps: [
      ["Per a què", "comprovar l’edat mínima, si es demana, i deixar constància de la cessió"],
      ["Base jurídica", "consentiment i art. 7 de la Llei orgànica 3/2018 (LOPDGDD)"],
      ["Quant de temps es conserva", "amb la proposta"],
    ],
  },
  {
    titol: "Codi tècnic (hash) derivat de la teva adreça IP",
    camps: [
      ["Per a què", "limitar el nombre d’enviaments diaris i evitar abusos"],
      ["Base jurídica", "interès legítim (art. 6.1.f RGPD): evitar abusos i protegir el lloc"],
      ["Quant de temps es conserva", "2 dies"],
    ],
  },
  {
    titol: "Dades tècniques que tracta Cloudflare Turnstile",
    camps: [
      ["Per a què", "comprovar que no ets un robot"],
      ["Base jurídica", "interès legítim (art. 6.1.f RGPD)"],
      ["Quant de temps es conserva", "segons Cloudflare (apartat 6)"],
    ],
  },
];

const INTERVENEN: readonly Fila[] = [
  {
    titol: "Netlify, Inc.",
    camps: [
      ["Què fa", "allotjament del lloc i execució del servidor; rep la IP"],
      ["On", <>Estats Units {PER_CONFIRMAR.regioNetlify}</>],
      [
        "Garanties",
        "contracte d’encarregat (DPA) amb clàusules contractuals tipus; Netlify declara estar certificada al Marc de Privacitat de Dades UE-EUA",
      ],
    ],
  },
  {
    titol: "Supabase, Inc.",
    camps: [
      ["Què fa", "base de dades i autenticació de les persones moderadores"],
      [
        "On",
        "regió de la base de dades: UE (Frankfurt, eu-central-1); les metadades i els registres es poden tractar en altres llocs",
      ],
      ["Garanties", "contracte d’encarregat (DPA) amb clàusules contractuals tipus"],
    ],
  },
  {
    titol: "Cloudflare, Inc.",
    camps: [
      ["Què fa", "verificació antirobots (Turnstile)"],
      ["On", "Estats Units"],
      [
        "Garanties",
        "contracte d’encarregat (DPA) amb clàusules contractuals tipus; Cloudflare declara estar certificada al Marc de Privacitat de Dades UE-EUA",
      ],
    ],
  },
  {
    titol: "OpenFreeMap",
    camps: [
      ["Què fa", "teseles del mapa; rep la IP directament del teu navegador"],
      [
        "On",
        <>
          servidors de Hetzner Online GmbH a Alemanya i Finlàndia; l’operador és Hyperknot Software Kft.
          (Hongria). Segons la seva <a href="https://openfreemap.org/privacy/">política de privacitat</a>, els
          registres d’accés no contenen l’adreça IP per defecte; els registres d’error poden incloure-la i
          s’esborren als 7 dies, i en incidents de seguretat es pot registrar la IP fins a 30 dies. Pot fer
          servir Cloudflare com a xarxa de distribució.
        </>,
      ],
      ["Garanties", "no és encarregada de l’Associació"],
    ],
  },
  {
    titol: "PayPal",
    camps: [
      ["Què fa", "només si fas un donatiu"],
      ["Garanties", "política pròpia de PayPal"],
    ],
  },
];

export default function Privacitat() {
  return (
    <Pagina>
      <div className={estils.estret}>
        <h1 className={estils.titol}>Privacitat i galetes</h1>
        <p className={estils.subtitol}>
          <em>Darrera actualització: {DARRERA_ACTUALITZACIO}.</em>
        </p>

        <Seccio titol="1. Qui és el responsable">
          <p>
            L’Atles de refranys dels Països Catalans (atlesderefranys.cat) és un projecte de l’Associació
            KOSMIK, que és la responsable del tractament de les dades que es descriuen en aquesta pàgina.
          </p>
          <ul>
            <li>{RESPONSABLE.nom}</li>
            <li>NIF: {RESPONSABLE.nif}</li>
            <li>Adreça: {RESPONSABLE.adreca}</li>
            <li>Correu de contacte: {RESPONSABLE.correu}</li>
          </ul>
        </Seccio>

        <Seccio titol="2. En resum">
          <ul>
            <li>
              Per consultar el lloc no et demanem cap dada, no et posem galetes i no fem servir cap eina
              d’analítica ni de publicitat.
            </li>
            <li>
              Si envies el significat o una variant d’un refrany, un refrany nou o marques «Jo també ho dic»
              amb el teu poble, desem el que envies, una persona ho revisa abans de publicar-ho i, si ho
              accepta, es publica de manera anònima amb la llicència CC BY-SA 4.0. No et demanem ni el nom ni
              el correu.
            </li>
            <li>
              No desem la teva adreça IP. Per evitar abusos, desem un codi tècnic derivat de la teva adreça IP
              que s’esborra en dos dies, i fem servir la verificació antirobots Cloudflare Turnstile.
            </li>
          </ul>
        </Seccio>

        <Seccio titol="3. Quan només consultes el lloc">
          <p>
            El lloc s’allotja a Netlify. Com qualsevol servidor web, Netlify rep l’adreça IP i les dades
            tècniques de cada petició (navegador, pàgina demanada) per servir el lloc i protegir-lo. La base
            jurídica és l’interès legítim de l’Associació a oferir el lloc i mantenir-lo segur (art. 6.1.f del
            Reglament general de protecció de dades, RGPD).
          </p>
          <p>
            El mapa de les fitxes i dels pobles carrega l’estil i les teseles d’
            <a href="https://openfreemap.org">OpenFreeMap</a> (tiles.openfreemap.org) directament des del teu
            navegador; per això OpenFreeMap rep la teva adreça IP. Segons la seva política de privacitat, no
            la desa als registres d’accés per defecte.
          </p>
          <p>
            Les fonts tipogràfiques es serveixen des del mateix lloc. Les pàgines que consultes no fan servir
            galetes ni desen res a l’emmagatzematge del navegador (<code>localStorage</code>,{" "}
            <code>sessionStorage</code> o IndexedDB). Les úniques excepcions són la verificació antirobots
            (apartat 6), que només es carrega si la demanes amb el botó «Verifica que ets humà» d’un formulari
            de participació o del formulari d’accés al panell de les persones moderadores, i les galetes de
            sessió d’aquestes persones (apartat 9).
          </p>
        </Seccio>

        <Seccio titol="4. Quan participes">
          <p>
            Des de la fitxa d’un refrany pots enviar-ne el significat o una variant, o marcar «Jo també ho
            dic» amb el poble on el dius; i des de la pàgina «Aporta un refrany nou» pots afegir-ne un que no
            hi sigui. No cal registrar-se. El poble s’ha de triar de la llista de poblacions de l’Atles (no en
            desem el text que escrius per buscar-lo), i no et demanem cap dada de contacte.
          </p>
          <Fitxes files={DADES_ENVIAMENT} />
          <p>
            La teva adreça IP <strong>no es desa</strong>: el servidor la fa servir un instant, en memòria,
            per calcular el codi tècnic de l’apartat 5, i després la descarta.
          </p>
          <p>
            No facis servir el formulari per enviar dades personals teves ni d’altres persones (correus,
            telèfons, enllaços, noms d’usuari, noms de persones). El sistema rebutja correus, telèfons,
            enllaços i documents d’identitat, però no pot detectar noms; si en detectem en la revisió, el text
            es rebutja o s’edita abans de publicar-lo. Enviar el significat és voluntari; si no ho fas, no hi
            ha cap conseqüència.
          </p>
        </Seccio>

        <Seccio titol="5. Límit d’enviaments (codi tècnic derivat de la IP)">
          <p>
            Per evitar que algú enviï centenars de textos, comptem els enviaments per dia. Per fer-ho,
            calculem un codi tècnic (un HMAC-SHA-256) a partir de la teva adreça IP (IPv4 sencera; en IPv6, el
            prefix /64, que correspon a una sola connexió) i d’una clau secreta diària (la «sal»). La sal es
            genera cada dia i s’esborra, junt amb els comptadors, al cap de 2 dies, {FRASE_PURGA_HORARIA}.
            Aquest codi no es desa junt amb el text del significat ni et fa identificable per a ningú que no
            tingui accés a la base de dades, però, mentre existeix la sal, el considerem una dada personal
            pseudonimitzada i el protegim com a tal. Un cop esborrada la sal, ja no es pot tornar a lligar amb
            cap adreça.
          </p>
        </Seccio>

        <Seccio titol="6. Verificació antirobots: Cloudflare Turnstile">
          <p>
            Quan prems «Verifica que ets humà» al formulari d’enviament (o al d’accés al panell, apartat 9),
            el teu navegador carrega el servei{" "}
            <a href="https://www.cloudflare.com/turnstile-privacy-policy/">Cloudflare Turnstile</a>, de
            Cloudflare, Inc. (EUA). Abans de prémer-lo, el lloc no fa cap petició a Cloudflare. Segons
            Cloudflare, Turnstile tracta senyals com l’adreça IP, l’empremta TLS, la capçalera User-Agent i la
            clau del lloc i el seu origen, i no pot identificar directament cap persona a partir d’aquests
            senyals. {TURNSTILE_AL_NAVEGADOR}
          </p>
          <ul>
            <li>
              Per protegir aquest lloc, Cloudflare actua com a <strong>encarregada del tractament</strong> de
              l’Associació. Per millorar el seu sistema de detecció de robots, Cloudflare actua com a{" "}
              <strong>responsable pròpia</strong> d’aquests senyals (vegeu l’addenda de privacitat de
              Turnstile). Si vols exercir drets sobre aquest segon ús, pots escriure al delegat de protecció
              de dades de Cloudflare: dpo@cloudflare.com.
            </li>
            <li>
              El nostre servidor només envia a Cloudflare el testimoni de verificació; no li envia la teva
              adreça IP.
            </li>
            <li>
              Si no vols que es carregui Turnstile, no premis «Verifica que ets humà»; no cal per consultar el
              lloc.
            </li>
          </ul>
        </Seccio>

        <Seccio titol="7. Revisió, publicació i llicència CC BY-SA 4.0">
          <p>
            Cada proposta la revisa una persona abans de publicar-se. Si s’accepta, es publica a la fitxa del
            refrany sense cap nom ni dada teva.
          </p>
          <p>
            En enviar el formulari declares que has escrit tu el significat (o que tens dret a llicenciar-lo)
            i el cedeixes amb la llicència{" "}
            <a href={LLICENCIA}>Creative Commons Reconeixement-CompartirIgual 4.0 (CC BY-SA 4.0)</a>. Això vol
            dir que qualsevol persona pot copiar-lo, difondre’l i adaptar-lo, també amb finalitats comercials,
            a tot el món i sense límit de temps, a condició de reconèixer-ne l’autoria i de compartir les
            obres derivades amb la mateixa llicència. Com que el text és anònim, demanem que, en
            reutilitzar-lo, se citi «Atles de refranys dels Països Catalans (Associació KOSMIK)» amb un enllaç
            a la fitxa.
          </p>
          <p>
            <strong>Retirada.</strong> La llicència CC BY-SA 4.0 és irrevocable (secció 2.a.1 del text legal
            de la llicència): quan un significat s’ha publicat, qualsevol persona que n’hagi fet una còpia
            legítima pot continuar fent-la servir. Si ens demanes que l’esborrem (apartat 11), el traurem de
            la fitxa i de la nostra base de dades, però no podem obligar tercers a esborrar-ne les còpies.
          </p>
        </Seccio>

        <Seccio titol="8. Menors">
          <p>
            Només pot enviar propostes qui tingui <strong>14 anys o més</strong>: a Espanya, el tractament de
            dades d’una persona menor de 14 anys basat en el consentiment només és lícit si consta el de qui
            en té la pàtria potestat o la tutela (art. 7 LOPDGDD). El formulari no demana cap document, així
            que no podem verificar l’edat; ens fiem de la declaració que fas en marcar la casella. Si ets
            menor de 14 anys, demana a una persona adulta que enviï la proposta per tu. Si tenim notícia que
            una proposta l’ha enviada una persona menor de 14 anys, l’esborrarem. Els pares, mares i tutors
            poden exercir en nom d’una persona menor de 14 anys els drets de l’apartat 11 (art. 12.6 LOPDGDD).
          </p>
          <p>
            A «Jo també ho dic» no demanem l’edat: només s’envia el refrany, el poble triat de la llista i
            l’acceptació de la cessió, sense cap dada que t’identifiqui.
          </p>
        </Seccio>

        <Seccio titol="9. Persones moderadores">
          <p>
            L’Atles té un panell intern, no públic, per revisar les propostes. Hi accedeixen només les
            persones moderadores, amb un enllaç que reben per correu electrònic (autenticació de Supabase; el
            registre és tancat). Per a cada moderador desem el correu electrònic, un identificador intern, la
            decisió presa en cada proposta (acceptada o rebutjada) i la data. La base jurídica és l’interès
            legítim de l’Associació a mantenir la traçabilitat i la seguretat del procés de moderació (art.
            6.1.f RGPD). Es conserven mentre la persona tingui accés al panell i {CONSERVACIO.moderadors}{" "}
            després de perdre’l. Passat aquest termini, una tasca programada diària n’esborra el compte i el
            correu; les decisions que va prendre es queden només amb la data i l’estat, sense cap
            identificador de la persona.
          </p>
          <p>
            Per mantenir la sessió, el panell fa servir galetes tècniques de sessió (
            <code>__Host-atles-panell</code> i <code>__Host-atles-panell-pkce</code>) que només s’envien a les
            persones moderadores i són imprescindibles per a l’accés. No hi ha galeta de refresc: la sessió
            caduca i cal tornar a demanar un enllaç. Les persones que només consulten el lloc no en reben cap.
          </p>
          <p>
            Per demanar l’enllaç d’accés, el panell també fa servir Cloudflare Turnstile (apartat 6, amb el
            mateix botó «Verifica que ets humà») i un límit de peticions per codi tècnic derivat de la IP
            (apartat 5): es desa el mateix codi, amb la mateixa sal diària, i s’esborra en dos dies.
          </p>
        </Seccio>

        <Seccio titol="10. Qui més intervé i transferències internacionals">
          <Fitxes files={INTERVENEN} />
          <p>
            Pots demanar-nos una còpia de les garanties de les transferències (art. 13.1.f RGPD) escrivint a{" "}
            {RESPONSABLE.correu}. No venem les teves dades ni les cedim a altres empreses per a publicitat.
          </p>
        </Seccio>

        <Seccio titol="11. Els teus drets">
          <p>
            Pots exercir els drets d’accés, rectificació, supressió, limitació del tractament, oposició (en
            els tractaments basats en l’interès legítim) i portabilitat (arts. 15 a 22 RGPD), i retirar el
            consentiment en qualsevol moment, escrivint a <strong>{RESPONSABLE.correu}</strong>. Respondrem en
            el termini d’un mes (art. 12.3 RGPD).
          </p>
          <p>
            Com que no desem el teu nom, el teu correu ni la teva IP, normalment no podem saber quin text és
            teu. Per això, si vols exercir un dret sobre el teu significat, la teva variant o el teu refrany,
            indica’ns el refrany, el text exacte que vas enviar i la data aproximada: amb aquestes dades
            podrem localitzar-lo (art. 11.2 RGPD). Una resposta de «Jo també ho dic» només conté el refrany i
            el poble, i no la podem lligar amb tu. El codi tècnic de l’apartat 5 s’esborra sol en dos dies i
            després ja no es pot lligar amb tu.
          </p>
          <p>
            Si consideres que tractem malament les teves dades, pots presentar una reclamació davant l’
            <a href="https://www.aepd.es">Agència Espanyola de Protecció de Dades (AEPD)</a> (art. 77 RGPD),
            sense perjudici de qualsevol altra via administrativa o judicial.
          </p>
        </Seccio>

        <Seccio titol="12. Donacions: PayPal">
          <p>
            La pàgina de donacions té un enllaç a PayPal. Només en clicar-lo s’obre PayPal, que tracta les
            teves dades segons la seva pròpia política de privacitat. L’Atles no rep ni desa cap dada de
            pagament, i aquest enllaç no afegeix cap galeta al lloc.
          </p>
        </Seccio>

        <Seccio titol="13. Fonts de les dites">
          <p>
            Les dites venen de <a href="https://ca.wikiquote.org">Viquidites</a> i es publiquen amb la
            llicència CC BY-SA 4.0.
          </p>
        </Seccio>

        <Seccio titol="14. Canvis">
          <p>
            Si canviem aquesta política, en publicarem la versió nova en aquesta pàgina amb la data
            d’actualització.
          </p>
        </Seccio>
      </div>
    </Pagina>
  );
}
