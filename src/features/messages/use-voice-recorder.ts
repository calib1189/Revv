"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_VOICE_NOTE_MS, pickVoiceNoteFormat } from "@/lib/messages/attachment";

export interface VoiceRecording {
  blob: Blob;
  durationMs: number;
  format: { contentType: string; extension: string };
}

type Pending = { resolve: (r: VoiceRecording | null) => void; keep: boolean };

/** Records a voice note with the browser's MediaRecorder: start() asks
 * for the microphone, finish() stops and hands back the recording,
 * cancel() throws it away. Stops by itself at MAX_VOICE_NOTE_MS and calls
 * onLimit, so the caller can send it the way Instagram does. */
export function useVoiceRecorder(onLimit: () => void) {
  const [recording, setRecording] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const pendingRef = useRef<Pending | null>(null);
  const onLimitRef = useRef(onLimit);
  useEffect(() => {
    onLimitRef.current = onLimit;
  });

  const release = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    recorderRef.current = null;
    setRecording(false);
    setElapsedMs(0);
  }, []);

  useEffect(() => {
    if (!recording) return;
    const id = window.setInterval(() => {
      const ms = Date.now() - startedAtRef.current;
      setElapsedMs(ms);
      if (ms >= MAX_VOICE_NOTE_MS) onLimitRef.current();
    }, 200);
    return () => window.clearInterval(id);
  }, [recording]);

  // Leaving the screen mid-recording turns the microphone off.
  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), []);

  /** Resolves to an error message, or null once recording has started. */
  const start = useCallback(async (): Promise<string | null> => {
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      return "Voice messages aren't supported on this device.";
    }
    const format = pickVoiceNoteFormat((t) => MediaRecorder.isTypeSupported(t));
    if (!format) return "Voice messages aren't supported on this device.";
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return "Allow microphone access to send a voice message.";
    }
    const recorder = new MediaRecorder(stream, { mimeType: format.mimeType });
    chunksRef.current = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      const pending = pendingRef.current;
      pendingRef.current = null;
      const durationMs = Math.min(Date.now() - startedAtRef.current, MAX_VOICE_NOTE_MS);
      const blob = new Blob(chunksRef.current, { type: format.contentType });
      release();
      pending?.resolve(pending.keep && blob.size > 0 ? { blob, durationMs, format } : null);
    };
    streamRef.current = stream;
    recorderRef.current = recorder;
    startedAtRef.current = Date.now();
    recorder.start(250);
    setElapsedMs(0);
    setRecording(true);
    return null;
  }, [release]);

  const stop = useCallback((keep: boolean): Promise<VoiceRecording | null> => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === "inactive") return Promise.resolve(null);
    return new Promise((resolve) => {
      pendingRef.current = { resolve, keep };
      recorder.stop();
    });
  }, []);

  return {
    recording,
    elapsedMs,
    start,
    finish: useCallback(() => stop(true), [stop]),
    cancel: useCallback(() => void stop(false), [stop]),
  };
}
