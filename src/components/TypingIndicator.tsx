"use client";

export default function TypingIndicator() {
  return (
    <div className="flex gap-4 animate-fade-up">
      <div className="shrink-0 mt-0.5">
        <div
          className="w-7 h-7 rounded-xl flex items-center justify-center"
          style={{ background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)", boxShadow: "0 2px 8px rgba(99,102,241,0.30)" }}
        >
          <svg viewBox="0 0 24 24" fill="none" className="w-3.5 h-3.5">
            <path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 17l-6.2 4.3 2.4-7.4L2 9.4h7.6z" fill="white" opacity="0.9"/>
          </svg>
        </div>
      </div>
      <div className="flex items-center gap-1.5 py-2">
        <div className="typing-dot" />
        <div className="typing-dot" />
        <div className="typing-dot" />
      </div>
    </div>
  );
}
