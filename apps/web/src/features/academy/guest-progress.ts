// Avance de quien prueba la primera lección SIN cuenta. Solo vive en este
// navegador y solo sirve para mostrar qué ejercicios ya resolvió y dejarlo
// seguir al siguiente: no da XP, monedas ni nada que se pueda reclamar o
// duplicar (las recompensas las da el servidor a un usuario con sesión, una
// vez por ejercicio, cuando vuelve a tocar Comprobar).
const key = (exerciseId: string) => `cb:guest-done:${exerciseId}`;

export function markGuestDone(exerciseId: string) {
  try {
    localStorage.setItem(key(exerciseId), "1");
  } catch {
    /* noop */
  }
}

/** La teoría de la lección se leyó hasta el final en este navegador. */
export function isLessonReadLocally(lessonId: string): boolean {
  try {
    return localStorage.getItem(`cb:lesson-read:${lessonId}`) === "1";
  } catch {
    return false;
  }
}

export function isGuestDone(exerciseId: string): boolean {
  try {
    return localStorage.getItem(key(exerciseId)) === "1";
  } catch {
    return false;
  }
}

// ─── Pasar el avance del visitante a su cuenta ─────────────────────────
// Sin cuenta se pueden practicar las primeras lecciones. Para que al
// registrarse no tenga que repetirlas, se anota en orden lo que resolvió
// (teoría leída, código aprobado, respuestas del quiz) y, ya con sesión, se
// reenvía a la API en ese mismo orden. La API vuelve a corregir cada envío
// (no se acredita nada que no esté bien) y respeta el orden de la progresión.

export type GuestStep =
  | { t: "theory"; lessonId: string }
  | { t: "code"; id: string; code: string; lang: string }
  | { t: "quiz"; id: string; answers: { q: number; opts: number[] }[]; lang: string };

const LOG_KEY = "cb:guest-log";
const stepKey = (s: GuestStep) => (s.t === "theory" ? `theory:${s.lessonId}` : `${s.t}:${s.id}`);

export function readGuestLog(): GuestStep[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(LOG_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Anota un paso resuelto sin cuenta (si ya estaba, se actualiza en su lugar). */
export function logGuestStep(step: GuestStep) {
  try {
    const log = readGuestLog();
    const i = log.findIndex((s) => stepKey(s) === stepKey(step));
    if (i >= 0) log[i] = step;
    else log.push(step);
    localStorage.setItem(LOG_KEY, JSON.stringify(log.slice(-200)));
  } catch {
    /* noop */
  }
}

type Poster = (endpoint: string, body: unknown) => Promise<unknown>;

/**
 * Reenvía el avance anotado a la cuenta recién iniciada. Corre en orden y se
 * detiene en el primer paso que falle (los siguientes dependen de él); lo que
 * se pudo pasar se borra del registro. Devuelve cuántos pasos se guardaron.
 */
export async function syncGuestProgress(post: Poster): Promise<number> {
  const log = readGuestLog();
  let saved = 0;
  for (const step of log) {
    try {
      if (step.t === "theory") {
        await post("/progress", { lessonId: step.lessonId });
      } else if (step.t === "code") {
        const res = (await post(`/exercises/${step.id}/code/submit`, { code: step.code, lang: step.lang, timeSpentSeconds: 0 })) as { correct?: boolean };
        if (!res?.correct) break;
      } else {
        for (const a of step.answers) {
          await post(`/exercises/${step.id}/quiz/answer`, { questionIndex: a.q, selectedOptions: a.opts, lang: step.lang, timeSpentSeconds: 0 });
        }
      }
      saved++;
    } catch {
      break;
    }
  }
  try {
    const rest = log.slice(saved);
    if (rest.length) localStorage.setItem(LOG_KEY, JSON.stringify(rest));
    else localStorage.removeItem(LOG_KEY);
  } catch {
    /* noop */
  }
  return saved;
}
