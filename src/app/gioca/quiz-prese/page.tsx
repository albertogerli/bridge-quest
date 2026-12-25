"use client";

import { useQuizPrese } from "@/components/giochi/esercizi/quiz-prese";
import { SerieDomande } from "@/components/giochi/serie-domande";

export default function Pagina() {
  return <SerieDomande {...useQuizPrese()} />;
}
