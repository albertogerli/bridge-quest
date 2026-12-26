import type { Metadata } from "next";
import { testiVetrina } from "@/components/giochi/tavolo/testi-vetrina";
import { rottaDi, type GiocoTavolo } from "@/lib/giochi-tavolo";
import { conLingua } from "@/lib/lingua";
import { linguaServer, tServer } from "@/lib/traduzioni-server";

/** Il riquadro che si vede su WhatsApp quando si manda il link di un gioco: la sua scena, non il logo. */
export async function metadatiGioco(g: GiocoTavolo): Promise<Metadata> {
  const { nome, invito } = testiVetrina(await tServer())[g];
  const lingua = await linguaServer(), rotta = rottaDi(g), url = conLingua(rotta, lingua);
  const images = [{ url: `/3d/giochi/${g}-largo.jpg`, width: 1200, height: 630, alt: nome }];
  return {
    title: nome,
    description: invito,
    alternates: { canonical: url, languages: { it: rotta, en: conLingua(rotta, "en"), "x-default": rotta } },
    openGraph: { title: `${nome} · BridgeLab`, description: invito, url, siteName: "BridgeLab", images, locale: lingua === "en" ? "en_US" : "it_IT", type: "website" },
    twitter: { card: "summary_large_image", title: `${nome} · BridgeLab`, description: invito, images: images.map((i) => i.url) },
  };
}
