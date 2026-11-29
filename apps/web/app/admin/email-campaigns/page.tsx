"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { api } from "../../../utils/api";
import { useTranslation } from "../../../src/i18n/useTranslation";

type Template = { id: string; name: string; type: string; language: string; subject: string; body: string };
type PromoCode = {
  id: string;
  code: string;
  name: string;
  rewardType: "COINS" | "PREMIUM_DAYS";
  rewardAmount: number;
  expiresAt: string | null;
  active: boolean;
};
type Campaign = {
  id: string;
  name: string;
  status: string;
  audience: string;
  scheduledAt: string | null;
  template: Template;
  promoCode: PromoCode | null;
  _count?: { logs: number };
};

const usesPromo = (template?: Template) =>
  Boolean(template && /\{\{promo[A-Za-z]*\}\}/.test(template.subject + template.body));
const isUsable = (promo: PromoCode) =>
  promo.active && (!promo.expiresAt || new Date(promo.expiresAt) > new Date());
const rewardLabel = (promo: PromoCode) =>
  promo.rewardType === "PREMIUM_DAYS" ? `${promo.rewardAmount} días de Pro` : `${promo.rewardAmount} monedas`;
const STATUS_LABEL: Record<string, string> = {
  DRAFT: "Borrador",
  SCHEDULED: "Programada",
  SENT: "Enviada",
  CANCELLED: "Cancelada",
};

const audiences = ["ALL_USERS", "PREMIUM_USERS", "FREE_USERS", "ACTIVE_USERS", "INACTIVE_USERS", "CERTIFICATE_HOLDERS"];
const roles = ["", "STUDENT", "ADMIN"];
const languages = ["", "es", "en"];

