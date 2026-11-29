"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Play, RotateCcw, ArrowRight, CheckCircle2, XCircle } from "lucide-react";
import { buildPythonStageDoc } from "@/features/buddy";
import { useTranslation } from "@/i18n/useTranslation";
import { trackEvent } from "../../../components/analytics/events";
import { LESSON1_PYTHON, LETTERS, nextRetoId, type Reto } from "./retos";

// Página de un reto: el código ya escrito, el visitante lo corre con Python de
// verdad, mira lo que imprime y con eso elige cuál era la respuesta; entonces
// ve la explicación y el paso siguiente. Pensada para el celular: llega desde Facebook.
export function RetoPlayground({ reto }: { reto: Reto }) {
  const t = useTranslation();
  const [code, setCode] = useState(reto.code);
  const [choice, setChoice] = useState<number | null>(null);
  const [runs, setRuns] = useState(0);
  const [ran, setRan] = useState(false);
  // Python pesa ~5 MB: no se baja hasta la primera señal de interés (tocar,
  // desplazarse, escribir o "Correr"). Quien abre y se va no gasta sus datos.
  const [stageOn, setStageOn] = useState(false);
  const runRef = useRef<{ id: string; code: string } | null>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const optionsRef = useRef<HTMLDivElement>(null);
  const answerRef = useRef<HTMLDivElement>(null);

  // El documento de la consola se arma una sola vez (el iframe se monta con stageOn).
  const stageDoc = useMemo(
    () =>
      buildPythonStageDoc(
        "",
        {
          ready: "Toca «Correr el código» para ver qué imprime.",
          loading: t("site.pythonStageLoading"),
          running: t("site.pythonStageRunning"),
          error: t("site.pythonStageError"),
          passed: "",
          console: t("site.pythonStageConsole"),
          inputs: t("site.pythonStageInputs"),
          empty: t("site.pythonStageEmpty"),
          offline: t("site.pythonStageOffline"),
        },
        "es",
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const post = useCallback(() => {
    const run = runRef.current;
    if (run && frameRef.current?.contentWindow) {
      frameRef.current.contentWindow.postMessage({ type: "python-run", ...run }, "*");
    }
  }, []);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frameRef.current?.contentWindow) return;
      if (event.data?.type === "python-stage-hello") post();
      if (event.data?.type === "python-ran") setRan(true);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [post]);

  useEffect(() => {
    if (stageOn) return;
    const start = () => setStageOn(true);
    const events = ["pointerdown", "scroll", "keydown"] as const;
    events.forEach((e) => window.addEventListener(e, start, { once: true, passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, start));
  }, [stageOn]);

  // Al correr, las opciones quedan a la vista; al elegir, la explicación.
  useEffect(() => {
    if (!ran) return;
    // "nearest": se ven la salida de la consola y las opciones a la vez.
    const timer = setTimeout(() => optionsRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 150);
    return () => clearTimeout(timer);
  }, [ran]);
  useEffect(() => {
    if (choice === null) return;
    const timer = setTimeout(() => answerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
    return () => clearTimeout(timer);
  }, [choice]);

  const run = () => {
    const n = runs + 1;
    setRuns(n);
    runRef.current = { id: `${Date.now()}-${n}`, code };
    // Si la consola todavía no existía, al arrancar avisa ("hello") y recibe esta orden.
    setStageOn(true);
    post();
    trackEvent("reto_run", { reto: reto.id, run: n });
  };

  const right = choice === reto.answer;
  const edited = code.trim() !== reto.code.trim();

  return (
    <div className="mx-auto w-full max-w-xl px-4 pb-16 pt-6 sm:pt-10">
      <p className="text-sm font-bold text-[rgb(var(--secondary-text))]">Reto de Python #{reto.id}</p>
      <h1 className="mt-1 text-3xl font-black leading-tight text-[rgb(var(--text))] sm:text-4xl">
        ¿Qué imprime <span className="text-yellow-400">este código</span>?
      </h1>
      <p className="mt-2 text-[rgb(var(--secondary-text))]">
        Córrelo, mira lo que muestra la consola y con eso elige la respuesta.
      </p>

      <div className="mt-5 overflow-hidden rounded-2xl border border-[rgb(var(--border))] bg-[#11131f]">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
          <span className="font-mono text-xs text-slate-400">reto.py</span>
          {edited && (
            <button
              onClick={() => setCode(reto.code)}
              className="flex items-center gap-1 text-xs font-bold text-slate-300 hover:text-white"
            >
              <RotateCcw size={13} /> Volver al original
            </button>
          )}
        </div>
        <textarea
          value={code}
          onChange={(e) => setCode(e.target.value)}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-label="Código del reto"
          rows={Math.max(2, code.split("\n").length)}
          className="block w-full resize-none bg-transparent px-4 py-3 font-mono text-[15px] leading-relaxed text-emerald-100 outline-none"
        />
      </div>

      <button
        onClick={run}
        className="mt-5 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-yellow-400 text-lg font-black text-black transition-transform active:scale-[0.98]"
      >
        <Play size={20} className="fill-black" />
        {runs === 0 ? "Correr el código" : "Correr otra vez"}
      </button>

      <div className="mt-4 h-56 overflow-hidden rounded-2xl border border-[rgb(var(--border))]">
        {stageOn ? (
          <iframe
            ref={frameRef}
            srcDoc={stageDoc}
            sandbox="allow-scripts"
            title="Consola de Python"
            className="h-full w-full bg-[#11131f]"
          />
        ) : (
          <div className="grid h-full w-full place-items-center bg-[#11131f] px-6 text-center text-sm text-slate-400">
            Aquí aparece lo que imprime el código.
          </div>
        )}
      </div>

      {ran && (
        <div ref={optionsRef} className="mt-5 scroll-mt-24">
          <p className="font-bold text-[rgb(var(--text))]">Según lo que imprimió, ¿cuál es la respuesta?</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {reto.options.map((option, i) => {
              const picked = choice !== null;
              const isAnswer = picked && i === reto.answer;
              const isWrongPick = picked && choice === i && i !== reto.answer;
              return (
                <button
                  key={i}
                  onClick={() => {
                    if (picked) return;
                    setChoice(i);
                    trackEvent("reto_answer", { reto: reto.id, choice: LETTERS[i], right: i === reto.answer });
                  }}
                  aria-pressed={choice === i}
                  className={`flex min-h-12 items-center gap-2 rounded-xl border px-3 py-2 text-left font-mono text-sm transition-colors ${
                    isAnswer
                      ? "border-emerald-500 bg-emerald-500/15"
                      : isWrongPick
                        ? "border-red-500 bg-red-500/10"
                        : "border-[rgb(var(--border))] bg-[rgb(var(--card))]"
                  } text-[rgb(var(--text))]`}
                >
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-yellow-400 font-sans text-sm font-black text-black">
                    {LETTERS[i]}
                  </span>
                  <span className="break-all">{option}</span>
                </button>
              );
            })}
          </div>
          {choice === null && (
            <p className="mt-2 text-sm text-[rgb(var(--secondary-text))]">
              También puedes cambiar el código y correrlo otra vez para ver qué pasa.
            </p>
          )}
        </div>
      )}

      {choice !== null && (
        <div ref={answerRef} className="mt-5 scroll-mt-24 rounded-2xl border border-[rgb(var(--border))] bg-[rgb(var(--card))] p-5">
          <p className={`flex items-center gap-2 font-black ${right ? "text-emerald-500" : "text-red-500"}`}>
            {right ? <CheckCircle2 size={20} /> : <XCircle size={20} />}
            {right ? "¡Acertaste!" : "Casi."}
          </p>
          <p className="mt-1 text-xl font-black text-[rgb(var(--text))]">
            Es la {LETTERS[reto.answer]}: <span className="font-mono">{reto.options[reto.answer]}</span>
          </p>
          <p className="mt-2 leading-relaxed text-[rgb(var(--secondary-text))]">{reto.explanation}</p>
          {edited && (
            <p className="mt-2 text-sm text-[rgb(var(--secondary-text))]">
              Cambiaste el código: la respuesta es la del reto original.
            </p>
          )}

          <div className="mt-5 border-t border-[rgb(var(--border))] pt-5">
            <p className="font-bold text-[rgb(var(--text))]">
              Esto se aprende en la lección 1 de Python de CodeBuddies: gratis, desde el celular y sin crear cuenta.
            </p>
            <Link
              href={LESSON1_PYTHON}
              onClick={() => trackEvent("reto_cta", { reto: reto.id, to: "lesson1" })}
              className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-yellow-400 font-black text-black"
            >
              Empezar la lección 1 <ArrowRight size={18} />
            </Link>
            <Link
              href={`/r/${nextRetoId(reto.id)}`}
              onClick={() => trackEvent("reto_cta", { reto: reto.id, to: "next" })}
              className="mt-2 flex h-12 w-full items-center justify-center rounded-2xl border border-[rgb(var(--border))] font-bold text-[rgb(var(--text))]"
            >
              Otro reto
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
