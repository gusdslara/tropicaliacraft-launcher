/**
 * Atualização de apps Tauri (desktop) a partir de apps.gustavolara.pro.
 * Ao abrir o app e a cada 6 h: havendo versão nova, PERGUNTA se o usuário quer atualizar (diálogo nativo do
 * @tauri-apps/plugin-dialog; "Agora não" adia aquela versão por 24 h). Aceitando, baixa, instala por cima
 * (dados do app ficam) e reinicia. Em Android/iOS não faz nada (lá quem atualiza é o módulo nativo gl-updater).
 *
 * Requer: @tauri-apps/plugin-updater, @tauri-apps/plugin-process, @tauri-apps/plugin-dialog e as permissões
 * "updater:default", "process:allow-restart", "dialog:allow-ask" na capability desktop.
 *
 * Uso: import { startAutoUpdate } from "./auto-update"; startAutoUpdate({ onStatus: (s) => toast(s) });
 * Para usar a UI do próprio app em vez do diálogo nativo, passe `confirm: (v, notes) => Promise<boolean>`.
 */
export type UpdateStatus =
  | { state: "available"; version: string; notes?: string }
  | { state: "declined"; version: string }
  | { state: "downloading"; version: string; progress: number }
  | { state: "restarting"; version: string }
  | { state: "error"; message: string };

export type ConfirmUpdate = (version: string, notes?: string) => Promise<boolean>;

const SIX_HOURS = 6 * 60 * 60 * 1000;
const SNOOZE_MS = 24 * 60 * 60 * 1000;
const SNOOZE_KEY = "gl-updater:snooze";
let running = false;

function isDesktopTauri(): boolean {
  if (typeof window === "undefined" || !("__TAURI_INTERNALS__" in window)) return false;
  return !/android|iphone|ipad/i.test(navigator.userAgent);
}

function texts() {
  const lang = (navigator.language || "en").slice(0, 2);
  if (lang === "pt")
    return { title: "Atualização disponível", ask: (v: string) => `A versão ${v} está disponível. Atualizar agora? Seus dados são mantidos e o app reinicia.`, yes: "Atualizar", no: "Agora não" };
  if (lang === "es")
    return { title: "Actualización disponible", ask: (v: string) => `La versión ${v} está disponible. ¿Actualizar ahora? Tus datos se mantienen y la app se reinicia.`, yes: "Actualizar", no: "Ahora no" };
  return { title: "Update available", ask: (v: string) => `Version ${v} is available. Update now? Your data is kept and the app restarts.`, yes: "Update", no: "Not now" };
}

/** Diálogo nativo (plugin-dialog); sem o plugin, cai no confirm() da webview. */
export const nativeConfirm: ConfirmUpdate = async (version, notes) => {
  const t = texts();
  const msg = t.ask(version) + (notes ? `\n\n${notes.slice(0, 400)}` : "");
  try {
    const { ask } = await import("@tauri-apps/plugin-dialog");
    return await ask(msg, { title: t.title, kind: "info", okLabel: t.yes, cancelLabel: t.no });
  } catch {
    return window.confirm(`${t.title}\n\n${msg}`);
  }
};

function snoozed(version: string): boolean {
  try {
    const s = JSON.parse(localStorage.getItem(SNOOZE_KEY) || "null");
    return s?.version === version && Date.now() < s.until;
  } catch {
    return false;
  }
}

function snooze(version: string) {
  try {
    localStorage.setItem(SNOOZE_KEY, JSON.stringify({ version, until: Date.now() + SNOOZE_MS }));
  } catch {
    /* sem storage: pergunta de novo na próxima */
  }
}

/**
 * Procura versão nova e, se o usuário aceitar, atualiza.
 * `force`: pergunta mesmo se a versão foi adiada (ex.: botão "Procurar atualização").
 */
export async function checkAndUpdate(
  onStatus?: (s: UpdateStatus) => void,
  opts: { confirm?: ConfirmUpdate; force?: boolean } = {},
): Promise<boolean> {
  if (!isDesktopTauri() || running) return false;
  running = true;
  try {
    const { check } = await import("@tauri-apps/plugin-updater");
    const update = await check();
    if (!update) return false;
    onStatus?.({ state: "available", version: update.version, notes: update.body ?? undefined });
    if (!opts.force && snoozed(update.version)) return false;
    const ok = await (opts.confirm ?? nativeConfirm)(update.version, update.body ?? undefined);
    if (!ok) {
      snooze(update.version);
      onStatus?.({ state: "declined", version: update.version });
      return false;
    }
    let total = 0;
    let got = 0;
    await update.downloadAndInstall((ev) => {
      if (ev.event === "Started") total = ev.data.contentLength ?? 0;
      if (ev.event === "Progress") {
        got += ev.data.chunkLength;
        onStatus?.({ state: "downloading", version: update.version, progress: total ? Math.round((got / total) * 100) : 0 });
      }
    });
    onStatus?.({ state: "restarting", version: update.version });
    const { relaunch } = await import("@tauri-apps/plugin-process");
    await relaunch();
    return true;
  } catch (e) {
    onStatus?.({ state: "error", message: String((e as Error)?.message ?? e) });
    return false;
  } finally {
    running = false;
  }
}

export function startAutoUpdate(opts: { onStatus?: (s: UpdateStatus) => void; confirm?: ConfirmUpdate } = {}): () => void {
  void checkAndUpdate(opts.onStatus, { confirm: opts.confirm });
  const t = setInterval(() => void checkAndUpdate(opts.onStatus, { confirm: opts.confirm }), SIX_HOURS);
  return () => clearInterval(t);
}
