/**
 * Atualização automática de apps Tauri (desktop) a partir de apps.gustavolara.pro.
 * Ao abrir o app e a cada 6 h: se houver versão nova, baixa, instala e reinicia sozinho.
 * Em Android/iOS não faz nada (lá quem atualiza é o módulo nativo gl-updater).
 *
 * Uso: import { startAutoUpdate } from "./auto-update"; startAutoUpdate({ onStatus: (s) => toast(s) });
 */
export type UpdateStatus =
  | { state: "available"; version: string; notes?: string }
  | { state: "downloading"; version: string; progress: number }
  | { state: "restarting"; version: string }
  | { state: "error"; message: string };

const SIX_HOURS = 6 * 60 * 60 * 1000;
let running = false;

function isDesktopTauri(): boolean {
  if (typeof window === "undefined" || !("__TAURI_INTERNALS__" in window)) return false;
  return !/android|iphone|ipad/i.test(navigator.userAgent);
}

export async function checkAndUpdate(onStatus?: (s: UpdateStatus) => void, auto = true): Promise<boolean> {
  if (!isDesktopTauri() || running) return false;
  running = true;
  try {
    const { check } = await import("@tauri-apps/plugin-updater");
    const update = await check();
    if (!update) return false;
    onStatus?.({ state: "available", version: update.version, notes: update.body ?? undefined });
    if (!auto) return true;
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

export function startAutoUpdate(opts: { onStatus?: (s: UpdateStatus) => void; auto?: boolean } = {}): () => void {
  void checkAndUpdate(opts.onStatus, opts.auto ?? true);
  const t = setInterval(() => void checkAndUpdate(opts.onStatus, opts.auto ?? true), SIX_HOURS);
  return () => clearInterval(t);
}
