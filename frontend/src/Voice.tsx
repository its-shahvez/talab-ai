import { useState, useRef, useEffect } from "react";
import { Mic, Square, Upload, X } from "lucide-react";
import { api, AI, ErrorBox, useAction, useLang } from "./core";
export async function wav(file: Blob, config: AI) {
  if (file.size > config.mb * 1048576) throw Error("tooLarge");
  const ctx = new AudioContext({ sampleRate: 16000 });
  try {
    const audio = await ctx.decodeAudioData(await file.arrayBuffer());
    if (audio.duration > config.seconds) throw Error("tooLarge");
    const data = audio.getChannelData(0),
      buf = new ArrayBuffer(44 + data.length * 2),
      v = new DataView(buf);
    const write = (p: number, s: string) =>
      [...s].forEach((x, i) => v.setUint8(p + i, x.charCodeAt(0)));
    write(0, "RIFF");
    v.setUint32(4, buf.byteLength - 8, true);
    write(8, "WAVEfmt ");
    v.setUint32(16, 16, true);
    v.setUint16(20, 1, true);
    v.setUint16(22, 1, true);
    v.setUint32(24, 16000, true);
    v.setUint32(28, 32000, true);
    v.setUint16(32, 2, true);
    v.setUint16(34, 16, true);
    write(36, "data");
    v.setUint32(40, data.length * 2, true);
    data.forEach((n, i) =>
      v.setInt16(i * 2 + 44, Math.max(-1, Math.min(1, n)) * 32767, true),
    );
    return new Blob([buf], { type: "audio/wav" });
  } finally {
    await ctx.close();
  }
}
export function Voice({
  config,
  transcript,
}: {
  config: AI;
  transcript: (text: string) => void;
}) {
  const { t, l } = useLang(),
    ref = useRef<MediaRecorder | null>(null),
    [duration, time] = useState(0),
    [recording, set] = useState(false),
    [clip, change] = useState<Blob>(),
    [url, source] = useState("");
  useEffect(() => {
    if (!clip) return;
    const obj = URL.createObjectURL(clip);
    source(obj);
    return () => URL.revokeObjectURL(obj);
  }, [clip]);
  useEffect(
    () => () => {
      if (ref.current) {
        ref.current.onstop = null;
        ref.current.stream.getTracks().forEach((t) => t.stop());
      }
    },
    [],
  );
  function stop(cancel = false) {
    const recorder = ref.current;
    if (!recorder) return;
    if (cancel) recorder.onstop = null;
    if (recorder.state !== "inactive") recorder.stop();
    recorder.stream.getTracks().forEach((t) => t.stop());
    set(false);
  }
  useEffect(() => {
    if (!recording) return;
    const id = setInterval(() => time((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, [recording]);
  useEffect(() => {
    if (duration >= config.seconds && recording) stop();
  }, [duration]);
  const start = useAction(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      ref.current = r;
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => chunks.push(e.data);
      r.onstop = () => {
        change(new Blob(chunks, { type: r.mimeType }));
        set(false);
        stream.getTracks().forEach((t) => t.stop());
      };
      r.start();
      set(true);
      time(0);
      change(undefined);
    } catch {
      stop(true);
      throw Error("mic");
    }
  });
  const send = useAction(
    async () => {
      const data = new FormData();
      data.append("file", await wav(clip!, config), "voice.wav");
      data.append("consent", "true");
      return api("/ai/audio", data);
    },
    (d) => transcript(d.text),
  );
  return (
    <section className="voice">
      <p>
        {l(
          "Audio stays in this browser until transcription. Gemini receives the clip. Talab does not retain it.",
          "يبقى الصوت في المتصفح حتى طلب التفريغ. يُرسل المقطع إلى Gemini ولا يحتفظ به طلب.",
        )}{" "}
        {config.seconds}s · {config.mb} MB
      </p>
      <div className="actions">
        {recording ? (
          <>
            <button onClick={() => stop()}>
              <Square />
              {t("stop")} {duration}s
            </button>
            <button onClick={() => stop(true)}>{t("cancel")}</button>
          </>
        ) : (
          <>
            <button disabled={start.isPending} onClick={() => start.mutate()}>
              <Mic />
              {t("record")}
            </button>
            <label className="secondary file">
              <Upload />
              {t("upload")}
              <input
                type="file"
                accept="audio/*"
                onChange={(e) => change(e.target.files?.[0])}
              />
            </label>
          </>
        )}
      </div>
      {clip && (
        <>
          <audio controls src={url} />
          <div className="actions">
            <button
              disabled={!config.enabled || send.isPending}
              onClick={() => send.mutate()}
            >
              {send.isPending
                ? t("loading")
                : l("Send to Gemini & transcribe", "إرسال إلى Gemini للتفريغ")}
            </button>
            <button aria-label={t("remove")} onClick={() => change(undefined)}>
              <X />
            </button>
          </div>
        </>
      )}
      {!config.enabled && <small>{t("offline")}</small>}
      <ErrorBox error={start.error || send.error} />
    </section>
  );
}
