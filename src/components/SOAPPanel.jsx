import { useState } from "react";
import { supabase } from "../services/supabase";

export default function SOAPPanel({ data, patientInfo, sessionId, userEmail }) {
  const [editMode, setEditMode]     = useState(false);
  const [saving, setSaving]         = useState(false);
  const [verified, setVerified]     = useState(false);
  const [verifiedAt, setVerifiedAt] = useState(null);
  const [copied, setCopied]         = useState(false);

  // ── Editable SOAP state — separate fields to prevent focus loss on re-render
  const [soapS, setSoapS] = useState(data?.soap?.subjective  || "");
  const [soapO, setSoapO] = useState(data?.soap?.objective   || "");
  const [soapA, setSoapA] = useState(data?.soap?.assessment  || "");
  const [soapP, setSoapP] = useState(data?.soap?.plan        || "");
  const soap = { subjective: soapS, objective: soapO, assessment: soapA, plan: soapP };

  // ── Editable clinical fields ──────────────────────────────────────────────
  const [diagnosis,    setDiagnosis]    = useState((data?.diagnosis    || []).join("\n"));
  const [medications,  setMedications]  = useState((data?.medications  || []).join("\n"));
  const [labOrders,    setLabOrders]    = useState((data?.lab_orders   || []).join("\n"));
  const [icd10,        setIcd10]        = useState((data?.icd10_suggestions || []).join("\n"));
  const [followUp,     setFollowUp]     = useState(data?.follow_up     || "");
  const [verifyNote,   setVerifyNote]   = useState("");

  if (!data) return null;

  const hasSOAP = soap.subjective || soap.objective || soap.assessment || soap.plan;



  // ── Save edits to Supabase ─────────────────────────────────────────────────
  const handleSave = async (andVerify = false) => {
    if (!sessionId) {
      alert("Session ID not found — cannot save edits.");
      return;
    }
    setSaving(true);

    const editedSoap = { ...soap };
    const editedClinical = {
      ...data,
      diagnosis:           diagnosis.split("\n").map(s => s.trim()).filter(Boolean),
      medications:         medications.split("\n").map(s => s.trim()).filter(Boolean),
      lab_orders:          labOrders.split("\n").map(s => s.trim()).filter(Boolean),
      icd10_suggestions:   icd10.split("\n").map(s => s.trim()).filter(Boolean),
      follow_up:           followUp,
      soap:                editedSoap,
    };

    const payload = {
      edited_soap:     editedSoap,
      edited_clinical: editedClinical,
    };

    if (andVerify) {
      payload.verified_at       = new Date().toISOString();
      payload.verified_by       = userEmail || "doctor";
      payload.verification_note = verifyNote;
    }

    const { error } = await supabase
      .from("session_logs")
      .update(payload)
      .eq("id", sessionId);

    setSaving(false);

    if (error) {
      alert("Save failed: " + error.message);
      return;
    }

    if (andVerify) {
      setVerified(true);
      setVerifiedAt(new Date());
    }
    setEditMode(false);
  };

  // ── Print / copy helpers ───────────────────────────────────────────────────
  const buildPrintText = () => {
    const lines = [];
    const now = new Date().toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
    lines.push("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    lines.push("          VaidyaScribe — SOAP Clinical Note");
    if (verified) lines.push("          ✓ VERIFIED BY PHYSICIAN");
    lines.push("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    lines.push(`Date       : ${now}`);
    if (patientInfo?.patientName) lines.push(`Patient    : ${patientInfo.patientName}`);
    if (patientInfo?.patientId)   lines.push(`Patient ID : ${patientInfo.patientId}`);
    if (data.patient_age)         lines.push(`Age        : ${data.patient_age}`);
    if (data.patient_gender)      lines.push(`Gender     : ${data.patient_gender}`);
    if (verified)                 lines.push(`Verified   : ${verifiedAt?.toLocaleString("en-IN")} by ${userEmail || "doctor"}`);
    lines.push("");
    [["subjective","S — Subjective"],["objective","O — Objective"],["assessment","A — Assessment"],["plan","P — Plan"]].forEach(([key, label]) => {
      if (soap[key]) { lines.push(`[${label}]`); lines.push(soap[key]); lines.push(""); }
    });
    const dx = diagnosis.split("\n").filter(Boolean);
    if (dx.length) { lines.push("[Diagnosis]"); dx.forEach(d => lines.push(`  • ${d}`)); lines.push(""); }
    const meds = medications.split("\n").filter(Boolean);
    if (meds.length) { lines.push("[Medications]"); meds.forEach(m => lines.push(`  • ${m}`)); lines.push(""); }
    const labs = labOrders.split("\n").filter(Boolean);
    if (labs.length) { lines.push("[Lab Orders]"); labs.forEach(l => lines.push(`  • ${l}`)); lines.push(""); }
    const codes = icd10.split("\n").filter(Boolean);
    if (codes.length) { lines.push("[ICD-10 Codes]"); codes.forEach(c => lines.push(`  • ${c}`)); lines.push(""); }
    if (followUp)    { lines.push("[Follow Up]"); lines.push(followUp); lines.push(""); }
    if (data.red_flags?.length) { lines.push("[⚠ Red Flags]"); data.red_flags.forEach(f => lines.push(`  ! ${f}`)); lines.push(""); }
    if (data.drug_interactions?.length) { lines.push("[Drug Interactions]"); data.drug_interactions.forEach(d => lines.push(`  ⚡ ${d}`)); lines.push(""); }
    lines.push("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    lines.push("Generated by VaidyaScribe · AI-assisted, physician-verified");
    return lines.join("\n");
  };

  const handleCopy = async () => {
    try { await navigator.clipboard.writeText(buildPrintText()); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {}
  };

  const handlePrint = () => {
    const text = buildPrintText();
    const win = window.open("", "_blank");
    win.document.write(`<html><head><title>SOAP Note — VaidyaScribe</title>
      <style>body{font-family:'Courier New',monospace;font-size:13px;line-height:1.7;padding:40px;max-width:720px;margin:0 auto;}pre{white-space:pre-wrap;word-break:break-word;}</style>
      </head><body><pre>${text.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}</pre></body></html>`);
    win.document.close();
    win.print();
  };

  // ── Textarea helper ────────────────────────────────────────────────────────
  const EditableField = ({ label, value, onChange, rows = 3 }) => (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 11, color: "var(--text3)", marginBottom: 4, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>{label}</div>
      <textarea
        value={value}
        onChange={e => onChange(e.target.value)}
        rows={rows}
        style={{
          width: "100%", boxSizing: "border-box", resize: "vertical",
          padding: "8px 10px", borderRadius: 6, border: "1px solid var(--border)",
          background: "var(--bg2)", color: "var(--text)", fontFamily: "var(--font)",
          fontSize: 13, lineHeight: 1.6,
        }}
      />
    </div>
  );

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="soap-panel">

      {/* ── Header ── */}
      <div className="soap-header">
        <div>
          <div className="soap-title">
            SOAP Clinical Note
            {verified && (
              <span style={{ marginLeft: 8, fontSize: 11, background: "#dcfce7", color: "#166534", padding: "2px 8px", borderRadius: 20, fontWeight: 600 }}>
                ✓ Verified
              </span>
            )}
          </div>
          <div style={{ fontSize: 11, color: "var(--text3)", marginTop: 2 }}>
            {verified
              ? `Physician-verified · ${verifiedAt?.toLocaleString("en-IN")} · ${userEmail || "doctor"}`
              : "AI-generated · physician review recommended"}
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
          {!verified && (
            <button
              className="soap-action-btn"
              onClick={() => setEditMode(m => !m)}
              style={editMode ? { background: "var(--blue)", color: "#fff" } : {}}
            >
              {editMode ? "👁 View mode" : "✏️ Edit"}
            </button>
          )}
          <button className="soap-action-btn" onClick={handleCopy}>{copied ? "✓ Copied!" : "📋 Copy"}</button>
          <button className="soap-action-btn soap-action-btn-print" onClick={handlePrint}>🖨 Print</button>
        </div>
      </div>

      {/* ── Patient bar ── */}
      {(patientInfo?.patientName || data.patient_age || data.patient_gender) && (
        <div className="soap-patient-bar">
          <span className="soap-patient-avatar">{patientInfo?.patientName?.[0]?.toUpperCase() || "P"}</span>
          <div>
            <div style={{ fontWeight: 600, fontSize: 13, color: "var(--text)" }}>
              {patientInfo?.patientName || "Patient"}
              {patientInfo?.patientId && (
                <span style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--text3)", marginLeft: 8 }}>#{patientInfo.patientId}</span>
              )}
            </div>
            <div style={{ fontSize: 11, color: "var(--text3)" }}>
              {[data.patient_age && `Age: ${data.patient_age}`, data.patient_gender].filter(Boolean).join(" · ")}
            </div>
          </div>
        </div>
      )}

      {/* ── SOAP sections ── */}
      {hasSOAP && (
        <div className="soap-sections">
          {[
            { label: "S — Subjective", icon: "🗣️", color: "#2563eb", bg: "#eff6ff", border: "#bfdbfe", desc: "Patient's own account",      val: soapS, set: setSoapS },
            { label: "O — Objective",  icon: "📋", color: "#059669", bg: "#f0fdf4", border: "#bbf7d0", desc: "Clinical findings & vitals", val: soapO, set: setSoapO },
            { label: "A — Assessment", icon: "🔬", color: "#d97706", bg: "#fffbeb", border: "#fde68a", desc: "Diagnoses & impressions",    val: soapA, set: setSoapA },
            { label: "P — Plan",       icon: "💊", color: "#7c3aed", bg: "#f5f3ff", border: "#ddd6fe", desc: "Treatment & follow-up",      val: soapP, set: setSoapP },
          ].map(({ label, icon, color, bg, border, desc, val, set }) => {
            if (!val && !editMode) return null;
            return (
              <div key={label} className="soap-section" style={{ borderLeft: `3px solid ${color}`, background: editMode ? "#fff" : bg, borderTopColor: border, borderRightColor: border, borderBottomColor: border }}>
                <div className="soap-section-header">
                  <span style={{ fontSize: 15 }}>{icon}</span>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13, color }}>{label}</div>
                    <div style={{ fontSize: 11, color: "var(--text3)" }}>{desc}</div>
                  </div>
                </div>
                {editMode ? (
                  <textarea
                    value={val}
                    onChange={e => set(e.target.value)}
                    rows={4}
                    style={{
                      width: "100%", boxSizing: "border-box", resize: "vertical",
                      padding: "8px 10px", borderRadius: 6, border: `1px solid ${color}40`,
                      background: bg, color: "#111827", fontFamily: "inherit",
                      fontSize: 13, lineHeight: 1.6, marginTop: 6,
                      caretColor: "#111827",
                    }}
                  />
                ) : (
                  <p className="soap-section-text">{val}</p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ── Clinical fields (edit mode) ── */}
      {editMode && (
        <div style={{ marginTop: 16, padding: "16px", background: "var(--bg2)", borderRadius: 10, border: "1px solid var(--border)" }}>
          <div style={{ fontWeight: 600, fontSize: 13, color: "var(--text)", marginBottom: 12 }}>📋 Clinical fields — one item per line</div>
          <EditableField label="Diagnosis"    value={diagnosis}   onChange={setDiagnosis}   rows={3} />
          <EditableField label="Medications"  value={medications} onChange={setMedications} rows={4} />
          <EditableField label="Lab Orders"   value={labOrders}   onChange={setLabOrders}   rows={2} />
          <EditableField label="ICD-10 Codes" value={icd10}       onChange={setIcd10}       rows={3} />
          <EditableField label="Follow Up"    value={followUp}    onChange={setFollowUp}    rows={2} />
        </div>
      )}

      {/* ── ICD-10 (view mode) ── */}
      {!editMode && icd10.split("\n").filter(Boolean).length > 0 && (
        <div className="soap-card-section">
          <div className="soap-card-title">🏷️ ICD-10 Suggestions</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {icd10.split("\n").filter(Boolean).map((code, i) => (
              <div key={i} className="icd-badge">{code}</div>
            ))}
          </div>
        </div>
      )}

      {/* ── Red flags (always view-only) ── */}
      {data.red_flags?.length > 0 && (
        <div className="soap-card-section soap-card-danger">
          <div className="soap-card-title" style={{ color: "var(--red)" }}>⚠️ Red Flags</div>
          <ul className="soap-list soap-list-danger">
            {data.red_flags.map((f, i) => <li key={i}>{f}</li>)}
          </ul>
        </div>
      )}

      {/* ── Drug interactions (always view-only) ── */}
      {data.drug_interactions?.length > 0 && (
        <div className="soap-card-section soap-card-warn">
          <div className="soap-card-title" style={{ color: "var(--amber)" }}>⚡ Drug Interaction Alerts</div>
          <ul className="soap-list soap-list-warn">
            {data.drug_interactions.map((d, i) => <li key={i}>{d}</li>)}
          </ul>
        </div>
      )}

      {/* ── Comorbidities / allergies (view mode) ── */}
      {!editMode && (data.comorbidities?.length > 0 || data.allergies?.length > 0) && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          {data.comorbidities?.length > 0 && (
            <div className="soap-card-section">
              <div className="soap-card-title">🩺 Comorbidities</div>
              <ul className="soap-list">{data.comorbidities.map((c, i) => <li key={i}>{c}</li>)}</ul>
            </div>
          )}
          {data.allergies?.length > 0 && (
            <div className="soap-card-section soap-card-danger">
              <div className="soap-card-title" style={{ color: "var(--red)" }}>🚫 Allergies</div>
              <ul className="soap-list soap-list-danger">{data.allergies.map((a, i) => <li key={i}>{a}</li>)}</ul>
            </div>
          )}
        </div>
      )}

      {/* ── Sign-off panel ── */}
      {editMode && !verified && (
        <div style={{ marginTop: 16, padding: 16, borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg)" }}>
          <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 10, color: "var(--text)" }}>🖊 Physician sign-off</div>
          <textarea
            placeholder="Optional note (e.g. 'Reviewed and confirmed. Added allergy note.')"
            value={verifyNote}
            onChange={e => setVerifyNote(e.target.value)}
            rows={2}
            style={{
              width: "100%", boxSizing: "border-box", resize: "vertical",
              padding: "8px 10px", borderRadius: 6, border: "1px solid var(--border)",
              background: "var(--bg2)", color: "var(--text)", fontFamily: "var(--font)",
              fontSize: 13, lineHeight: 1.6, marginBottom: 12,
            }}
          />
          <div style={{ display: "flex", gap: 8 }}>
            <button
              className="soap-action-btn"
              onClick={() => handleSave(false)}
              disabled={saving}
              style={{ flex: 1 }}
            >
              {saving ? "Saving..." : "💾 Save edits"}
            </button>
            <button
              onClick={() => handleSave(true)}
              disabled={saving}
              style={{
                flex: 2, padding: "9px 16px", borderRadius: 8, border: "none",
                background: saving ? "#aaa" : "var(--teal)", color: "#fff",
                fontFamily: "var(--font)", fontSize: 13, fontWeight: 600, cursor: saving ? "not-allowed" : "pointer",
              }}
            >
              {saving ? "Saving..." : "✅ Verify & Sign Off"}
            </button>
          </div>
          <p style={{ fontSize: 11, color: "var(--text3)", marginTop: 8, marginBottom: 0 }}>
            Sign-off stamps your name ({userEmail || "doctor"}) and timestamp. This cannot be undone.
          </p>
        </div>
      )}

      {/* ── Verified banner ── */}
      {verified && (
        <div style={{ marginTop: 16, padding: "12px 16px", borderRadius: 10, background: "#f0fdf4", border: "1px solid #bbf7d0", display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 20 }}>✅</span>
          <div>
            <div style={{ fontWeight: 600, fontSize: 13, color: "#166534" }}>Note verified and signed off</div>
            <div style={{ fontSize: 11, color: "#4ade80" }}>{verifiedAt?.toLocaleString("en-IN")} · {userEmail || "doctor"}</div>
            {verifyNote && <div style={{ fontSize: 12, color: "#166534", marginTop: 4 }}>Note: {verifyNote}</div>}
          </div>
        </div>
      )}

    </div>
  );
}