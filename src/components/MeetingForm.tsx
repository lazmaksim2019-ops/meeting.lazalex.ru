"use client";

import { useRef, useState } from "react";
import {
  EXAMPLE_TEXT,
  MAX_TEXT_LENGTH,
  formatResultForCopy,
  type MeetingResult,
} from "@/lib/meeting";
import { submitMeetingText } from "@/lib/client";

type Status = "idle" | "loading" | "error" | "done";

/* Decorative inline icons. All aria-hidden: the button text carries
   the meaning, the icon is only a visual cue. */

function SparkIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true" focusable="false">
      <path
        d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4L12 3z"
        fill="currentColor"
      />
      <path d="M19 15.5l.8 2.2 2.2.8-2.2.8L19 21.5l-.8-2.2-2.2-.8 2.2-.8L19 15.5z" fill="currentColor" opacity="0.65" />
    </svg>
  );
}

function DocIcon() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true" focusable="false">
      <path
        d="M7 3h7l4 4v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M14 3v4h4" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M9.5 13h5M9.5 16.5h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function ClearIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true" focusable="false">
      <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true" focusable="false">
      <rect x="9" y="9" width="11" height="11" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true" focusable="false">
      <path d="M4.5 12.5l5 5L19.5 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true" focusable="false">
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" stroke="currentColor" strokeWidth="1.9" />
      <path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.9" />
      <path d="M12 7.5v5.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
      <circle cx="12" cy="16.4" r="1.25" fill="currentColor" />
    </svg>
  );
}

function InputIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true" focusable="false">
      <path d="M4 6.5h16M4 12h11M4 17.5h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function ResultIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true" focusable="false">
      <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Animated wave shown while the model reads the transcript.
const LOADING_BARS = [14, 26, 38, 22, 44, 30, 18, 36, 48, 28, 40, 20, 32, 24, 42, 16, 30, 22];

function LoadingWave() {
  return (
    <span className="loading-wave" aria-hidden="true">
      {LOADING_BARS.map((height, index) => (
        <span
          key={index}
          style={
            {
              "--h": `${height}px`,
              "--d": `${index * 70}ms`,
            } as React.CSSProperties
          }
        />
      ))}
    </span>
  );
}

