"use client";

import { GiocoDetective } from "@/components/giochi/tavolo/detective";
import { SoloNelBrowser } from "@/components/solo-nel-browser";

export default function Pagina() {
  return <SoloNelBrowser>{() => <GiocoDetective />}</SoloNelBrowser>;
}
