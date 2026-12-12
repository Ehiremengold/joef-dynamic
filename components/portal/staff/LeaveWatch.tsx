"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { apiKey, getJson } from "@/lib/client/api";
import { leaveAlertText } from "@/lib/integrity";
import type { ExamSittings } from "@/lib/types";

/**
 * Watching tests for pupils leaving, for whoever is invigilating.
 *
 * Opening a test's Sittings starts watching it, and it carries on (closing the
 * panel, changing tab, several tests at once) until "Stop watching", leaving
 * the staff page, or half an hour with nobody sitting it. When a pupil leaves a
 * watched test: a red box with their name that stays until "Seen", a beep, a
 * flashing tab title, and a desktop notification when the portal is in the
 * background (if allowed).
 *
 * Only new leaving counts: what pupils did before watching began is already in
 * red on their row, so it doesn't set the alarm off.
 */

export type LeaveAlert = { key: string; examId: string; examTitle: string; takerKey: string; name: string; count: number; at: number };

type Watch = {
  /** Watch this test (opening its Sittings does it). */
  start: (examId: string, title: string) => void;
  stop: (examId?: string) => void;
  isWatching: (examId: string) => boolean;
  /** Pupils of this test with an alert not yet marked Seen. */
  alertedTakers: (examId: string) => Set<string>;
  sound: boolean;
  setSound: (on: boolean) => void;
};

const WatchContext = createContext<Watch | null>(null);

export function useLeaveWatch(): Watch {
  const watch = useContext(WatchContext);
  if (!watch) throw new Error("useLeaveWatch needs LeaveWatchProvider");
  return watch;
}

export const sittingsUrlFor = (examId: string) => `/api/exams/${examId}/sittings`;

const SOUND_KEY = "jdc-leave-alert-sound";
const TICK_MS = 5_000;
/** How often a test nobody is sitting is looked at: often enough to notice the first pupil starting. */
const IDLE_MS = 15_000;
const IDLE_HIDDEN_MS = 60_000;
/** A test nobody has sat for this long stops being watched by itself (its alerts stay). */
const GIVE_UP_MS = 30 * 60_000;

/** Storage can throw (private mode, blocked cookies): the setting then lasts for this visit only. */
function readSound(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
}
function saveSound(on: boolean) {
  try {
    localStorage.setItem(SOUND_KEY, on ? "on" : "off");
  } catch {}
}

/** Everyone's leaving count on a test, by pupil: finished pupils too, so leaving just before submitting isn't missed. */
function countsByTaker(d: ExamSittings): Map<string, { name: string; count: number }> {
  const counts = new Map<string, { name: string; count: number }>();
  for (const a of d.submitted) counts.set(a.takerKey, { name: a.takerName, count: a.leftCount ?? 0 });
  for (const s of d.inProgress) counts.set(s.takerKey, { name: s.takerName, count: s.leftCount });
  return counts;
}

/** Per watched test: what the watcher knows between looks. */
type Tracked = {
  /** Each pupil's leaving count at the last look; null until the first look (the starting point). */
  counts: Map<string, number> | null;
  lastLook: number;
  /** When someone was last sitting it (or watching began). */
  lastLive: number;
};

