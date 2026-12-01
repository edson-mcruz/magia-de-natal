"use client";

import { useCallback, useEffect, useState } from "react";
import { renderCertificate } from "@/lib/certificate/image";

export type Certificate = {
  status: "loading" | "ready" | "error";
  blob: Blob | null;
  url: string | null;
  retry: () => void;
};

const LOADING = { status: "loading", blob: null, url: null } as const;

/** Gera o PNG do certificado quando `enabled` e o disponibiliza para exibir e salvar. */
export function useCertificate(name: string, enabled: boolean): Certificate {
  const [result, setResult] = useState<Omit<Certificate, "retry">>(LOADING);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let url: string | null = null;

    renderCertificate(name).then(
      (blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setResult({ status: "ready", blob, url });
      },
      (error: unknown) => {
        console.error("Falha ao gerar o certificado:", error);
        if (!cancelled) setResult({ status: "error", blob: null, url: null });
      },
    );

    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [name, enabled, attempt]);

  const retry = useCallback(() => {
    setResult(LOADING);
    setAttempt((n) => n + 1);
  }, []);

  return { ...result, retry };
}
