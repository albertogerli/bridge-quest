"use client";

import { useT } from "@/contexts/traduzioni-provider";
import { RigaLink } from "@/components/home/riga-link";

export function FindAsdBanner() {
  const t = useT();
  return (
    <RigaLink
      href="/trova-circolo"
      icona="circolo"
      titolo={t("Non hai ancora un'associazione?")}
      testo={t("Trova la tua ASD tra le 146 affiliate FIGB")}
    />
  );
}
