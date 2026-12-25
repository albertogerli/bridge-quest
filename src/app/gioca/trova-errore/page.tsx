"use client";

import { useTrovaErrore } from "@/components/giochi/esercizi/trova-errore";
import { SerieDomande } from "@/components/giochi/serie-domande";

export default function Pagina() {
  return <SerieDomande {...useTrovaErrore()} />;
}
