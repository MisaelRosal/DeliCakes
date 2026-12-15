"use client";

import { useCallback, useEffect, useState } from "react";

export type FeedbackKind = "success" | "error";
export type Feedback = { kind: FeedbackKind; text: string };
export type ActionFeedbackState = { error?: string; success?: string };

const DEFAULT_DURATION = 5000;

/**
 * Guarda un aviso temporal que se oculta solo después de `duration` ms.
 * Sirve para que los mensajes de las server actions no se queden en pantalla
 * hasta recargar la página.
 */
export function useTransientFeedback(duration = DEFAULT_DURATION) {
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const show = useCallback((kind: FeedbackKind, text: string) => {
    setFeedback({ kind, text });
  }, []);

  const clear = useCallback(() => setFeedback(null), []);

  useEffect(() => {
    if (!feedback) return;

    const timeout = window.setTimeout(() => setFeedback(null), duration);
    return () => window.clearTimeout(timeout);
  }, [feedback, duration]);

  return { feedback, show, clear };
}

/**
 * Publica el resultado de un `useActionState` como aviso temporal.
 * Cada respuesta nueva (aunque el texto se repita) reinicia el temporizador
 * porque el estado de la acción cambia de identidad.
 */
export function useActionFeedback(
  state: ActionFeedbackState | null | undefined,
  show: (kind: FeedbackKind, text: string) => void,
) {
  useEffect(() => {
    if (state?.error) {
      show("error", state.error);
    } else if (state?.success) {
      show("success", state.success);
    }
  }, [state, show]);
}

export function FeedbackBanner({
  feedback,
  onClose,
  className = "",
}: {
  feedback: Feedback | null;
  onClose: () => void;
  className?: string;
}) {
  if (!feedback) return null;

  const isError = feedback.kind === "error";

  return (
    <div
      role={isError ? "alert" : "status"}
      className={`flex items-start justify-between gap-3 rounded-lg border px-3 py-2 text-sm ${
        isError
          ? "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-400"
          : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-400"
      } ${className}`}
    >
      <span>{feedback.text}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Cerrar aviso"
        className="-mr-1 shrink-0 rounded px-1 text-base leading-none opacity-60 transition hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-current"
      >
        ×
      </button>
    </div>
  );
}
