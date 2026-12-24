import { MANO_ESEMPIO, Ventaglio } from "@/components/bridge/ventaglio";

/** Una mano sul panno, nel primo passo di ogni modulo: i passi brevi non restano vuoti. */
export function BridgeTableIllustration() {
  return (
    <div className="panno-bg mt-8 overflow-hidden rounded-3xl px-4 py-7 shadow-lg" aria-hidden="true">
      <div className="mx-auto max-w-sm"><Ventaglio carte={MANO_ESEMPIO} /></div>
    </div>
  );
}
