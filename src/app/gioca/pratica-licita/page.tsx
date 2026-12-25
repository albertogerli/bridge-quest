"use client";

import { usePraticaLicita } from "@/components/giochi/esercizi/pratica-licita";
import { SerieDomande } from "@/components/giochi/serie-domande";

export default function Pagina() {
  return <SerieDomande {...usePraticaLicita()} />;
}
