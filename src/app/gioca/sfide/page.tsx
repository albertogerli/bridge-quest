"use client";

import { ChevronRight } from "lucide-react";
import Link from "@/components/link";
import { TestataPagina } from "@/components/testata-pagina";
import { Gettone, type NomeGettone } from "@/components/tre/gettone";
import { useT } from "@/contexts/traduzioni-provider";
import { useNascosti } from "@/hooks/use-permessi";

/**
 * Le sfide fra amici, un ingresso solo. Quello che cambia fra l'una e l'altra
 * è CON CHI si gioca, quindi si sceglie quello. `/gioca/sfida-link` resta per
 * i collegamenti già mandati in giro.
 */
export default function SfidePage() {
  const t = useT();
  const { nascosti } = useNascosti();
  // Come in «Gioca»: chi ha le pagine sociali chiuse non vede gli amici, il resto sì.
  const scelte: { href: string; icona: NomeGettone; titolo: string; testo: string }[] = [
    { href: "/gioca/sfida-amico", icona: "link", titolo: t("Manda un link"), testo: t("Giochi una mano e la mandi a chi vuoi, anche su WhatsApp. Vince chi fa più prese.") },
    { href: "/amici", icona: "amici", titolo: t("Un amico di BridgeLab"), testo: t("1, 4 o 8 mani con il punteggio a IMP, quello dei tornei a squadre.") },
    { href: "/gioca/sfida-coppie", icona: "coppie", titolo: t("Voi due contro un'altra coppia"), testo: t("Dichiarate insieme le stesse smazzate degli avversari. Li troviamo noi, se non li avete.") },
  ];
  return (
    <div className="mx-auto max-w-3xl px-4 pb-10 pt-5 sm:px-6 lg:pt-10">
      <TestataPagina
        titolo={t("Sfida un amico")}
        sotto={t("Le stesse mani per tutti, ognuno quando può. Con chi giochi?")}
        gettone="sfida-amico"
        fondo="cuori"
        indietro={{ href: "/gioca", testo: t("Gioca") }}
      />
      <ul className="mt-5 grid gap-3">
        {scelte.filter((s) => s.href !== "/amici" || !nascosti.has(s.href)).map((s) => (
          <li key={s.href}>
            <Link href={s.href} className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm transition-[transform,border-color] hover:border-primary/40 active:scale-[0.99]">
              <Gettone nome={s.icona} className="size-[60px]" />
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-semibold leading-tight">{s.titolo}</span>
                <span className="mt-1 block text-base text-muted-foreground text-pretty">{s.testo}</span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
