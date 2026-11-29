"use client";

import { useEffect } from "react";
import { toast } from "react-toastify";
import { api } from "@/shared/api/client";
import { useTranslation } from "@/i18n/useTranslation";
import { readGuestLog, syncGuestProgress } from "../guest-progress";
import { AUTH_CHANGED_EVENT } from "../../../../utils/auth";

// Al iniciar sesión (o registrarse), pasa a la cuenta lo que la persona hizo
// sin cuenta en este navegador: así no repite las lecciones al registrarse.
let running = false;

export function GuestProgressSync() {
  const t = useTranslation();
  useEffect(() => {
    const run = async () => {
      if (running) return;
      let token = "";
      try {
        token = localStorage.getItem("token")?.trim() || "";
      } catch {
        return;
      }
      if (!token || readGuestLog().length === 0) return;
      running = true;
      try {
        const saved = await syncGuestProgress((endpoint, body) => api.post(endpoint, body as object));
        if (saved > 0) toast.success(t("site.guestProgressSaved"));
      } finally {
        running = false;
      }
    };
    void run();
    window.addEventListener(AUTH_CHANGED_EVENT, run);
    return () => window.removeEventListener(AUTH_CHANGED_EVENT, run);
    // t del montaje alcanza: el aviso sale una vez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
