"use client";

import { GiocoScalata } from "@/components/giochi/tavolo/scalata";
import { SoloNelBrowser } from "@/components/solo-nel-browser";

export default function Pagina() {
  return <SoloNelBrowser>{() => <GiocoScalata />}</SoloNelBrowser>;
}
