"use client";

import { useEffect } from "react";
import { MotionConfig } from "motion/react";
import { applicaMazzo } from "@/lib/preferenze-gioco";

/**
 * Le animazioni di Motion rispettano «riduci movimento» del sistema. La regola
 * in `globals.css` copre solo quelle in CSS: senza questo, 160 file animavano
 * lo stesso a chi aveva chiesto di no (24/12/2026).
 */
export function Movimento({ children }: { children: React.ReactNode }) {
  useEffect(() => applicaMazzo(), []);
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
