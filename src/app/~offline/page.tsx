"use client";

import { useT } from "@/contexts/traduzioni-provider";
import { MANO_ESEMPIO, Ventaglio } from "@/components/bridge/ventaglio";

export default function OfflinePage() {
  const t = useT();
  return (
    <div className="min-h-screen flex flex-col items-center justify-center panno-bg px-6 text-center text-white">
      <div className="mb-6 w-full max-w-sm"><Ventaglio carte={MANO_ESEMPIO} /></div>
      <h1 className="text-3xl font-bold font-display mb-2">
        {t("Sei offline")}
      </h1>
      <p className="text-lg text-white/90 max-w-xs mb-8">
        {t("Connettiti a Internet per continuare a giocare a BridgeLab.")}
      </p>
      <button
        onClick={() => window.location.reload()}
        className="min-h-13 px-8 rounded-full bg-white text-lg font-bold text-[#1a1a2e] shadow-xl transition-transform active:scale-[0.97]"
      >
        {t("Riprova")}
      </button>
    </div>
  );
}
