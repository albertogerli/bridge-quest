"use client";

import { useCallback } from "react";
import { useT } from "@/contexts/traduzioni-provider";
import { bidAriaLabel } from "@/lib/card-labels";

/**
 * L'etichetta parlata di una dichiarazione, nella lingua di chi ascolta:
 * «1 fiori» in italiano, «1 clubs» sotto /en. `bidAriaLabel` da sola è sempre
 * in italiano: un lettore di schermo inglese sentiva «Bid 1 fiori».
 */
export function useEtichettaDichiarazione() {
  const t = useT();
  return useCallback(
    (bid: string) => {
      const etichetta = bidAriaLabel(bid);
      const conLivello = /^([1-7]) (.+)$/.exec(etichetta);
      return conLivello ? `${conLivello[1]} ${t(conLivello[2])}` : etichetta && t(etichetta);
    },
    [t],
  );
}
