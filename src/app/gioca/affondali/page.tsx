"use client";

import { GiocoAffondali } from "@/components/giochi/tavolo/affondali";
import { SoloNelBrowser } from "@/components/solo-nel-browser";

export default function Pagina() {
  return <SoloNelBrowser>{() => <GiocoAffondali />}</SoloNelBrowser>;
}
