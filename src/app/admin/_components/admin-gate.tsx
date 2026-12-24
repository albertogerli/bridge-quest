"use client";

import Link from "@/components/link";
import { useT } from "@/contexts/traduzioni-provider";

/** Schermate del gate di accesso alla dashboard admin. */

export function AuthLoadingScreen() {
  const t = useT();
  return (
    <div className="min-h-screen flex items-center justify-center bg-muted">
      <div className="text-center">
        <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm text-muted-foreground mt-4">{t("Caricamento autenticazione...")}</p>
      </div>
    </div>
  );
}

export function ConnectionErrorScreen() {
  const t = useT();
  return (
    <div className="min-h-screen flex items-center justify-center bg-muted px-4">
      <div className="text-center">
        <div className="text-6xl mb-4">&#9888;&#65039;</div>
        <h1 className="text-2xl font-bold text-foreground mb-2">{t("Errore di connessione")}</h1>
        <p className="text-muted-foreground mb-4">{t("Impossibile connettersi a Supabase. Controlla la connessione e riprova.")}</p>
        <Link href="/login" className="text-emerald-600 font-bold hover:underline">
          {t("Vai al login")}
        </Link>
      </div>
    </div>
  );
}

export function ProfileLoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-muted">
      <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

export function AccessDeniedScreen() {
  const t = useT();
  return (
    <div className="min-h-screen flex items-center justify-center bg-muted px-4">
      <div className="text-center">
        <div className="text-6xl mb-4">&#128274;</div>
        <h1 className="text-2xl font-bold text-foreground mb-2">{t("Accesso negato")}</h1>
        <p className="text-muted-foreground mb-6">{t("Questa pagina è riservata agli amministratori.")}</p>
        <Link href="/" className="text-emerald-600 font-bold hover:underline">
          {t("Torna alla home")}
        </Link>
      </div>
    </div>
  );
}
