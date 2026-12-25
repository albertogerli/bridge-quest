"use client";

import { useQualeContratto } from "@/components/giochi/esercizi/quale-contratto";
import { SerieDomande } from "@/components/giochi/serie-domande";

export default function Pagina() {
  return <SerieDomande {...useQualeContratto()} />;
}
