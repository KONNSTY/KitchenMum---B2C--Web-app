"use client";

import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { Mic, Square, Volume2 } from "lucide-react";
import { encodeRecording, RECORDING_MS } from "@/components/cooking-assistant-audio";
import { LanguageSelect, useLanguage } from "@/components/language";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/contexts/auth-context";
import type { Language } from "@/lib/i18n";

type Turn = { role: "user" | "assistant"; content: string };
type Reply = { answer: string; locale: Language; grounded: boolean; transcript: string; audio: string | null };
type Mode = "opening" | "listening" | "waiting" | "speaking" | "micError" | "voiceError" | "error";
type Activity = {
  controller: AbortController;
  stream?: MediaStream;
  recorder?: MediaRecorder;
  timer?: number;
  playback?: AudioBufferSourceNode;
};

function release(activity?: Activity) {
  if (!activity) return;
  activity.controller.abort();
  window.clearTimeout(activity.timer);
  if (activity.recorder?.state === "recording") activity.recorder.stop();
  activity.stream?.getTracks().forEach((track) => track.stop());
  if (activity.playback) {
    activity.playback.onended = null;
    activity.playback.stop();
    activity.playback.disconnect();
  }
}

export function CookingAssistant({ recipeId, step, selectionVersion }: {
  recipeId: string; step: number; selectionVersion: number;
}) {
  const { language, t } = useLanguage();
  const { user } = useAuth();
  const [question, setQuestion] = useState("");
  const [reply, setReply] = useState<Reply>();
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [mode, setMode] = useState<Mode>();
  const [failureMessage, setFailureMessage] = useState("");
  const activity = useRef<Activity | undefined>(undefined);
  const history = useRef<Turn[]>([]);
  const audioContext = useRef<AudioContext | undefined>(undefined);
  const uid = user?.uid;
  const scope = `${uid ?? ""}:${recipeId}:${language}:${selectionVersion}`;
  const [previousScope, setPreviousScope] = useState(scope);
  if (scope !== previousScope) {
    setPreviousScope(scope);
    setMode(undefined);
    setReply(undefined);
  }

  useLayoutEffect(() => () => {
    const previous = activity.current;
    activity.current = undefined;
    release(previous);
  }, [scope]);

  useLayoutEffect(() => () => { history.current = []; }, [uid, recipeId, language]);

  useLayoutEffect(() => () => {
    const context = audioContext.current;
    audioContext.current = undefined;
    if (context && context.state !== "closed") void context.close().catch(() => {});
  }, []);

  function startActivity(): Activity {
    release(activity.current);
    const next = { controller: new AbortController() };
    activity.current = next;
    return next;
  }

  function stop() {
    const previous = activity.current;
    activity.current = undefined;
    release(previous);
    setMode(undefined);
  }

  function preparePlayback() {
    // Open or resume audio while the user's click is still active.
    try {
      const context = audioContext.current ?? new AudioContext();
      audioContext.current = context;
      if (context.state !== "running") void context.resume().catch(() => {});
    } catch {
      // The reply stays readable if this browser cannot open audio.
    }
  }

  async function play(answer: Reply, current: Activity) {
    const context = audioContext.current;
    if (!answer.audio || !context) {
      setMode("voiceError");
      return;
    }
    try {
      const mp3 = Uint8Array.from(atob(answer.audio), (character) => character.charCodeAt(0));
      const buffer = await context.decodeAudioData(mp3.buffer);
      if (activity.current !== current || current.controller.signal.aborted) return;
      if (context.state !== "running") {
        setMode("voiceError");
        return;
      }
      const playback = context.createBufferSource();
      playback.buffer = buffer;
      playback.connect(context.destination);
      playback.onended = () => {
        playback.disconnect();
        if (activity.current !== current) return;
        current.playback = undefined;
        stop();
      };
      playback.start();
      current.playback = playback;
      setMode("speaking");
    } catch {
      if (activity.current === current) setMode("voiceError");
    }
  }

  async function ask(input: { question: string } | { recording: string }, current = startActivity()) {
    if (!user || current.controller.signal.aborted) return;
    setFailureMessage("");
    setMode("waiting");
    try {
      const answer = await apiRequest<Reply>(user, "v1/cooking-assistant", {
        method: "POST", signal: current.controller.signal,
        body: JSON.stringify({ recipeId, step, selectionVersion, ...input, history: history.current, speak: true }),
      });
      if (activity.current !== current) return;
      if (answer.locale !== language) { setMode("error"); return; }
      history.current = [...history.current, { role: "user" as const, content: answer.transcript }, {
        role: "assistant" as const, content: answer.answer,
      }].slice(-8);
      setReply(answer);
      setQuestion("");
      if (autoSpeak) await play(answer, current);
      else setMode(undefined);
    } catch (error) {
      if (activity.current !== current) return;
      const detail = error instanceof Error ? error.message : "";
      if ([
        "Die Kochhilfe ist in KitchenMum Plus enthalten.",
        "Deine Kochfragen für diesen Abrechnungszeitraum sind aufgebraucht.",
        "Rezept und Gespräch sind für die Kochhilfe zu lang.",
        "Bitte warte einen Moment und versuche es später erneut.",
      ].includes(detail)) setFailureMessage(detail);
      setMode("error");
    }
  }

  function finishRecording() {
    const current = activity.current;
    if (current?.recorder?.state !== "recording") return;
    window.clearTimeout(current.timer);
    current.recorder.stop();
    current.stream?.getTracks().forEach((track) => track.stop());
    setMode("waiting");
  }

  async function listen() {
    if (autoSpeak) preparePlayback();
    const current: Activity = startActivity();
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setMode("micError");
      return;
    }
    setMode("opening");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: {
        channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true,
      } });
      if (current.controller.signal.aborted) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      current.stream = stream;
      const recorder = new MediaRecorder(stream);
      current.recorder = recorder;
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      recorder.onerror = () => {
        if (activity.current !== current) return;
        stop();
        setMode("micError");
      };
      recorder.onstop = async () => {
        if (current.controller.signal.aborted) return;
        try {
          const recording = await encodeRecording(new Blob(chunks, { type: recorder.mimeType }));
          if (!current.controller.signal.aborted) await ask({ recording }, current);
        } catch {
          if (activity.current === current) setMode("micError");
        }
      };
      recorder.start();
      current.timer = window.setTimeout(finishRecording, RECORDING_MS);
      setMode("listening");
    } catch {
      if (activity.current !== current) return;
      stop();
      setMode("micError");
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!question.trim()) return;
    if (autoSpeak) preparePlayback();
    void ask({ question: question.trim() });
  }

  if (!user) return null;

  const busy = mode === "opening" || mode === "listening" || mode === "waiting";
  const status = mode === "opening" ? t("Mikrofon starten")
    : mode === "listening" ? t("Mikrofon hört zu …")
    : mode === "waiting" ? t("Kochhilfe sucht nach einer Antwort …")
    : mode === "speaking" ? t("Antwort wird vorgelesen …")
    : mode === "micError" ? t("Spracherkennung nicht verfügbar. Du kannst deine Frage eingeben.")
    : mode === "voiceError" ? t("Sprachausgabe nicht verfügbar. Du kannst die Antwort lesen.")
    : mode === "error" ? t(failureMessage || "Kochhilfe konnte nicht antworten. Versuche es erneut.")
    : "";

  return (
    <section className="cook-assistant" aria-label={t("Kochhilfe")}>
      <div className="cook-assistant-header">
        <h3>{t("Kochhilfe")}</h3>
        <LanguageSelect />
      </div>
      <form onSubmit={submit}>
        <div className="cook-assistant-controls">
          <input value={question} onChange={(event) => setQuestion(event.target.value)}
            maxLength={1200} aria-label={t("Frage zum Kochen")} placeholder={t("Frage zum Kochen")} />
          <button className="btn-secondary" disabled={!question.trim() || busy} type="submit">{t("Fragen")}</button>
          {mode === "listening"
            ? <button className="btn-secondary cook-assistant-send" type="button" onClick={() => {
                if (autoSpeak) preparePlayback();
                finishRecording();
              }}>{t("Aufnahme senden")}</button>
            : busy || mode === "speaking"
              ? <button className="icon-button" type="button" onClick={stop} aria-label={t("Stopp")}><Square size={16} /></button>
              : <button className="icon-button" type="button" onClick={() => void listen()} aria-label={t("Mikrofon starten")}><Mic size={18} /></button>}
        </div>
        <label className="cook-assistant-audio">
          <input type="checkbox" checked={autoSpeak} onChange={(event) => {
            setAutoSpeak(event.target.checked);
            if (!event.target.checked && mode === "speaking") stop();
          }} disabled={busy} />
          {t("Antwort vorlesen")}
        </label>
        <small>{t("Bei einer Sprachfrage verarbeitet Microsoft Azure Speech deine Aufnahme. Foundry erhält die Frage und das geöffnete Rezept.")}</small>
      </form>
      <p className="cook-assistant-status" role="status">{status}</p>
      {reply?.locale === language && (
        <div className="cook-assistant-reply" data-grounded={reply.grounded} aria-live="polite">
          <p>{reply.answer}</p>
          {reply.audio && <button className="icon-button" type="button" disabled={busy || mode === "speaking"}
            onClick={() => {
              preparePlayback();
              void play(reply, startActivity());
            }} aria-label={t("Antwort vorlesen")}><Volume2 size={17} /></button>}
        </div>
      )}
    </section>
  );
}
