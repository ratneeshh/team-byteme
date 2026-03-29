import { useState, useEffect } from "react";
import { supabase } from "../services/supabase";

export default function AdminDashboard({ user }) {
  const [activeTab, setActiveTab] = useState("hospital");

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-sidebar-logo">
          <div className="logo-mark">🩺</div>
          <div>
            <div className="logo-text">VaidyaScribe</div>
            <div className="logo-sub">Admin Portal</div>
          </div>
        </div>

        <nav className="admin-nav">
          {[
            { id: "hospital", icon: "🏥", label: "Hospital Details" },
            { id: "doctors",  icon: "👨‍⚕️", label: "Doctors" },
            { id: "analytics",icon: "📊", label: "Analytics" },
          ].map(({ id, icon, label }) => (
            <button
              key={id}
              className={`admin-nav-item ${activeTab === id ? "active" : ""}`}
              onClick={() => setActiveTab(id)}
            >
              {icon} {label}
            </button>
          ))}
        </nav>

        <div className="admin-sidebar-footer">
          <p style={{ fontSize: "11px", color: "var(--text3)", marginBottom: "6px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {user.email}
          </p>
          <button
            onClick={() => supabase.auth.signOut()}
            style={{ fontSize: "12px", color: "var(--text3)", background: "transparent", border: "1px solid var(--border)", borderRadius: "6px", padding: "5px 10px", cursor: "pointer", fontFamily: "var(--font)", width: "100%" }}
          >
            Sign Out
          </button>
        </div>
      </aside>

      <main className="admin-main">
        {activeTab === "hospital"  && <HospitalTab  adminId={user.id} />}
        {activeTab === "doctors"   && <DoctorsTab   adminId={user.id} />}
        {activeTab === "analytics" && <AnalyticsTab adminId={user.id} />}
      </main>
    </div>
  );
}

// ── Hospital Details Tab ──────────────────────────────────────────────────────
function HospitalTab({ adminId }) {
  const [hospital, setHospital] = useState(null);
  const [loading, setLoading]   = useState(true);
  const [saving, setSaving]     = useState(false);
  const [name, setName]         = useState("");
  const [code, setCode]         = useState("");
  const [pass, setPass]         = useState("");
  const [msg, setMsg]           = useState(null);
  const [error, setError]       = useState(null);
  const [showPass, setShowPass] = useState(false);

  useEffect(() => { fetchHospital(); }, []);

  const fetchHospital = async () => {
    setLoading(true);
    const { data } = await supabase.from("hospitals").select("*").eq("admin_id", adminId).single();
    if (data) { setHospital(data); setName(data.hospital_name); setCode(data.hospital_code); setPass(data.hospital_pass); }
    setLoading(false);
  };

  const save = async () => {
    setSaving(true); setMsg(null); setError(null);
    if (!name || !code || !pass) { setError("All fields are required"); setSaving(false); return; }
    const payload = { hospital_name: name, hospital_code: code, hospital_pass: pass };
    const op = hospital
      ? supabase.from("hospitals").update(payload).eq("id", hospital.id)
      : supabase.from("hospitals").insert({ admin_id: adminId, ...payload });
    const { error } = await op;
    if (error) setError(error.message);
    else { setMsg(hospital ? "Hospital details updated!" : "Hospital registered successfully!"); fetchHospital(); }
    setSaving(false);
  };

  if (loading) return <AdminLoading />;

  return (
    <div className="admin-content">
      <h2 className="admin-page-title">🏥 Hospital Details</h2>
      <p className="admin-page-sub">
        Set your hospital information. Doctors will use the <strong>Hospital Code</strong> and <strong>Hospital Password</strong> to link their account.
      </p>

      <div className="admin-form-card">
        {hospital && (
          <div className="admin-info-row">
            <span className="admin-info-label">Hospital ID</span>
            <span className="admin-info-val mono">{hospital.id}</span>
          </div>
        )}
        <div className="admin-field">
          <label className="admin-label">Hospital Name</label>
          <input className="key-input" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. AIIMS Patna" />
        </div>
        <div className="admin-field">
          <label className="admin-label">Hospital Code <span style={{ color: "var(--text3)", fontWeight: 400 }}>(doctors type this)</span></label>
          <input className="key-input" value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="e.g. AIIMS01" />
        </div>
        <div className="admin-field">
          <label className="admin-label">Hospital Password <span style={{ color: "var(--text3)", fontWeight: 400 }}>(shared with doctors)</span></label>
          <div style={{ position: "relative" }}>
            <input className="key-input" type={showPass ? "text" : "password"} value={pass} onChange={e => setPass(e.target.value)} placeholder="Set a secure password" style={{ paddingRight: 48 }} />
            <button onClick={() => setShowPass(s => !s)} style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", fontSize: 14 }}>
              {showPass ? "🙈" : "👁"}
            </button>
          </div>
        </div>
        {error && <p style={{ color: "var(--red)", fontSize: "13px" }}>{error}</p>}
        {msg   && <p style={{ color: "var(--green)", fontSize: "13px" }}>{msg}</p>}
        <button className="key-btn" onClick={save} disabled={saving} style={{ marginTop: "6px" }}>
          {saving ? "Saving..." : hospital ? "Update Details" : "Register Hospital"}
        </button>
      </div>

      {hospital && (
        <div className="admin-creds-card">
          <p className="admin-creds-title">📋 Share with your doctors</p>
          <div className="admin-creds-row"><span>Hospital Code</span><span className="mono">{hospital.hospital_code}</span></div>
          <div className="admin-creds-row"><span>Hospital Password</span><span className="mono">{"•".repeat(Math.min(hospital.hospital_pass.length, 12))}</span></div>
        </div>
      )}
    </div>
  );
}

// ── Doctors Tab ───────────────────────────────────────────────────────────────
function DoctorsTab({ adminId }) {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchDoctors(); }, []);

  const fetchDoctors = async () => {
    setLoading(true);
    const { data: hospital } = await supabase.from("hospitals").select("id").eq("admin_id", adminId).single();
    if (!hospital) { setLoading(false); return; }
    const { data: links } = await supabase.from("doctor_hospital_links").select("*").eq("hospital_id", hospital.id).order("linked_at", { ascending: false });
    if (!links) { setLoading(false); return; }
    const enriched = await Promise.all(
      links.map(async (link) => {
        const { data: sessions } = await supabase.from("session_logs").select("id, patient_id, created_at").eq("user_id", link.doctor_id);
        const uniquePatients = new Set((sessions || []).map(s => s.patient_id)).size;
        const totalSessions  = (sessions || []).length;
        const lastActive     = sessions?.length
          ? new Date(Math.max(...sessions.map(s => new Date(s.created_at)))).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
          : "Never";
        return { ...link, totalSessions, uniquePatients, lastActive };
      })
    );
    setDoctors(enriched);
    setLoading(false);
  };

  if (loading) return <AdminLoading label="Loading doctors..." />;

  return (
    <div className="admin-content">
      <h2 className="admin-page-title">👨‍⚕️ Linked Doctors</h2>
      <p className="admin-page-sub">{doctors.length} doctor{doctors.length !== 1 ? "s" : ""} linked to your hospital</p>

      {doctors.length === 0 && (
        <div className="admin-empty">
          <p style={{ fontSize: "32px" }}>👨‍⚕️</p>
          <p>No doctors linked yet. Share your Hospital Code & Password with doctors.</p>
        </div>
      )}

      <div className="doctor-cards-grid">
        {doctors.map((doc) => (
          <div key={doc.id} className="doctor-card">
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div className="doctor-card-avatar">{doc.doctor_email?.[0]?.toUpperCase() || "D"}</div>
              <div className="doctor-card-info">
                <p className="doctor-card-email">{doc.doctor_email}</p>
                <p className="doctor-card-linked">Linked {new Date(doc.linked_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</p>
              </div>
            </div>
            <div className="doctor-card-stats">
              {[
                { val: doc.totalSessions, label: "Sessions" },
                { val: doc.uniquePatients, label: "Patients" },
                { val: doc.lastActive, label: "Last Active", small: true },
              ].map(({ val, label, small }) => (
                <div key={label} className="doctor-stat">
                  <span className="doctor-stat-val" style={small ? { fontSize: "11px" } : {}}>{val}</span>
                  <span className="doctor-stat-label">{label}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Analytics Tab ─────────────────────────────────────────────────────────────
function AnalyticsTab({ adminId }) {
  const [stats, setStats]   = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchAnalytics(); }, []);

  const fetchAnalytics = async () => {
    setLoading(true);
    const { data: hospital } = await supabase.from("hospitals").select("id, hospital_name").eq("admin_id", adminId).single();
    if (!hospital) { setLoading(false); return; }

    const { data: links } = await supabase.from("doctor_hospital_links").select("doctor_id").eq("hospital_id", hospital.id);
    const doctorIds = (links || []).map(l => l.doctor_id);

    if (!doctorIds.length) { setStats({ hospital, doctors: 0, sessions: 0, patients: 0, sessionsPerDay: [], topDiagnoses: [] }); setLoading(false); return; }

    const { data: sessions } = await supabase.from("session_logs").select("id, patient_id, created_at, clinical_data").in("user_id", doctorIds).order("created_at", { ascending: false });

    const allSessions  = sessions || [];
    const uniquePats   = new Set(allSessions.map(s => s.patient_id)).size;

    // Sessions per day (last 14 days)
    const dayMap = {};
    const today = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const key = d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
      dayMap[key] = 0;
    }
    allSessions.forEach(s => {
      const key = new Date(s.created_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
      if (key in dayMap) dayMap[key]++;
    });

    // Top diagnoses
    const diagCount = {};
    allSessions.forEach(s => {
      (s.clinical_data?.diagnosis || []).forEach(d => {
        diagCount[d] = (diagCount[d] || 0) + 1;
      });
    });
    const topDiagnoses = Object.entries(diagCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, count]) => ({ name, count }));

    const maxDiag = topDiagnoses[0]?.count || 1;

    setStats({
      hospital,
      doctors: doctorIds.length,
      sessions: allSessions.length,
      patients: uniquePats,
      sessionsPerDay: Object.entries(dayMap),
      topDiagnoses,
      maxDiag,
      recent: allSessions.slice(0, 5),
    });
    setLoading(false);
  };

  if (loading) return <AdminLoading label="Crunching analytics..." />;
  if (!stats)  return (
    <div className="admin-content">
      <h2 className="admin-page-title">📊 Analytics</h2>
      <div className="admin-empty"><p>Register your hospital first to see analytics.</p></div>
    </div>
  );

  const maxDay = Math.max(...stats.sessionsPerDay.map(([, v]) => v), 1);

  return (
    <div className="admin-content">
      <h2 className="admin-page-title">📊 Analytics</h2>
      <p className="admin-page-sub">{stats.hospital.hospital_name} — Insights & Usage</p>

      {/* KPI cards */}
      <div className="analytics-kpi-grid">
        {[
          { label: "Total Sessions", value: stats.sessions, icon: "📝", color: "var(--blue)" },
          { label: "Unique Patients", value: stats.patients, icon: "👤", color: "var(--green)" },
          { label: "Linked Doctors", value: stats.doctors, icon: "👨‍⚕️", color: "var(--amber)" },
          { label: "Avg / Doctor", value: stats.doctors ? Math.round(stats.sessions / stats.doctors) : 0, icon: "📈", color: "#7c3aed" },
        ].map(({ label, value, icon, color }) => (
          <div key={label} className="analytics-kpi">
            <div className="analytics-kpi-icon" style={{ background: color + "18", color }}>{icon}</div>
            <div className="analytics-kpi-val" style={{ color }}>{value}</div>
            <div className="analytics-kpi-label">{label}</div>
          </div>
        ))}
      </div>

      {/* Sessions per day chart */}
      <div className="analytics-card">
        <div className="analytics-card-title">📅 Sessions — Last 14 Days</div>
        {stats.sessions === 0 ? (
          <p style={{ color: "var(--text3)", fontSize: 13 }}>No sessions recorded yet.</p>
        ) : (
          <div className="bar-chart">
            {stats.sessionsPerDay.map(([day, count]) => (
              <div key={day} className="bar-col">
                <div className="bar-wrap">
                  <div
                    className="bar-fill"
                    style={{ height: `${Math.round((count / maxDay) * 100)}%`, background: count > 0 ? "var(--blue)" : "var(--border)" }}
                    title={`${count} session${count !== 1 ? "s" : ""}`}
                  />
                </div>
                <span className="bar-label">{day.split(" ")[0]}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Top diagnoses */}
      {stats.topDiagnoses.length > 0 && (
        <div className="analytics-card">
          <div className="analytics-card-title">🔬 Most Common Diagnoses</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {stats.topDiagnoses.map(({ name, count }) => (
              <div key={name} className="diag-row">
                <span className="diag-name">{name}</span>
                <div className="diag-bar-wrap">
                  <div className="diag-bar-fill" style={{ width: `${Math.round((count / stats.maxDiag) * 100)}%` }} />
                </div>
                <span className="diag-count">{count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent sessions */}
      {stats.recent?.length > 0 && (
        <div className="analytics-card">
          <div className="analytics-card-title">🕒 Recent Sessions</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
            {stats.recent.map((s, i) => (
              <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderBottom: i < stats.recent.length - 1 ? "1px solid var(--border)" : "none" }}>
                <span style={{ fontSize: 20 }}>📋</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text)" }}>
                    Patient: <span style={{ fontFamily: "var(--mono)" }}>{s.patient_id || "—"}</span>
                  </div>
                  <div style={{ fontSize: 11, color: "var(--text3)" }}>
                    {new Date(s.created_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                  </div>
                </div>
                {s.clinical_data?.chief_complaint && (
                  <span style={{ fontSize: 11, color: "var(--text2)", maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {s.clinical_data.chief_complaint}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function AdminLoading({ label = "Loading..." }) {
  return (
    <div className="admin-loading">
      <div className="pulse-ring" />
      <p>{label}</p>
    </div>
  );
}
