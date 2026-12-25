"use client";

import { useCosaApri } from "@/components/giochi/esercizi/cosa-apri";
import { SerieDomande } from "@/components/giochi/serie-domande";

export default function Pagina() {
  return <SerieDomande {...useCosaApri()} />;
}
