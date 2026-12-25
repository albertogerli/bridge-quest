"use client";

import { useQuizLampo } from "@/components/giochi/esercizi/quiz-lampo";
import { SerieDomande } from "@/components/giochi/serie-domande";

export default function Pagina() {
  return <SerieDomande {...useQuizLampo()} />;
}
