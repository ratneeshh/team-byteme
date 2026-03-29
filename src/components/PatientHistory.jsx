import { useState, useEffect } from "react";
import { supabase } from "../services/supabase";

export default function PatientHistory({ userId, onClose }) {
  const [logs, setLogs]       = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(null);
  const [activeTab, setActiveTab] = useState({});
  const [search, setSearch]   = useState("");

  useEffect(() => { fetchLogs(); }, []);

  const fetchLogs = async () => {
    setLoading(true);
    const query = supabase
      .from("session_logs")
      .select("*")
      .order("created_at", { ascending: false });

    // Filter by userId if provided (doctor sees only their own sessions)
    if (userId) query.eq("user_id", userId);

    const { data, error } = await query;
    if (!error) setLogs(data || []);
    setLoading(false);
  };

  const toggleExpand = (id) => {
    setExpanded(prev => prev === id ? null : id);
    setActiveTab(prev => ({ ...prev, [id]: prev[id] || "transcript" }));
  };

  const formatDate = (iso) =>
    new Date(iso).toLocaleDateString("en-IN", {
      day: "2-digit", month: "short", year: "numeric",
      hour: "2-digit", minute: "2-digit",
    });

  const filtered = logs.filter(log => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      log.patient_id?.toLowerCase().includes(q) ||
      log.patient_name?.toLowerCase().includes(q) ||
      log.transcript?.toLowerCase().includes(q) ||
      log.clinical_data?.chief_complaint?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="history-overlay">
      <div className="history-panel">
        <div className="history-header">
          <div>
            <h2 className="history-title">🗂️ Session History of Doctor</h2>
            <p style={{ fontSize: "12px", color: "var(--text3)", marginTop: "2px" }}>
              {logs.length} session{logs.length !== 1 ? "s" : ""} recorded
            </p>
          </div>
          <button className="history-close" onClick={onClose}>✕</button>
        </div>

        {/* Search */}
        <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--border)" }}>
          <input
            className="key-input"
            style={{ marginBottom: 0 }}
            placeholder="🔍 Search by patient, ID, complaint..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <div className="history-body">
          {loading && (
            <div className="loading-state">
              <div className="pulse-ring" /><p>Loading sessions...</p>
            </div>
          )}

          {!loading && filtered.length === 0 && (
            <div className="loading-state">
              <p style={{ fontSize: "32px" }}>{search ? "🔍" : "📭"}</p>
              <p>{search ? "No sessions match your search." : "No sessions recorded yet."}</p>
            </div>
          )}

          {!loading && filtered.map((log) => {
            const isOpen = expanded === log.id;
            const tab = activeTab[log.id] || "transcript";

            return (
              <div key={log.id} className="history-card">
                <div className="history-card-header" onClick={() => toggleExpand(log.id)}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                      {log.patient_name && (
                        <span style={{ fontWeight: 600, fontSize: 13, color: "var(--text)" }}>{log.patient_name}</span>
                      )}
                      <span className="history-badge" style={{ fontFamily: "var(--mono)" }}>{log.patient_id || "No ID"}</span>
                    </div>
                    <div style={{ fontSize: "12px", color: "var(--text3)", marginTop: "4px" }}>
                      🕒 {formatDate(log.created_at)}
                    </div>
                    {log.clinical_data?.chief_complaint && (
                      <div style={{ fontSize: 12, color: "var(--text2)", marginTop: 4 }}>
                        Chief complaint: <em>{log.clinical_data.chief_complaint.slice(0, 80)}</em>
                      </div>
                    )}
                    {/* Quick pills */}
                    {log.clinical_data && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 6 }}>
                        {log.clinical_data.diagnosis?.slice(0, 2).map((d, i) => (
                          <span key={i} className="psh-pill psh-pill-blue">🔬 {d.slice(0, 30)}</span>
                        ))}
                        {log.clinical_data.medications?.slice(0, 2).map((m, i) => (
                          <span key={i} className="psh-pill psh-pill-green">💊 {m.slice(0, 30)}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  <span style={{ fontSize: "12px", color: "var(--text3)", transition: "transform 0.2s", transform: isOpen ? "rotate(180deg)" : "rotate(0deg)" }}>▼</span>
                </div>

                {isOpen && (
                  <div className="history-card-body">
                    <div className="tabs" style={{ borderBottom: "1px solid var(--border)" }}>
                      {["transcript", "soap", "clinical", "fhir"].map((t) => (
                        <button
                          key={t}
                          className={`tab ${tab === t ? "active" : ""}`}
                          onClick={() => setActiveTab(prev => ({ ...prev, [log.id]: t }))}
                        >
                          {t === "transcript" && "📝 Transcript"}
                          {t === "soap"       && "🩺 SOAP"}
                          {t === "clinical"   && "📋 Clinical"}
                          {t === "fhir"       && "⚕️ FHIR"}
                        </button>
                      ))}
                    </div>

                    <div style={{ padding: "16px" }}>
                      {tab === "transcript" && (
                        <p style={{ fontSize: "14px", lineHeight: "1.75", color: "var(--text)" }}>
                          {log.transcript || <em style={{ color: "var(--text3)" }}>No transcript</em>}
                        </p>
                      )}

                      {tab === "soap" && log.clinical_data?.soap && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                          {[
                            { key: "subjective", label: "S — Subjective", color: "#2563eb" },
                            { key: "objective",  label: "O — Objective",  color: "#059669" },
                            { key: "assessment", label: "A — Assessment", color: "#d97706" },
                            { key: "plan",       label: "P — Plan",       color: "#7c3aed" },
                          ].map(({ key, label, color }) => log.clinical_data.soap[key] ? (
                            <div key={key} style={{ borderLeft: `3px solid ${color}`, paddingLeft: 12 }}>
                              <div style={{ fontWeight: 700, fontSize: 12, color, marginBottom: 4 }}>{label}</div>
                              <p style={{ fontSize: 13, lineHeight: 1.7, color: "var(--text2)" }}>{log.clinical_data.soap[key]}</p>
                            </div>
                          ) : null)}
                        </div>
                      )}

                      {tab === "soap" && !log.clinical_data?.soap && (
                        <p style={{ color: "var(--text3)", fontSize: 13 }}>No SOAP note available for this session.</p>
                      )}

                      {tab === "clinical" && (
                        <pre style={{ fontFamily: "var(--mono)", fontSize: "12px", color: "var(--text2)", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                          {JSON.stringify(log.clinical_data, null, 2) || "No clinical data"}
                        </pre>
                      )}

                      {tab === "fhir" && (
                        <pre style={{ fontFamily: "var(--mono)", fontSize: "11px", color: "var(--text2)", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                          {JSON.stringify(log.fhir_bundle, null, 2) || "No FHIR bundle"}
                        </pre>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
