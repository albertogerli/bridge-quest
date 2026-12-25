"use client";

import { useSegnali } from "@/components/giochi/esercizi/segnali";
import { SerieDomande } from "@/components/giochi/serie-domande";

export default function Pagina() {
  return <SerieDomande {...useSegnali()} />;
}
