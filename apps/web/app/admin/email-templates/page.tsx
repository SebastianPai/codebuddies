"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { api } from "../../../utils/api";
import { useTranslation } from "../../../src/i18n/useTranslation";

function parseVariablesText(text: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const [key, ...rest] = line.split("=");
    const trimmedKey = key?.trim();
    if (trimmedKey && rest.length) result[trimmedKey] = rest.join("=").trim();
  }
  return result;
}

type Preset = {
  type: string;
  name: string;
  subject: string;
  body: string;
  variables: string[];
};

type Template = {
  id: string;
  type: string;
  language: string;
  name: string;
  subject: string;
  body: string;
  variables: string[];
};

const templateTypes = [
  "WELCOME",
  "PREMIUM_ACTIVATED",
  "CERTIFICATE_ISSUED",
  "COIN_PURCHASE",
  "BIRTHDAY",
  "CHRISTMAS",
  "NEW_YEAR",
  "HALLOWEEN",
  "PROMOTION",
  "NEW_COURSE_AVAILABLE",
  "CHRISTMAS_WELCOME",
  "NOCHE_DE_VELITAS",
  "DIA_PROGRAMADOR",
];

export default function EmailTemplatesAdminPage() {
  const t = useTranslation();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [form, setForm] = useState({
    type: "WELCOME",
    language: "es",
    name: "",
    subject: "",
    body: "",
    variables: "username",
  });

  const [testEmail, setTestEmail] = useState("");
  const [testVariables, setTestVariables] = useState("coins=200\npremiumDays=7\npromoCode=HALLOWEEN2026");
  const [sendingTest, setSendingTest] = useState(false);

  const [presets, setPresets] = useState<Preset[]>([]);
  const [previewHtml, setPreviewHtml] = useState("");

  const load = () => api.get<Template[]>("/email/admin/templates").then(setTemplates);
  useEffect(() => {
    void load();
    api.get<Preset[]>("/email/admin/presets").then(setPresets).catch(() => setPresets([]));
  }, []);

  // Vista previa en vivo: el correo tal como llega (con el diseño de marca y
  // datos de ejemplo), medio segundo después de dejar de escribir.
  useEffect(() => {
    if (!form.body.trim()) {
      setPreviewHtml("");
      return;
    }
    const timer = window.setTimeout(() => {
      api
        .post<{ html: string }>("/email/admin/preview", {
          subject: form.subject || "(sin asunto)",
          body: form.body,
          variables: parseVariablesText(testVariables),
        })
        .then((result) => setPreviewHtml(result.html))
        .catch(() => setPreviewHtml(""));
    }, 500);
    return () => window.clearTimeout(timer);
  }, [form.subject, form.body, testVariables]);

  const [applying, setApplying] = useState(false);
  const [confirmApply, setConfirmApply] = useState(false);
  const applyAll = async () => {
    setApplying(true);
    try {
      const result = await api.post<{ created: number; updated: number }>("/email/admin/presets/apply");
      toast.success(`Listo: ${result.created} creados y ${result.updated} actualizados`);
      setConfirmApply(false);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudieron aplicar los diseños");
    } finally {
      setApplying(false);
    }
  };

  const preset = presets.find((item) => item.type === form.type);
  const loadPreset = () => {
    if (!preset) return;
    setForm({
      ...form,
      language: "es",
      name: preset.name,
      subject: preset.subject,
      body: preset.body,
      variables: preset.variables.join(", "),
    });
  };

  const editTemplate = (template: Template) => {
    setForm({
      type: template.type,
      language: template.language,
      name: template.name,
      subject: template.subject,
      body: template.body,
      variables: template.variables.join(", "),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const save = async () => {
    await api.post("/email/admin/templates", {
      ...form,
      variables: form.variables.split(",").map((value) => value.trim()).filter(Boolean),
      active: true,
    });
    await load();
  };

  const sendTest = async () => {
    if (!testEmail) return;
    setSendingTest(true);
    try {
      const result = await api.post<{ success: boolean; error?: string }>("/email/admin/test-send", {
        to: testEmail,
        type: form.type,
        language: form.language,
        variables: parseVariablesText(testVariables),
      });
      if (result.success) {
        toast.success(t("admin.testEmailSentToast"));
      } else {
        toast.error(result.error ?? t("admin.testEmailError"));
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("admin.testEmailError"));
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <div className="space-y-8 p-10 text-white">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-black text-yellow-400">{t("admin.emailTemplatesTitle")}</h1>
        {confirmApply ? (
          <div className="flex flex-wrap items-center gap-3 rounded border border-yellow-400/50 bg-yellow-400/5 px-4 py-2 text-sm">
            <span>Esto reemplaza el asunto y el cuerpo de todos los correos por los recomendados.</span>
            <button onClick={() => void applyAll()} disabled={applying} className="rounded bg-yellow-400 px-3 py-1.5 font-bold text-black disabled:opacity-50">
              {applying ? "Aplicando..." : "Sí, aplicar"}
            </button>
            <button onClick={() => setConfirmApply(false)} className="rounded border border-zinc-600 px-3 py-1.5 font-bold">Cancelar</button>
          </div>
        ) : (
          <button onClick={() => setConfirmApply(true)} className="rounded border border-zinc-600 px-4 py-2 font-bold hover:border-yellow-400">
            Aplicar todos los diseños recomendados
          </button>
        )}
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
      <div className="grid content-start gap-3 rounded-lg border border-zinc-800 bg-[#111] p-5">
        <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="rounded bg-black p-3">
          {templateTypes.map((type) => <option key={type}>{type}</option>)}
        </select>
        {(["language", "name", "subject", "variables"] as const).map((field) => (
          <input key={field} value={form[field]} onChange={(e) => setForm({ ...form, [field]: e.target.value })} placeholder={field} className="rounded bg-black p-3" />
        ))}
        <textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} placeholder={t("admin.templateBodyPlaceholder")} className="min-h-40 rounded bg-black p-3" />
        <div className="flex flex-wrap gap-3">
          <button onClick={save} className="rounded bg-yellow-400 px-4 py-3 font-bold text-black">{t("admin.saveTemplateButton")}</button>
          {preset && (
            <button onClick={loadPreset} className="rounded border border-zinc-600 px-4 py-3 font-bold text-zinc-200 hover:border-yellow-400">
              Cargar diseño recomendado
            </button>
          )}
        </div>
        <details className="text-sm text-zinc-400">
          <summary className="cursor-pointer font-semibold text-zinc-300">Piezas de diseño que puedes usar en el cuerpo</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 font-mono text-xs">
            <li>{"<h1>Título con <mark>palabra resaltada</mark></h1>"}</li>
            <li>{'<a class="button" href="https://codebuddies.tech/courses">Botón</a>'}</li>
            <li>{'<div class="card" data-title="Título">...contenido...</div>'}</li>
            <li>{'<div class="tip" data-title="Consejo">...contenido...</div>'}</li>
            <li>{'<img class="hero" src="https://codebuddies.tech/email/welcome.jpg" alt="..."> (al principio)'}</li>
            <li>{'<ol class="steps"><li>Paso</li></ol>'}</li>
            <li>{'<div class="coupon" data-reward="{{promoReward}}" data-expires="{{promoExpires}}" data-url="{{promoUrl}}">{{promoCode}}</div>'}</li>
            <li>{"Siempre: {{username}}, {{email}}. Cumpleaños: {{coins}}, {{premiumDays}}. Monedas: {{coins}}. Certificado: {{courseTitle}}, {{certificateUrl}}."}</li>
            <li>{"Cupón (el código se elige al crear la campaña): {{promoCode}}, {{promoReward}}, {{promoExpires}}, {{promoUrl}}"}</li>
          </ul>
          <p className="mt-2">El logo, el fondo, el pie y los estilos de títulos, párrafos y listas se ponen solos.</p>
        </details>
      </div>

      <div className="rounded-lg border border-zinc-800 bg-[#111] p-5">
        <h2 className="mb-3 font-black text-yellow-400">Vista previa</h2>
        {previewHtml ? (
          <iframe
            title="Vista previa del correo"
            srcDoc={previewHtml}
            sandbox=""
            className="h-[720px] w-full rounded border border-zinc-800 bg-white"
          />
        ) : (
          <p className="text-sm text-zinc-500">Escribe el cuerpo o carga el diseño recomendado para ver cómo llega el correo.</p>
        )}
      </div>
      </div>

      <div className="grid gap-3 rounded-lg border border-zinc-800 bg-[#111] p-5">
        <h2 className="font-black text-yellow-400">{t("admin.sendTestEmailTitle", { type: form.type })}</h2>
        <p className="text-sm text-zinc-400">{t("admin.sendTestEmailDescription")}</p>
        <input
          type="email"
          value={testEmail}
          onChange={(e) => setTestEmail(e.target.value)}
          placeholder={t("admin.testEmailAddressPlaceholder")}
          className="rounded bg-black p-3"
        />
        <textarea
          value={testVariables}
          onChange={(e) => setTestVariables(e.target.value)}
          placeholder="clave=valor"
          className="min-h-24 rounded bg-black p-3 font-mono text-sm"
        />
        <p className="text-xs text-zinc-500">{t("admin.testEmailVariablesHelper")}</p>
        <button
          onClick={() => void sendTest()}
          disabled={sendingTest || !testEmail}
          className="rounded border border-yellow-400 px-4 py-3 font-bold text-yellow-400 disabled:opacity-50"
        >
          {sendingTest ? t("admin.sendingEllipsis") : t("admin.sendTestEmailButton")}
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {templates.map((template) => (
          <button
            key={template.id}
            type="button"
            onClick={() => editTemplate(template)}
            className="rounded border border-zinc-800 bg-[#111] p-4 text-left transition hover:border-yellow-400"
          >
            <p className="text-yellow-400">{template.type} / {template.language}</p>
            <h2 className="font-black">{template.name}</h2>
            <p className="text-sm text-zinc-400">{template.subject}</p>
            <p className="mt-2 text-xs text-zinc-500">Clic para editar</p>
          </button>
        ))}
      </div>
    </div>
  );
}