export default function EmailCampaignsAdminPage() {
  const t = useTranslation();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [promos, setPromos] = useState<PromoCode[]>([]);
  const [form, setForm] = useState({
    promoCodeId: "",
    templateId: "",
    name: "",
    audience: "ALL_USERS",
    scheduledAt: "",
    role: "",
    language: "",
    country: "",
  });

  const load = async () => {
    const [templateData, campaignData, promoData] = await Promise.all([
      api.get<Template[]>("/email/admin/templates"),
      api.get<Campaign[]>("/email/admin/campaigns"),
      api.get<PromoCode[] | { items: PromoCode[] }>("/admin/promo-codes").catch(() => [] as PromoCode[]),
    ]);
    setTemplates(templateData);
    setCampaigns(campaignData);
    setPromos(Array.isArray(promoData) ? promoData : promoData.items ?? []);
    setForm((current) => ({ ...current, templateId: current.templateId || templateData[0]?.id || "" }));
  };
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const selectedTemplate = useMemo(
    () => templates.find((template) => template.id === form.templateId),
    [templates, form.templateId],
  );
  const needsPromo = usesPromo(selectedTemplate);
  const usablePromos = promos.filter(isUsable);

  const create = async () => {
    try {
      await api.post("/email/admin/campaigns", {
        ...form,
        promoCodeId: needsPromo ? form.promoCodeId || undefined : undefined,
        // datetime-local viene sin zona: se manda como hora local del admin.
        scheduledAt: form.scheduledAt ? new Date(form.scheduledAt).toISOString() : undefined,
        role: form.role || undefined,
        language: form.language || undefined,
        country: form.country || undefined,
      });
      toast.success(form.scheduledAt ? "Campaña programada" : "Borrador guardado");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo guardar la campaña");
    }
  };

  const sendNow = async (campaign: Campaign) => {
    try {
      const result = await api.post<{ queued: number }>(`/email/admin/campaigns/${campaign.id}/send`);
      toast.success(`Enviando a ${result.queued} personas`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo enviar la campaña");
    }
  };

  return (
    <div className="space-y-8 p-10 text-white">
      <h1 className="text-3xl font-black text-yellow-400">{t("admin.emailCampaignsTitle")}</h1>
      <div className="grid gap-3 rounded border border-zinc-800 bg-[#111] p-5">
        <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t("admin.campaignNamePlaceholder")} className="rounded bg-black p-3" />
        <select value={form.templateId} onChange={(e) => setForm({ ...form, templateId: e.target.value })} className="rounded bg-black p-3">
          {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
        </select>
        {needsPromo && (
          <div className="grid gap-2 rounded border border-yellow-400/40 bg-yellow-400/5 p-3">
            <label htmlFor="campaign-promo" className="text-sm font-bold text-yellow-300">
              Este correo lleva un cupón. Elige qué código recibe la gente:
            </label>
            <select
              id="campaign-promo"
              value={form.promoCodeId}
              onChange={(e) => setForm({ ...form, promoCodeId: e.target.value })}
              className="rounded bg-black p-3"
            >
              <option value="">Elegir código promocional</option>
              {usablePromos.map((promo) => (
                <option key={promo.id} value={promo.id}>
                  {promo.code} · {rewardLabel(promo)}
                  {promo.expiresAt ? ` · vence ${new Date(promo.expiresAt).toLocaleDateString("es-CO")}` : ""}
                </option>
              ))}
            </select>
            {usablePromos.length === 0 && (
              <p className="text-sm text-zinc-400">
                No hay códigos vigentes. Crea uno en <a href="/admin/promo-codes" className="underline">Códigos promocionales</a>.
              </p>
            )}
          </div>
        )}
        <select value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })} className="rounded bg-black p-3">
          {audiences.map((audience) => <option key={audience}>{audience}</option>)}
        </select>
        <div className="grid gap-3 sm:grid-cols-3">
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="rounded bg-black p-3">
            {roles.map((role) => <option key={role} value={role}>{role || t("admin.filterAnyRole")}</option>)}
          </select>
          <select value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })} className="rounded bg-black p-3">
            {languages.map((language) => <option key={language} value={language}>{language || t("admin.filterAnyLanguage")}</option>)}
          </select>
          <input
            value={form.country}
            onChange={(e) => setForm({ ...form, country: e.target.value })}
            placeholder={t("admin.filterCountryPlaceholder")}
            className="rounded bg-black p-3"
          />
        </div>
        <input type="datetime-local" value={form.scheduledAt} onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })} className="rounded bg-black p-3" />
        <p className="text-xs text-zinc-500">Si pones fecha y hora, la campaña sale sola a esa hora. Sin fecha, queda como borrador.</p>
        <button
          onClick={create}
          disabled={needsPromo && !form.promoCodeId}
          className="rounded bg-yellow-400 px-4 py-3 font-bold text-black disabled:opacity-50"
        >
          {t("admin.saveDraftScheduleButton")}
        </button>
      </div>
      {campaigns.map((campaign) => (
        <div key={campaign.id} className="flex items-center justify-between rounded border border-zinc-800 bg-[#111] p-4">
          <div>
            <p className="font-black">{campaign.name}</p>
            <p className="text-sm text-zinc-400">
              {campaign.template?.name} · {campaign.audience} · {STATUS_LABEL[campaign.status] ?? campaign.status}
              {campaign.status === "SCHEDULED" && campaign.scheduledAt
                ? ` · sale el ${new Date(campaign.scheduledAt).toLocaleString("es-CO")}`
                : ""}
              {campaign._count ? ` · ${campaign._count.logs} enviados` : ""}
            </p>
            {campaign.promoCode && (
              <p className="text-xs text-yellow-300">Cupón {campaign.promoCode.code} · {rewardLabel(campaign.promoCode)}</p>
            )}
          </div>
          {campaign.status !== "SENT" && (
            <button onClick={() => void sendNow(campaign)} className="rounded bg-yellow-400 px-3 py-2 font-bold text-black">
              {t("admin.sendNowButton")}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
