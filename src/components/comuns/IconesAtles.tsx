interface PropsIcona {
  className?: string | undefined;
}

const SILUETES: Readonly<Record<string, string>> = {
  mallorca: "M38.9,16.8L41.8,18.2L42.8,18.7L42.9,20L42.3,22.2L41.5,23.1L40.5,23.8L40.7,25.2L37.9,28.2L36.5,32.8L34.4,35.4L30,38.4L29,39.4L27.9,37.8L26.8,36.8L26.7,35.9L25.3,35.1L24.3,35.4L21.1,35.2L18.9,33.6L18,30.9L18.7,29.1L17.3,27.3L15.3,26.4L12.4,27.9L11.6,29.6L9.8,30.6L9.1,29.3L8.5,27.6L7.5,27.6L6.4,28.2L5.8,27.2L5,25.9L5.2,24.3L8.4,22.7L10.6,20.5L11.8,20.1L13,19.4L14.2,18.1L15,17.4L16,16.6L17.2,15.3L18.4,14.7L19.3,13.9L20.2,13.5L21.3,12.9L22.7,12.4L25.7,10.7L29.5,10.1L33.5,9.2L32.2,10.2L31.3,10.9L30.2,12.5L34,12L33.6,13.1L32.5,14.1L31.2,14.7L31.6,16.6L33.5,18.1L36.8,18.3L38.5,17Z",
  valencia: "M34.8,7.5L34.1,8.6L32.9,10.9L32,11.9L30.8,13.7L29.9,14.3L29.2,15.7L28.3,16.9L26.4,18.2L25.6,17.6L24.9,18.3L23.6,17.6L22.7,18.3L22.3,17L21.1,16.6L20.5,15.9L20.8,14.9L21.4,14.2L22.8,13.8L23.2,12.8L23.4,11.9L24.3,11.5L25.1,11L25.6,10.1L26.1,9.3L26.4,8.2L26.2,7.2L25.7,6.4L25.5,5.5L26.8,5.1L27.3,4L28.5,4.7L29.5,4.8L30.8,4.8L31.7,4.9L32.3,6.1L33.3,6.4L34,7.1ZM27.2,18.7L26.9,19.6L26.3,20.5L25.8,21.9L25.9,23.2L26.7,25.5L26.9,26.9L27.3,27.9L28,29.1L26.8,30.4L24.8,30.9L23.3,31.7L22.6,32.5L21.5,31.8L20.6,31.9L19.7,31.5L19.5,30.4L19,29.2L17.7,29.3L16.1,27.9L16.2,26.8L16.7,25.8L16.8,24.9L15.4,23.9L14.3,23.4L13.6,22.8L13.4,21.8L13.4,20.9L14.2,19.7L15,19.1L15.9,19.1L16.3,17.7L16.6,16.4L17.2,15.2L18.5,15.1L19.5,15.4L19.7,16.4L20.9,16.5L21.5,17.2L22.4,17.6L24.2,18.5L25.2,17.8L27.2,18.7ZM15.5,12L16.1,12.8L17.4,13.4L17.2,14.6L16.2,14.8L14.9,14.6L14.4,13.4L15.3,12.7ZM28.9,30L30.4,30.5L31.2,31.1L31.7,31.9L30.8,32.6L30,33.2L29.1,33.5L28.6,34.5L27.4,34.8L25.6,35.7L25,36.6L24.3,37.2L23.9,39.1L23,39.4L22.4,40.9L22.3,42L21.7,42.7L21.2,43.9L19.9,43.1L19.3,42.2L18.7,41.2L18.4,40.3L18.9,39.3L19,38.4L18.7,37.5L17.8,36.9L18,35.9L18.5,34.7L18.6,33.1L19.7,32.7L19.2,31.7L20.2,31.6L21.5,31.8L22.6,32.5L23.9,31.9L24.8,30.9L26.8,30.4Z",
  menorca: "M39.7,26L41.4,29.7L41.5,31.1L40.8,30.1L39.7,29.3L36,35.6L20.3,26L15.3,25L7.9,25.1L8.2,22.7L9.2,20.9L7.3,19.9L6,18.3L6.3,17.4L7.3,15.2L13.6,14.9L22.8,14.3L24.5,13.8L26.4,12.4L27.1,14.2L28.5,15.6L28.4,16.9L29.3,17L30.4,15.4L30.8,13.7L30.9,15.4L33.2,17.2L33.9,18.3L35,19.2L36.4,19.7L37.7,22.1L36.4,23.9L38.5,24.3L39.7,26Z",
  catalunya: "M10.8,4.3L12,4.5L13.2,5.1L14.4,5.4L15.7,5.6L16.3,6.5L18.6,6.6L19.4,7.4L19.8,8.4L19.7,9.8L20.1,11.3L21,11.5L22.7,10.8L23.6,10.2L23.8,11.2L24.8,11.7L25.1,12.7L23.7,13.9L23.3,15.2L23.9,16L23.7,17L23.3,18.1L23.6,19.2L22.7,19.6L22.4,20.6L22.6,21.7L21.6,22.9L20.7,22.6L19.8,22.4L19.7,23.9L20.1,25L19.6,26.1L17.2,26.1L16.7,27L16.2,27.8L14.9,28.9L14,29.8L12.9,30L11.2,30.4L9.4,30.7L8.3,30.9L7.5,30.2L7.4,31.1L6.4,31.9L6.6,30.1L6.2,28.9L6.3,27.7L7.1,27.2L7.4,26.3L6.5,25.7L6,24.5L6.7,23.5L7.6,22.9L8.2,22.1L9.1,21.3L9.4,20.3L9.6,19.4L10.2,18.6L10.6,17.3L10.9,16.2L11,15L11.3,13.9L11.4,12.1L11,11.2L11.1,10.3L11.5,9.2L11.2,8.2L10.3,6.9L10,5.9L10.2,5L10.8,4.3ZM23.6,10.4L24.6,10.6L25.6,11.2L26.5,11.6L26.8,12.5L27.7,12.8L28.6,12.2L30.4,11.5L32,12.2L32.9,12.8L33.8,13.3L35.1,13L36.3,11.8L37.5,11.6L38.5,11.1L39.8,10.8L40.6,11.3L41.7,11.5L42.2,12.3L42.8,13L44,13.3L43.5,14.5L42.6,14.7L41.6,14.7L41.5,15.7L42.2,16.9L42.7,17.7L42.6,19L42.4,20.7L41.9,21.5L41,21.8L39.1,23.7L37.9,24L36.9,24.4L36.8,23.3L35.4,23.4L32.8,22.2L31.7,22.1L31.4,20.9L32.3,21L33.1,20.2L33.6,18.7L33.1,17.6L31.4,16.9L30.1,16.5L28.9,16.8L28,16.4L27.8,15.3L27.8,14.3L26.5,13.4L25.3,13.6L24.9,12.4L24,11.4L23.6,10.4ZM37.2,24.9L33,26.7L32,27.5L30.7,28.2L29.7,29.8L28.9,30.7L27.5,31.3L25.8,31.6L22.5,32.5L21.9,31.7L21.8,30.2L20.7,28.9L20.4,27.5L19.6,27L20.1,26.2L19.3,25.6L20.1,24.9L19.8,22.5L21.1,22.6L22.6,21.6L22.7,20L23.5,19.3L22.9,18.6L23.3,17.5L23.5,16.6L23.9,15.6L23.2,14.6L25.3,13.6L26.5,13.4L27.6,13.7L27.6,14.9L28,16.4L28.9,16.8L29.9,16.6L30.8,16.4L32.4,17.4L33.5,18L32.9,19.7L32.9,20.8L31.6,20.7L31.7,22.1L32.8,22.2L35.4,23.4L36.8,23.3L36.9,24.2ZM22.5,32.5L18.2,33.8L17.2,34.1L16.4,34.6L15.3,34.7L14.4,35.1L12.3,37.5L10.7,39.4L11.6,39.6L12.7,40.3L12.6,41.2L11.5,41.8L10.5,43.1L10.9,41.9L9.5,42.3L8.5,43.7L7.5,43.1L5.9,42.1L5.5,41.2L4.8,40.5L4.8,39.5L5.2,38.4L5.1,37.4L5.5,36.5L5.4,35.5L4.6,34.6L4.7,33.6L5.6,33.1L6,32.2L7.4,31.1L7.5,30.2L8.3,30.9L9,30.3L11.2,30.4L12.1,30.2L14,29.8L14.9,28.9L15.4,27.8L16.7,27.6L17,26.2L19.6,26.1L19.7,27.2L20.7,27.7L20.6,28.6L21.4,29.3L22,30.7L21.9,31.6Z",
};

