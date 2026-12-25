"use client";

import { GiocoFinale } from "@/components/giochi/tavolo/finale";
import { SoloNelBrowser } from "@/components/solo-nel-browser";

export default function Pagina() {
  return <SoloNelBrowser>{() => <GiocoFinale />}</SoloNelBrowser>;
}
