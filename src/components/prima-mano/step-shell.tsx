import { ReactNode } from "react";
import { useT } from "@/contexts/traduzioni-provider";
import { GlossaryText } from "@/components/beginner/glossary-text";

/** Un passo della prima mano: il titolo sul panno, quello che si fa su un foglio chiaro sotto. */
export function StepShell({
  kicker,
  title,
  body,
  sopra,
  children,
}: {
  kicker: string;
  title: string;
  body: string;
  /** Le carte, sopra il titolo. */
  sopra?: ReactNode;
  children?: ReactNode;
}) {
  const t = useT();
  return (
    <div className="mx-auto max-w-xl lg:max-w-none">
      {sopra && <div className="mb-6 drop-shadow-xl">{sopra}</div>}
      <div className="text-white">
        <p className="text-base font-semibold text-white/85">{t(kicker)}</p>
        <h1 className="mt-1 max-w-[18ch] font-display text-4xl font-bold leading-[1.05] text-balance sm:text-5xl">{title}</h1>
        <p className="mt-3 max-w-xl text-lg leading-7 text-white/90">
          <GlossaryText>{t(body)}</GlossaryText>
        </p>
      </div>
      <div className="mt-6 rounded-3xl bg-card p-4 text-card-foreground shadow-2xl sm:p-6 [&>*:first-child]:mt-0">{children}</div>
    </div>
  );
}
