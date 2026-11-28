"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";

type ChatMessage = {
  id: number;
  role: "user" | "assistant" | "error";
  content: string;
};

const suggestions = [
  "Where is the ISS right now?",
  "Any strong earthquakes today?",
  "What launches next?",
];

export function AskUniverseChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 0,
      role: "assistant",
      content:
        "Ask me about the ISS, today’s earthquakes, upcoming launches, or the science behind them. I’ll use the live feeds when they are available.",
    },
  ]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const nextId = useRef(1);

  async function ask(rawQuestion: string) {
    const trimmed = rawQuestion.trim();
    if (!trimmed || loading) return;
    const userId = nextId.current++;
    setMessages((previous) => [...previous, { id: userId, role: "user", content: trimmed }]);
    setQuestion("");
    setLoading(true);
    try {
      const response = await fetch("/api/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: trimmed }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { answer?: unknown; error?: unknown }
        | null;
      if (!response.ok) {
        const message =
          typeof payload?.error === "string"
            ? payload.error
            : "Ask the Universe could not answer just now. Please try again.";
        setMessages((previous) => [
          ...previous,
          { id: nextId.current++, role: "error", content: message },
        ]);
        return;
      }
      const answer =
        typeof payload?.answer === "string" && payload.answer.trim()
          ? payload.answer.trim()
          : "I could not produce an answer from the available data.";
      setMessages((previous) => [
        ...previous,
        { id: nextId.current++, role: "assistant", content: answer },
      ]);
    } catch {
      setMessages((previous) => [
        ...previous,
        {
          id: nextId.current++,
          role: "error",
          content: "The chat request failed. Check your connection and try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ask(question);
  }

  return (
    <section className="ask-universe" aria-labelledby="ask-universe-heading">
      <div className="ask-universe-heading">
        <div>
          <p className="eyebrow">ASK THE UNIVERSE</p>
          <h2 id="ask-universe-heading">Questions, grounded in live data.</h2>
        </div>
        <p>
          Answers use the current ISS position, upcoming launches, and stronger recent earthquakes when those feeds respond. If live data is missing, the answer should say so.
        </p>
      </div>

      <div className="ask-chat" aria-live="polite">
        {messages.map((message) => (
          <div key={message.id} className={`ask-message ask-message-${message.role}`}>
            <span>{message.role === "user" ? "You" : message.role === "error" ? "Notice" : "Orion"}</span>
            <p>{message.content}</p>
          </div>
        ))}
        {loading && (
          <div className="ask-message ask-message-assistant" role="status" aria-label="Orion is answering">
            <span>Orion</span>
            <p className="ask-typing" aria-hidden="true"><i /><i /><i /></p>
          </div>
        )}
      </div>

      <div className="ask-suggestions" aria-label="Suggested questions">
        {suggestions.map((suggestion) => (
          <button type="button" key={suggestion} onClick={() => void ask(suggestion)} disabled={loading}>
            {suggestion}
          </button>
        ))}
      </div>

      <form className="ask-form" onSubmit={onSubmit}>
        <label htmlFor="ask-universe-question">Your question</label>
        <div>
          <input
            id="ask-universe-question"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="Where is the ISS right now?"
            maxLength={1000}
            disabled={loading}
          />
          <button type="submit" disabled={loading || question.trim().length === 0}>
            {loading ? "Asking…" : "Ask"}
          </button>
        </div>
      </form>
    </section>
  );
}
