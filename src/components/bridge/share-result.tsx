"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useT } from "@/contexts/traduzioni-provider";
import { useContrattoLeggibile } from "@/hooks/use-contratto-leggibile";

interface ShareResultProps {
  contract: string;
  tricksMade: number;
  tricksNeeded: number;
  result: number; // +N or -N relative to contract
  stars: number;  // 1-5 (or 1-3 depending on context)
  defended?: boolean; // true when the human defended (setting the contract = success)
}

function buildShareText({
  contract,
  tricksMade,
  tricksNeeded,
  result,
  stars,
  defended,
}: ShareResultProps, t: ReturnType<typeof useT>): string {
  const maxStars = Math.max(stars, 1);
  const starString = Array.from({ length: maxStars }, () => "\u2B50").join("");
  const emptyStars = Math.max(0, 3 - maxStars);
  const grayStars = emptyStars > 0 ? Array.from({ length: emptyStars }, () => "\u2606").join("") : "";

  const success = defended ? result < 0 : result >= 0;
  const resultEmoji = success ? "\u2705" : "\u274C";
  const verdict = defended
    ? result < 0
      ? t("Contratto battuto di {n}!", { n: Math.abs(result) })
      : result === 0
        ? t("Contratto non battuto")
        : t("Mantenuto +{n}", { n: result })
    : result > 0
      ? t("Fatto +{n}!", { n: result })
      : result === 0
        ? t("Contratto fatto!")
        : t("Caduto di {n}", { n: Math.abs(result) });

  const lines = [
    `\uD83C\uDCCF ${t("FIGB BridgeLab - Sfida del Bridge!")}`,
    `${t("Contratto: {n} · Risultato: {m}/{k} prese", { n: contract, m: tricksMade, k: tricksNeeded })} ${resultEmoji}`,
    `${starString}${grayStars} ${verdict}`,
    `${t("Riesci a fare meglio?")} \uD83D\uDC49 bridgelab.it`,
  ];

  return lines.join("\n");
}

export function ShareResult(props: ShareResultProps) {
  const contrattoLeggibile = useContrattoLeggibile();
  const t = useT();
  const { contract, tricksMade, tricksNeeded, result, stars, defended } = props;
  const [copied, setCopied] = useState(false);

  const shareText = buildShareText({ ...props, contract: contrattoLeggibile(props.contract) }, t);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback for older browsers
      const textarea = document.createElement("textarea");
      textarea.value = shareText;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  }, [shareText]);

  const handleShare = useCallback(async () => {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: t("FIGB BridgeLab - Il mio risultato"),
          text: shareText,
        });
      } catch (err: unknown) {
        // User cancelled share - not an error
        if (err instanceof Error && err.name === "AbortError") return;
        // Fallback to copy
        handleCopy();
      }
    } else {
      // No Web Share API - fall back to copy
      handleCopy();
    }
  }, [shareText, handleCopy, t]);

  const made = defended ? result < 0 : result >= 0;
  const maxStars = Math.max(stars, 1);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 1.0 }}
      className="w-full"
    >
      {/* Card Preview */}
      <div className="rounded-2xl overflow-hidden border border-gray-200 shadow-sm">
        {/* Gradient header */}
        <div className="bg-primary px-5 py-4 text-white">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-lg">{"\uD83C\uDCCF"}</span>
            <span className="text-sm font-bold tracking-wide">{t("FIGB BridgeLab")}</span>
          </div>
          <p className="text-xs text-white/70 font-medium">{t("Sfida del Bridge")}</p>
        </div>

        {/* Result body */}
        <div className="bg-white px-5 py-4 space-y-3">
          {/* Contract + Tricks */}
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">{t("Contratto")}</p>
              <p className="text-xl font-black text-gray-900">{contrattoLeggibile(contract)}</p>
            </div>
            <div className="text-right">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">{t("Prese")}</p>
              <p className={`text-xl font-black ${made ? "text-emerald-600" : "text-red-500"}`}>
                {tricksMade}/{tricksNeeded}
              </p>
            </div>
          </div>

          {/* Stars + Verdict */}
          <div className="flex items-center gap-3">
            <div className="flex gap-0.5">
              {[1, 2, 3].map((s) => (
                <span
                  key={s}
                  className={`text-lg ${s <= maxStars ? "" : "grayscale opacity-30"}`}
                >
                  {"\u2B50"}
                </span>
              ))}
            </div>
            <span className={`text-sm font-bold ${made ? "text-emerald-700" : "text-red-600"}`}>
              {defended
                ? result < 0
                  ? t("Battuto di {n}!", { n: Math.abs(result) })
                  : result === 0
                    ? t("Non battuto")
                    : t("Mantenuto +{n}", { n: result })
                : result > 0
                  ? t("Fatto +{n}!", { n: result })
                  : result === 0
                    ? t("Contratto fatto!")
                    : t("Caduto di {n}", { n: Math.abs(result) })}
            </span>
          </div>

          {/* URL hint */}
          <p className="text-xs text-gray-400">bridgelab.it</p>
        </div>
      </div>

      {/* Share + Copy buttons */}
      <div className="flex gap-3 mt-3">
        <button
          onClick={handleShare}
          className="flex-1 flex items-center justify-center gap-2 h-11 rounded-xl bg-[#003DA5] hover:bg-[#002E7A] text-white text-sm font-bold transition-colors shadow-sm"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
            <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
            <polyline points="16 6 12 2 8 6" />
            <line x1="12" y1="2" x2="12" y2="15" />
          </svg>
          {t("Condividi")}
        </button>
        <button
          onClick={handleCopy}
          className="flex-1 flex items-center justify-center gap-2 h-11 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-sm font-bold transition-colors"
        >
          {copied ? (
            <>
              <svg className="h-4 w-4 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <span className="text-emerald-600">{t("Copiato!")}</span>
            </>
          ) : (
            <>
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
              {t("Copia")}
            </>
          )}
        </button>
      </div>

      {/* Toast feedback */}
      <AnimatePresence>
        {copied && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mt-2 text-center"
          >
            <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 text-xs font-bold rounded-full px-3 py-1.5">
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                <polyline points="20 6 9 17 4 12" />
              </svg>
              {t("Testo copiato negli appunti!")}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
