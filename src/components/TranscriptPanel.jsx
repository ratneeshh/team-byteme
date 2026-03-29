import { useState } from "react";
import { translateTranscript } from "../services/groq";

export default function TranscriptPanel({ transcript, loading, apiKey, languageCode }) {
  const [translated, setTranslated]   = useState(null);
  const [translating, setTranslating] = useState(false);
  const [transError, setTransError]   = useState(null);

  const isEnglish = !languageCode || languageCode === "en";

  const handleTranslate = async () => {
    setTranslating(true); setTransError(null);
    try {
      const result = await translateTranscript(transcript, apiKey);
      setTranslated(result);
    } catch (err) {
      setTransError(err.message);
    } finally {
      setTranslating(false);
    }
  };

  if (loading) {
    return (
      <div className="loading-state">
        <div className="pulse-ring" />
        <p>Transcribing with Whisper large-v3...</p>
      </div>
    );
  }

  const displayText = translated || transcript;
  const words = displayText?.trim().split(/\s+/).filter(Boolean).length || 0;

  return (
    <div className="transcript-panel">
      <div className="transcript-meta">
        <span className="transcript-label">
          {translated ? "Translated Transcript (English)" : "Raw Transcript"}
        </span>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span className="word-count">{words} words</span>
          {!isEnglish && !translated && (
            <button className="translate-btn" onClick={handleTranslate} disabled={translating}>
              {translating ? "⏳ Translating..." : "🌐 Translate to English"}
            </button>
          )}
          {translated && (
            <button className="translate-btn translate-btn-reset" onClick={() => { setTranslated(null); setTransError(null); }}>
              ↺ Show Original
            </button>
          )}
        </div>
      </div>

      {transError && (
        <div className="error-box" style={{ marginBottom: "8px" }}>
          ⚠️ Translation failed: {transError}
        </div>
      )}

      <p className="transcript-text">{displayText}</p>

      {translated && (
        <p style={{ fontSize: "11px", color: "var(--text3)", marginTop: "8px" }}>
          * Translation is for reference only and is not saved to the database.
        </p>
      )}
    </div>
  );
}