function normalitzaClau(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function IconaTema({ slug, className }: { slug: string } & PropsIcona) {
  const clau = normalitzaClau(slug);
  const propsComuns = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "var(--atles-terracotta)",
    strokeWidth: 1.5,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true as const,
  };

  if (clau.includes("municipi") || clau.includes("poble") || clau.includes("ciutat")) {
    return (
      <svg {...propsComuns}>
        <path d="M12 3l-6 5v12h12V8l-6-5z" fill="var(--atles-paper-base)" />
        <path d="M9 20v-6h6v6" />
        <path d="M12 3v3" />
        <path d="M10.5 5h3" />
        <path d="M3 20h18" />
      </svg>
    );
  }
  if (clau.includes("aliment") || clau.includes("menjar") || clau.includes("gastronomia")) {
    return (
      <svg {...propsComuns}>
        <path d="M4 13h16a7 7 0 0 1-14 0z" fill="var(--atles-paper-base)" />
        <path d="M7 13c0-3 2-6 5-8 3 2 5 5 5 8" />
        <path d="M12 5v8" />
        <path d="M8 20h8" />
      </svg>
    );
  }
  if (clau.includes("sant")) {
    return (
      <svg {...propsComuns}>
        <circle cx="12" cy="8" r="3.5" fill="var(--atles-paper-base)" />
        <circle cx="12" cy="8" r="6" stroke="var(--atles-gold)" strokeDasharray="2 2" />
        <path d="M6 20c0-3.5 2.7-6 6-6s6 2.5 6 6" />
      </svg>
    );
  }
  if (clau.includes("religio") || clau.includes("esglesia")) {
    return (
      <svg {...propsComuns}>
        <path d="M12 3v18" />
        <path d="M7 8h10" />
        <path d="M5 21h14" />
        <path d="M8 21l2-4h4l2 4" fill="var(--atles-paper-base)" />
      </svg>
    );
  }
  if (clau.includes("anatomia") || clau.includes("cos") || clau.includes("amor")) {
    return (
      <svg {...propsComuns}>
        <path
          d="M12 20c-4.5-3-7.5-6-7.5-9.8A4.2 4.2 0 0 1 12 7.5a4.2 4.2 0 0 1 7.5 2.7C19.5 14 16.5 17 12 20z"
          fill="var(--atles-paper-base)"
        />
      </svg>
    );
  }
  if (clau.includes("mes") || clau.includes("any") || clau.includes("calendari") || clau.includes("temps")) {
    return (
      <svg {...propsComuns}>
        <rect x="3" y="5" width="18" height="15" rx="2" fill="var(--atles-paper-base)" />
        <path d="M3 10h18" />
        <path d="M8 3v4M16 3v4" />
        <circle cx="8.5" cy="14.5" r="1" fill="var(--atles-gold)" stroke="none" />
        <circle cx="12" cy="14.5" r="1" fill="var(--atles-gold)" stroke="none" />
        <circle cx="15.5" cy="14.5" r="1" fill="var(--atles-gold)" stroke="none" />
      </svg>
    );
  }
  if (clau.includes("mamifer") || clau.includes("animal") || clau.includes("bestia")) {
    return (
      <svg {...propsComuns}>
        <path
          d="M4 15c0-3 2.5-5 6-5h4c2.5 0 4.5 1.5 5 4v5h-2v-3h-2v3h-2v-3H9v3H7v-3l-3-1z"
          fill="var(--atles-paper-base)"
        />
        <path d="M16 10l2-3 2 1-1 3" />
        <circle cx="18" cy="11.5" r="0.6" fill="var(--atles-ink)" stroke="none" />
      </svg>
    );
  }
  if (clau.includes("ofici") || clau.includes("feina") || clau.includes("treball")) {
    return (
      <svg {...propsComuns}>
        <path d="M14.5 6.5l3 3-9.5 9.5-3-3 9.5-9.5z" fill="var(--atles-paper-base)" />
        <path d="M13 5l3-2 5 5-2 3" />
        <path d="M6 6l12 12" />
      </svg>
    );
  }
  return (
    <svg {...propsComuns}>
      <path d="M4 5h16v14H4z" fill="var(--atles-paper-base)" />
      <path d="M8 9h8M8 13h6" />
      <circle cx="16.5" cy="15.5" r="1" fill="var(--atles-gold)" stroke="none" />
    </svg>
  );
}

export function SiluetaTerritori({ slug, nom, className }: { slug: string; nom: string } & PropsIcona) {
  const clau = normalitzaClau(slug || nom);
  const cami =
    SILUETES[clau] ??
    (clau.includes("balear") ? SILUETES["mallorca"] : undefined) ??
    (clau.includes("valenc") ? SILUETES["valencia"] : undefined) ??
    (clau.includes("catalun") ? SILUETES["catalunya"] : undefined);

  if (cami) {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <path
          d={cami}
          fill="var(--atles-silueta-farcit)"
          stroke="var(--atles-gold)"
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle
        cx="24"
        cy="24"
        r="16"
        fill="var(--atles-silueta-farcit)"
        stroke="var(--atles-gold)"
        strokeWidth={1.5}
      />
      <path
        d="M24 13c-4 0-7 3-7 7 0 5.5 7 14 7 14s7-8.5 7-14c0-4-3-7-7-7z"
        fill="var(--atles-card-ivory)"
        stroke="var(--atles-terracotta)"
        strokeWidth={1.6}
      />
      <circle cx="24" cy="20" r="2.2" fill="var(--atles-terracotta)" />
    </svg>
  );
}
