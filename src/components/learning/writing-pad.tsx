"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { Panel, SectionHeading } from "@/components/studio/ui";
type Stroke = { width: number; points: { x: number; y: number }[] };
export function WritingPad() {
  const canvas = useRef<HTMLCanvasElement>(null),
    active = useRef<Stroke | null>(null),
    pointer = useRef<number | null>(null),
    [strokes, setStrokes] = useState<Stroke[]>([]),
    [width, setWidth] = useState(6),
    [char, setChar] = useState("あ");
  const paint = useCallback((list: Stroke[], draft: Stroke | null = null) => {
    const c = canvas.current,
      ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    ctx.clearRect(0, 0, 400, 400);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#282a34";
    ctx.fillStyle = "#282a34";
    for (const stroke of [...list, ...(draft ? [draft] : [])]) {
      if (!stroke.points.length) continue;
      ctx.lineWidth = stroke.width;
      ctx.beginPath();
      const first = stroke.points[0];
      if (stroke.points.length === 1) {
        ctx.arc(first.x, first.y, stroke.width / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.moveTo(first.x, first.y);
        for (const p of stroke.points.slice(1)) ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
    }
  }, []);
  useEffect(() => {
    paint(strokes);
  }, [strokes, paint]);
  function point(e: PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(400, ((e.clientX - r.left) / r.width) * 400)),
      y: Math.max(0, Math.min(400, ((e.clientY - r.top) / r.height) * 400)),
    };
  }
  function down(e: PointerEvent<HTMLCanvasElement>) {
    if (pointer.current !== null || strokes.length >= 200) return;
    pointer.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    active.current = { width, points: [point(e)] };
    paint(strokes, active.current);
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    if (pointer.current !== e.pointerId || !active.current) return;
    if (active.current.points.length < 2000)
      active.current.points.push(point(e));
    paint(strokes, active.current);
  }
  function up(e: PointerEvent<HTMLCanvasElement>) {
    if (pointer.current !== e.pointerId) return;
    const finished = active.current;
    pointer.current = null;
    active.current = null;
    if (finished) setStrokes((s) => [...s, finished]);
  }
  function cancel() {
    pointer.current = null;
    active.current = null;
    paint(strokes);
  }
  return (
    <section className="mt-6">
      <SectionHeading
        title="Handwriting pad"
        description="Trace the chosen kana. Adjustable brush and real undo; no automated stroke-order score."
      />
      <Panel className="mf-stack">
        <div className="flex gap-2 flex-wrap" aria-label="Choose kana">
          {["あ", "い", "う", "カ", "コ"].map((c) => (
            <button
              key={c}
              type="button"
              className={`mf-button ${char === c ? "primary" : "secondary"} jp`}
              aria-pressed={char === c}
              onClick={() => {
                setChar(c);
                setStrokes([]);
              }}
            >
              {c}
            </button>
          ))}
        </div>
        <div
          style={{
            position: "relative",
            width: "min(100%,340px)",
            aspectRatio: "1",
            margin: "auto",
            background: "white",
            border: "1px solid var(--line)",
            borderRadius: 14,
            overflow: "hidden",
          }}
        >
          <div
            aria-hidden
            style={{
              position: "absolute",
              inset: 0,
              backgroundImage:
                "linear-gradient(90deg,transparent 49.7%,#e8ddd8 50%,transparent 50.3%),linear-gradient(transparent 49.7%,#e8ddd8 50%,transparent 50.3%)",
              display: "grid",
              placeItems: "center",
              fontSize: "clamp(140px,40vw,240px)",
              color: "#edd8d9",
            }}
            className="jp"
          >
            {char}
          </div>
          <canvas
            ref={canvas}
            width={400}
            height={400}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={cancel}
            aria-label={`Writing practice for ${char}`}
            style={{
              position: "absolute",
              inset: 0,
              height: "100%",
              width: "100%",
              touchAction: "none",
            }}
          />
        </div>
        <label className="mf-field">
          Brush width · {width}px{" "}
          <input
            type="range"
            min={2}
            max={22}
            value={width}
            onChange={(e) => setWidth(Number(e.target.value))}
            aria-label="Brush width"
            style={{ accentColor: "var(--brand)", minHeight: 28 }}
          />
        </label>
        <div className="flex gap-2">
          <button
            className="mf-button secondary"
            disabled={!strokes.length}
            onClick={() => setStrokes((s) => s.slice(0, -1))}
          >
            <RotateCcw size={16} /> Undo
          </button>
          <button
            className="mf-button secondary"
            disabled={!strokes.length}
            onClick={() => setStrokes([])}
          >
            <Trash2 size={16} /> Clear
          </button>
        </div>
        <p className="text-xs text-[var(--muted)]" role="status">
          {strokes.length} strokes on this sheet. Local practice only; not
          uploaded.
        </p>
      </Panel>
    </section>
  );
}
