"use client";

import { useContaVeloce } from "@/components/giochi/esercizi/conta-veloce";
import { SerieDomande } from "@/components/giochi/serie-domande";

export default function Pagina() {
  return <SerieDomande {...useContaVeloce()} />;
}