export default function MeetingForm() {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [errorKind, setErrorKind] = useState<"validation" | "server">("server");
  const [result, setResult] = useState<MeetingResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  // One polite live region announces the finished protocol and a
  // successful copy; it lives outside role="status"/role="alert" blocks.
  const [announcement, setAnnouncement] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const loading = status === "loading";

  async function handleSubmit() {
    if (loading) return; // one request at a time, double clicks are ignored
    setStatus("loading");
    setError(null);
    setCopied(false);
    setAnnouncement("");

    const outcome = await submitMeetingText(text);
    if (outcome.ok) {
      setResult(outcome.result);
      setStatus("done");
      setAnnouncement(
        outcome.result.tasks.length > 0
          ? `Протокол готов. Задач: ${outcome.result.tasks.length}.`
          : "Протокол готов. Задач на встрече не обсуждали.",
      );
    } else {
      // The entered text is intentionally left untouched on error,
      // so the user can simply press the button again.
      setError(outcome.error);
      setErrorKind(outcome.kind);
      setStatus("error");
    }
  }

  function handleExample() {
    setText(EXAMPLE_TEXT);
    setError(null);
    if (status === "error") setStatus("idle");
    textareaRef.current?.focus();
  }

  function handleClear() {
    setText("");
    setResult(null);
    setError(null);
    setStatus("idle");
    setCopied(false);
    setAnnouncement("");
    textareaRef.current?.focus();
  }

  async function handleCopy() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(formatResultForCopy(result));
      setAnnouncement("");
      window.setTimeout(() => setAnnouncement("Скопировано."), 60);
      setCopied(true);
      setCopyFailed(false);
      window.setTimeout(() => setCopied(false), 3000);
    } catch {
      setCopied(false);
      setCopyFailed(true);
    }
  }

  return (
    <div className="workspace" aria-busy={loading}>
      <p className="visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
      <section className="sheet input-sheet" aria-labelledby="input-title">
        <div className="sheet-head">
          <h2 id="input-title">
            <span className="head-icon" aria-hidden="true">
              <InputIcon />
            </span>
            Текст встречи
          </h2>
          <span className="sheet-no">шаг 01</span>
        </div>

        <label className="visually-hidden" htmlFor="meeting-text">
          Текст встречи
        </label>
        <textarea
          id="meeting-text"
          ref={textareaRef}
          value={text}
          onChange={(event) => { setText(event.target.value); setCopied(false); setCopyFailed(false); }}
          placeholder="Вставьте сюда расшифровку разговора…"
          rows={14}
          aria-describedby="text-hint"
          onKeyDown={(event) => {
            if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
              event.preventDefault();
              void handleSubmit();
            }
          }}
          aria-invalid={status === "error" && errorKind === "validation"}
          className={status === "error" && errorKind === "validation" ? "invalid" : undefined}
        />
        <p className="hint">
          <span className="counter">
            {text.length.toLocaleString("ru-RU")} из{" "}
            {MAX_TEXT_LENGTH.toLocaleString("ru-RU")} символов
          </span>
          <span className="hint-note">Ctrl+Enter - составить протокол</span>
        </p>
        <p id="text-hint" className="visually-hidden">
          Ответственные и сроки будут показаны только если названы в тексте.
        </p>

        <div className="actions">
          <button
            type="button"
            className={status === "done" || status === "error" ? "ghost primary-action" : "primary primary-action"}
            onClick={handleSubmit}
            aria-disabled={loading}
          >
            <SparkIcon />
            {loading ? "Составляем…" : "Составить протокол"}
          </button>
          <button type="button" className="ghost" onClick={handleExample} disabled={loading}>
            <DocIcon />
            Вставить пример
          </button>
          <button
            type="button"
            className="ghost"
            onClick={handleClear}
            disabled={loading || (text === "" && result === null)}
          >
            <ClearIcon />
            Очистить
          </button>
        </div>
      </section>

      <section className="sheet result-sheet" aria-labelledby="result-title">
        <div className="sheet-head">
          <h2 id="result-title">
            <span className="head-icon" aria-hidden="true">
              <ResultIcon />
            </span>
            Протокол
          </h2>
          <span className="sheet-no">шаг 02</span>
        </div>

        <div className="result-body">
          {status === "idle" && (
            <div className="placeholder">
              <span className="placeholder-wave" aria-hidden="true">
                <span /><span /><span /><span /><span /><span /><span />
              </span>
              <p className="placeholder-title">Здесь появится протокол</p>
              <div className="ghost-lines" aria-hidden="true">
                <span /><span className="short" /><span /><span className="mid" />
              </div>
            </div>
          )}

          {loading && (
            <div className="loading" role="status">
              <LoadingWave />
              <p className="loading-title">Читаем расшифровку и составляем протокол…</p>
              <p className="loading-note">Обычно это занимает несколько секунд.</p>
              <div className="skeleton" aria-hidden="true">
                <span /><span /><span className="short" />
                <span className="task-row" /><span className="task-row" /><span className="task-row" />
              </div>
            </div>
          )}

          {status === "error" && error && (
            <div className="error-wrap">
              <div className="error-box" role="alert">
                <p className="error-title">
                  <span className="error-icon" aria-hidden="true">
                    <AlertIcon />
                  </span>
                  Не получилось
                </p>
                <p>{error}</p>
                {errorKind === "server" ? (
                  <button type="button" className="primary" onClick={handleSubmit}>
                    Повторить запрос
                  </button>
                ) : (
                  <button
                    type="button"
                    className="primary"
                    onClick={() => textareaRef.current?.focus()}
                  >
                    Вставить текст
                  </button>
                )}
              </div>
            </div>
          )}

          {status === "done" && result && (
            <div className="result">
              <h3>Резюме встречи</h3>
              <p className="summary">{result.summary}</p>

              <h3>
                Задачи
                {result.tasks.length > 0 && (
                  <span className="tasks-count">{result.tasks.length}</span>
                )}
              </h3>
              {result.tasks.length === 0 ? (
                <p className="no-tasks">
                  Задач на встрече не обсуждали.
                </p>
              ) : (
                <ol className="tasks">
                  {result.tasks.map((task, index) => (
                    <li key={`${index}-${task.title}`}>
                      <span className="task-no" aria-hidden="true">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="task-main">
                        <span className="task-title">{task.title}</span>
                        {(task.owner || task.deadline) && (
                          <span className="task-meta">
                            {task.owner && (
                              <span className="chip chip-owner">
                                <span className="chip-initial" aria-hidden="true">
                                  {task.owner.trim().charAt(0).toUpperCase()}
                                </span>
                                <span className="visually-hidden">ответственный: </span>
                                {task.owner}
                              </span>
                            )}
                            {task.deadline && (
                              <span className="chip chip-deadline">
                                <CalendarIcon />
                                <span className="visually-hidden">срок: </span>
                                {task.deadline}
                              </span>
                            )}
                          </span>
                        )}
                      </span>
                    </li>
                  ))}
                </ol>
              )}

              <button type="button" className="primary copy" onClick={handleCopy}>
                {copied ? <CheckIcon /> : <CopyIcon />}
                {copied ? "Скопировано" : "Скопировать протокол"}
              </button>
              {copyFailed && (
                <p className="copy-failed" role="alert">
                  Не удалось скопировать. Выделите текст протокола вручную.
                </p>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
