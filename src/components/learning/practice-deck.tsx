"use client";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Headphones,
  Info,
  RotateCcw,
  Volume2,
} from "lucide-react";
import { ActionLink, Panel, Pill } from "@/components/studio/ui";
import { deckInfo, type ModuleKey } from "@/lib/starter-practice";
export function PracticeDeck({ module }: { module: ModuleKey }) {
  const info = deckInfo[module],
    questions = info.questions,
    [idx, setIdx] = useState(0),
    [answers, setAnswers] = useState<Record<string, number>>({}),
    [done, setDone] = useState(false),
    [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null),
    [audioStatus, setAudioStatus] = useState("");
  const q = questions[idx],
    selected = answers[q.id],
    answered = selected !== undefined,
    score = questions.filter((x) => answers[x.id] === x.answer).length;
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis,
      load = () =>
        setVoice(
          synth.getVoices().find((v) => /^ja(?:-|_)/i.test(v.lang)) ?? null,
        );
    load();
    synth.addEventListener("voiceschanged", load);
    return () => {
      synth.removeEventListener("voiceschanged", load);
      synth.cancel();
    };
  }, []);
  function listen() {
    if (!voice || !q.spoken) return;
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const utterance = new SpeechSynthesisUtterance(q.spoken);
      utterance.lang = "ja-JP";
      utterance.voice = voice;
      utterance.rate = 0.82;
      utterance.onstart = () =>
        setAudioStatus("Playing device Japanese voice.");
      utterance.onend = () => setAudioStatus("Playback ended.");
      utterance.onerror = () =>
        setAudioStatus("Playback failed. Check your device audio settings.");
      synth.speak(utterance);
      setAudioStatus("Starting playback…");
    } catch {
      setAudioStatus("Playback unavailable.");
    }
  }
  function next() {
    if (!answered) return;
    setAudioStatus("");
    if (idx === questions.length - 1) setDone(true);
    else setIdx((v) => v + 1);
  }
  function restart() {
    setAnswers({});
    setIdx(0);
    setDone(false);
    setAudioStatus("");
  }
  return (
    <div className="mf-stack">
      <div className="mf-local-note">
        <Info size={18} />
        <div>
          <strong>Local starter practice</strong>Your answers are checked on
          this screen. They are not synced to XP, streaks or account review
          history.
        </div>
      </div>
      {done ? (
        <Panel className="mf-state">
          <div className="state-icon">
            <CheckCircle2 size={28} />
          </div>
          <h2>Practice complete!</h2>
          <p>
            You answered {score} of {questions.length} questions correctly in
            this session.
          </p>
          <div className="flex flex-wrap gap-2 justify-center">
            <button className="mf-button primary" onClick={restart}>
              <RotateCcw size={15} /> Try again
            </button>
            <ActionLink href="/learn" variant="secondary">
              More practice
            </ActionLink>
          </div>
        </Panel>
      ) : (
        <Panel className="mf-flashcard">
          <div className="card-meta">
            <Pill tone="rose">BEGINNER · N5 PRACTICE</Pill>
            <span className="text-[var(--muted)] text-xs">
              Question {idx + 1}/{questions.length}
            </span>
          </div>
          <div className="mf-progress-track">
            <span
              style={{
                width: `${(Object.keys(answers).length / questions.length) * 100}%`,
              }}
            />
          </div>
          <span className="eyebrow mt-1">{q.question}</span>
          <div
            className={`jp jp-front ${q.prompt.length > 10 ? "card-long" : ""}`}
            lang="ja"
          >
            {q.prompt}
          </div>
          {q.reading && (
            <p className="text-sm text-[var(--muted)]">{q.reading}</p>
          )}
          {q.spoken && (
            <div className="flex flex-col items-center gap-2">
              <button
                className="mf-button secondary"
                onClick={listen}
                disabled={!voice}
              >
                <Volume2 size={15} /> Listen (device voice)
              </button>
              <p
                className="text-[11px] text-[var(--muted)] flex items-center gap-1"
                role="status"
              >
                <Headphones size={13} />
                {voice
                  ? audioStatus ||
                    "Device Japanese speech; not a native recording."
                  : "Japanese device voice unavailable."}
              </p>
            </div>
          )}
          <div className="mf-choice-list">
            {q.choices.map((c, i) => (
              <button
                key={c}
                disabled={answered}
                onClick={() => setAnswers((v) => ({ ...v, [q.id]: i }))}
                className={
                  answered
                    ? i === q.answer
                      ? "correct"
                      : selected === i
                        ? "incorrect"
                        : ""
                    : ""
                }
              >
                {String.fromCharCode(65 + i)}. {c}
              </button>
            ))}
          </div>
          {answered && (
            <div
              role="status"
              className={`mf-notice w-full ${selected === q.answer ? "success" : ""}`}
            >
              <strong>
                {selected === q.answer ? "Correct!" : "Not quite."}
              </strong>{" "}
              {q.explanation}
              {q.example && <p className="mt-1">{q.example}</p>}
            </div>
          )}
          <div className="flex gap-2 flex-wrap justify-between w-full">
            <button
              disabled={idx === 0}
              onClick={() => {
                setIdx((i) => i - 1);
                setAudioStatus("");
              }}
              className="mf-button secondary"
            >
              <ArrowLeft size={15} /> Previous
            </button>
            <button
              className="mf-button primary"
              disabled={!answered}
              onClick={next}
            >
              {idx === questions.length - 1 ? "Finish" : "Next"}{" "}
              <ArrowRight size={15} />
            </button>
          </div>
        </Panel>
      )}
    </div>
  );
}
