"use client";

import { useImpasse } from "@/components/giochi/esercizi/impasse";
import { SerieDomande } from "@/components/giochi/serie-domande";

export default function Pagina() {
  return <SerieDomande {...useImpasse()} />;
}
