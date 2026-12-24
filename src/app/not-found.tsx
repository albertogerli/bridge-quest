import Image from "next/image";
import Link from "@/components/link";
import { tServer } from "@/lib/traduzioni-server";
import { facciaTre } from "@/lib/carta-livello";

/**
 * La pagina che non c'è.
 *
 * È un componente SERVER e traduce con `tServer()`: `useT()` è un hook e qui
 * non gira. Renderla client per poter tradurre sarebbe stato il gesto più
 * corto e il peggiore — una 404 deve arrivare subito e senza JavaScript, ed è
 * anche la pagina che vede chi segue un collegamento vecchio da un motore di
 * ricerca.
 */
export default async function NotFound() {
  const t = await tServer();
  return (
    <div className="relative isolate flex min-h-svh flex-col items-center justify-center overflow-hidden px-6 py-12 text-center text-white">
      <picture>
        <source media="(min-width: 900px)" srcSet="/3d/panno-largo.webp" />
        <img src="/3d/panno-alto.webp" alt="" className="absolute inset-0 -z-10 size-full object-cover" />
      </picture>
      <div className="absolute inset-0 -z-10 bg-black/45" />
      {/* 4, 0, 4: due quattro e una carta coperta nel mezzo, quella che manca. */}
      <div className="mb-8 flex items-center" aria-hidden="true">
        <Image src={facciaTre("spade", "4")} alt="" width={480} height={690} unoptimized className="h-auto w-28 -rotate-12 rounded-[7%] shadow-2xl sm:w-36" />
        <Image src="/3d/carte/dorso.webp" alt="" width={480} height={690} unoptimized className="z-10 -mx-5 h-auto w-28 -translate-y-4 rounded-[7%] shadow-2xl sm:w-36" />
        <Image src={facciaTre("heart", "4")} alt="" width={480} height={690} unoptimized className="h-auto w-28 rotate-12 rounded-[7%] shadow-2xl sm:w-36" />
      </div>
      <h1 className="font-display text-4xl font-bold text-balance sm:text-5xl">{t("Pagina non trovata")}</h1>
      <p className="mt-3 max-w-md text-lg text-white/90 text-pretty">
        {t("Questa carta non è nel mazzo! La pagina che cerchi non esiste o è stata spostata.")}
      </p>
      <Link href="/" className="mt-8 flex h-14 w-full max-w-xs items-center justify-center rounded-full bg-white text-lg font-bold text-[#0a3f2b] shadow-2xl transition-transform active:scale-[0.98]">
        {t("Home")}
      </Link>
      <div className="mt-4 flex gap-6 text-lg font-semibold">
        <Link href="/lezioni" className="flex min-h-11 items-center underline underline-offset-4">{t("Lezioni")}</Link>
        <Link href="/gioca" className="flex min-h-11 items-center underline underline-offset-4">{t("Gioca")}</Link>
      </div>
    </div>
  );
}
