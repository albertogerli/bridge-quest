"use client";

import { useT } from "@/contexts/traduzioni-provider";
import { RigaLink } from "@/components/home/riga-link";

export function PrimaManoBanner() {
  const t = useT();
  return (
    <RigaLink
      href="/prima-mano"
      icona="prima-mano"
      titolo={t("Hai 5 minuti? Prova Prima Mano")}
      testo={t("Impara le basi del bridge e guadagna +50 XP")}
    />
  );
}
