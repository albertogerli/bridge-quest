"use client";

import { useSyncExternalStore, type ReactNode } from "react";

const maiCambia = () => () => {};

/** Per i giochi che nascono dal caso o dalla memoria del telefono: sul server non c'è niente da disegnare. */
export function SoloNelBrowser({ children }: { children: () => ReactNode }) {
  const qui = useSyncExternalStore(maiCambia, () => true, () => false);
  return qui ? children() : <div className="min-h-[60dvh]" />;
}