export function LeaveWatchProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const [watched, setWatched] = useState<Map<string, string>>(new Map());
  const [alerts, setAlerts] = useState<LeaveAlert[]>([]);
  const [sound, setSoundState] = useState(true);
  const soundOn = useRef(true);
  /**
   * The tests being watched, kept in step with `watched` by start and stop
   * themselves (not on the next render), so a look that comes back after a
   * stop finds its entry gone, or replaced by a new one, and is ignored.
   */
  const tracked = useRef(new Map<string, Tracked>());
  const audio = useRef<AudioContext | null>(null);

  useEffect(() => {
    soundOn.current = readSound();
    setSoundState(soundOn.current);
  }, []);

  /** Browsers start sound only from a tap; every tap tries again, in case a locked phone turned it off. */
  const unlockAudio = useCallback(() => {
    try {
      audio.current ??= new AudioContext();
      if (audio.current.state !== "running") void audio.current.resume();
    } catch {}
  }, []);

  const setSound = useCallback(
    (on: boolean) => {
      soundOn.current = on;
      setSoundState(on);
      saveSound(on);
      if (on) {
        unlockAudio();
        beep(audio.current);
      }
    },
    [unlockAudio]
  );

  const start = useCallback(
    (examId: string, title: string) => {
      // Called from the Sittings button too, where the tap lets the sound start.
      unlockAudio();
      if (!tracked.current.has(examId)) tracked.current.set(examId, { counts: null, lastLook: 0, lastLive: Date.now() });
      setWatched((old) => (old.get(examId) === title ? old : new Map(old).set(examId, title)));
    },
    [unlockAudio]
  );

  const stop = useCallback((examId?: string) => {
    if (examId === undefined) {
      tracked.current = new Map();
      setWatched(new Map());
      setAlerts([]);
      return;
    }
    tracked.current.delete(examId);
    setWatched((old) => {
      const next = new Map(old);
      next.delete(examId);
      return next;
    });
    setAlerts((old) => old.filter((a) => a.examId !== examId));
  }, []);

  const look = useCallback(
    async (examId: string, title: string) => {
      const entry = tracked.current.get(examId);
      if (!entry) return;
      entry.lastLook = Date.now();
      let data: ExamSittings;
      try {
        // Through the shared cache, so an open Sittings panel shows the same answer.
        data = await client.fetchQuery({ queryKey: apiKey(sittingsUrlFor(examId)), queryFn: () => getJson<ExamSittings>(sittingsUrlFor(examId)), staleTime: 0 });
      } catch {
        return; // offline or signed out: try again next time
      }
      // Stopped (or stopped and started again) while this was on its way.
      if (tracked.current.get(examId) !== entry) return;
      const now = Date.now();
      if (data.inProgress.some((s) => s.secondsLeft > 0)) entry.lastLive = now;
      const counts = countsByTaker(data);
      const before = entry.counts;
      entry.counts = new Map([...counts].map(([k, v]) => [k, v.count]));
      if (now - entry.lastLive > GIVE_UP_MS) {
        tracked.current.delete(examId);
        setWatched((old) => {
          const next = new Map(old);
          next.delete(examId);
          return next;
        });
      }
      // The first look is the starting point, not news.
      if (!before) return;
      // The pupil left since the last look, at most 5 seconds ago (the box shows the minute).
      const fresh: LeaveAlert[] = [];
      for (const [takerKey, v] of counts) {
        // Someone who started since the last look counts from zero.
        if (v.count > (before.get(takerKey) ?? 0)) {
          fresh.push({ key: `${examId}:${takerKey}:${v.count}`, examId, examTitle: title, takerKey, name: v.name, count: v.count, at: now });
        }
      }
      if (fresh.length === 0) return;
      setAlerts((old) => [...old.filter((a) => !fresh.some((f) => f.examId === a.examId && f.takerKey === a.takerKey)), ...fresh]);
      if (soundOn.current) beep(audio.current);
      if (document.hidden) for (const f of fresh) notify(f);
    },
    [client]
  );

  const watchedRef = useRef(watched);
  watchedRef.current = watched;

  // Look at each watched test every 5 seconds while anyone is sitting it. The
  // tick comes from a worker: a background tab's own timers slow to once a
  // minute after a while, a worker's don't. Without a worker, a plain timer.
  const watching = watched.size > 0;
  useEffect(() => {
    if (!watching) return;
    const tick = () => {
      for (const [examId, title] of watchedRef.current) {
        const entry = tracked.current.get(examId);
        if (!entry) continue;
        const cached = client.getQueryData<ExamSittings>(apiKey(sittingsUrlFor(examId)));
        // A sitting whose time is up is over, even if nobody submitted it.
        const live = cached?.inProgress.some((s) => s.secondsLeft > 0) ?? false;
        const idle = document.hidden ? IDLE_HIDDEN_MS : IDLE_MS;
        if (!entry.counts || live || Date.now() - entry.lastLook >= idle) void look(examId, title);
      }
    };
    let timer = 0;
    const fallback = () => {
      if (!timer) timer = window.setInterval(tick, TICK_MS);
    };
    let worker: Worker | null = null;
    let url = "";
    try {
      url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${TICK_MS});`], { type: "text/javascript" }));
      worker = new Worker(url);
      worker.onmessage = tick;
      worker.onerror = fallback;
    } catch {
      fallback();
    }
    return () => {
      worker?.terminate();
      if (url) URL.revokeObjectURL(url);
      window.clearInterval(timer);
    };
  }, [watching, client, look]);

  // A newly watched test is looked at straight away, for its starting point.
  useEffect(() => {
    for (const [examId, title] of watched) if (tracked.current.get(examId)?.lastLook === 0) void look(examId, title);
  }, [watched, look]);

  // Any tap on the page can (re)start the sound; iOS counts a finished tap, not a touch.
  useEffect(() => {
    if (!watching) return;
    const events = ["click", "touchend", "keydown"] as const;
    for (const e of events) document.addEventListener(e, unlockAudio, { capture: true });
    return () => {
      for (const e of events) document.removeEventListener(e, unlockAudio, { capture: true });
    };
  }, [watching, unlockAudio]);

  // Keep a phone's screen on while watching: a locked phone runs nothing, so it couldn't alert.
  useEffect(() => {
    if (!watching || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let asking = false;
    let done = false;
    const take = () => {
      if (done || asking || document.visibilityState !== "visible" || (lock && !lock.released)) return;
      asking = true;
      navigator.wakeLock.request("screen").then(
        (l) => {
          asking = false;
          if (done) void l.release();
          else lock = l;
        },
        () => {
          asking = false;
        }
      );
    };
    take();
    document.addEventListener("visibilitychange", take);
    return () => {
      done = true;
      document.removeEventListener("visibilitychange", take);
      void lock?.release();
    };
  }, [watching]);

  useEffect(
    () => () => {
      void audio.current?.close();
      audio.current = null;
    },
    []
  );

  // Flash the tab title while anything is waiting to be seen. The title to go
  // back to is whatever the page has when it isn't showing the alarm, so a
  // title the page changes meanwhile is kept.
  const flashing = alerts[0]?.name ?? null;
  useEffect(() => {
    if (!flashing) return;
    const alarm = `(!) ${leaveAlertText(flashing, 1).headline}`;
    let title = document.title;
    const timer = window.setInterval(() => {
      if (document.title !== alarm) {
        title = document.title;
        document.title = alarm;
      } else {
        document.title = title;
      }
    }, 1000);
    return () => {
      window.clearInterval(timer);
      if (document.title === alarm) document.title = title;
    };
  }, [flashing]);

  const watch = useMemo<Watch>(
    () => ({
      start,
      stop,
      isWatching: (examId) => watched.has(examId),
      alertedTakers: (examId) => new Set(alerts.filter((a) => a.examId === examId).map((a) => a.takerKey)),
      sound,
      setSound,
    }),
    [start, stop, watched, alerts, sound, setSound]
  );

  return (
    <WatchContext.Provider value={watch}>
      {children}
      {(watching || alerts.length > 0) && (
        <LeaveAlerts
          alerts={alerts}
          watched={[...watched.values()]}
          sound={sound}
          onSound={setSound}
          onSeen={(key) => setAlerts((old) => old.filter((a) => a.key !== key))}
          onSeenAll={() => setAlerts([])}
          onStop={() => stop()}
        />
      )}
    </WatchContext.Provider>
  );
}

/** The boxes in the corner, and what is being watched. */
function LeaveAlerts({
  alerts,
  watched,
  sound,
  onSound,
  onSeen,
  onSeenAll,
  onStop,
}: {
  alerts: LeaveAlert[];
  watched: string[];
  sound: boolean;
  onSound: (on: boolean) => void;
  onSeen: (key: string) => void;
  onSeenAll: () => void;
  onStop: () => void;
}) {
  const [canNotify, setCanNotify] = useState(false);
  // Phones can't show these from a web page (Android needs an installed app), so only offer them on a computer.
  useEffect(
    () => setCanNotify("Notification" in window && Notification.permission === "default" && !matchMedia("(pointer: coarse)").matches),
    []
  );
  return (
    <div className="fixed bottom-4 right-4 z-50 w-[min(360px,calc(100vw-2rem))] space-y-2">
      {alerts.length > 0 && (
        <div role="alert" data-leave-alerts className="space-y-2">
          {alerts.map((a) => {
            const text = leaveAlertText(a.name, a.count);
            return (
              <div key={a.key} className="flex items-start gap-3 rounded-card border-2 border-brand-red bg-white px-4 py-3 shadow-lg">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-brand-red">{text.headline}</p>
                  <p className="text-[13px] text-graphite">
                    {[a.examTitle, new Date(a.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }), text.times].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSeen(a.key)}
                  className="cursor-pointer rounded-btn border border-smoke px-2.5 py-1 text-[13px] font-semibold text-ink hover:bg-mist"
                >
                  Seen
                </button>
              </div>
            );
          })}
          {alerts.length > 1 && (
            <button type="button" onClick={onSeenAll} className="ml-auto block cursor-pointer rounded-btn bg-ink px-3 py-1.5 text-[13px] font-semibold text-white">
              Seen all
            </button>
          )}
        </div>
      )}
      {watched.length > 0 && (
        <div data-tour="leave-watching" className="rounded-card border border-smoke bg-white px-4 py-2.5 text-[13px] text-graphite shadow">
          <p>
            <span className="font-semibold text-ink">Watching for pupils leaving:</span> {watched.join(", ")}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
            <label className="flex cursor-pointer items-center gap-1.5 font-semibold text-ink">
              <input type="checkbox" checked={sound} onChange={(e) => onSound(e.target.checked)} />
              Beep too
            </label>
            <button type="button" onClick={onStop} className="cursor-pointer font-semibold text-brand-navy hover:underline">
              Stop watching
            </button>
            {canNotify && (
              <button
                type="button"
                onClick={() => void Notification.requestPermission().then(() => setCanNotify(false))}
                className="cursor-pointer font-semibold text-brand-navy hover:underline"
              >
                Alert me in other tabs too
              </button>
            )}
          </p>
        </div>
      )}
    </div>
  );
}

/** A desktop notification; some browsers refuse them from a page, and then the box and title still show. */
function notify(a: LeaveAlert) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const text = leaveAlertText(a.name, a.count);
  try {
    new Notification(text.headline, { body: [a.examTitle, text.times].filter(Boolean).join(" · "), tag: a.key });
  } catch {}
}

/** Two pairs of short rising tones, made on the spot so there is no sound file to load. */
function beep(ctx: AudioContext | null) {
  if (!ctx || ctx.state === "closed") return;
  try {
    void ctx.resume();
    const start = ctx.currentTime + 0.02;
    [880, 1175, 880, 1175].forEach((hz, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.value = hz;
      const t = start + i * 0.18;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  } catch {
    // No sound on this device: the box and the title still show.
  }
}
