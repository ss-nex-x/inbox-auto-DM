"use client";
export const dynamic = "force-dynamic";

import { useState, useEffect } from "react";
import Sidebar from "@/components/Sidebar";
import { useAuth } from "@/components/AuthGuard";
import { getFirebase } from "@/lib/firebase";
import { 
  FiPlus, FiTrash2, FiSearch, FiSave, FiAlertCircle, 
  FiCheck, FiSettings, FiBookOpen, FiPlay, FiMessageSquare 
} from "react-icons/fi";

export default function KnowledgeBasePage() {
  const { user } = useAuth();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Form State
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [keywordsInput, setKeywordsInput] = useState("");
  const [saving, setSaving] = useState(false);

  // Settings State
  const [kbEnabled, setKbEnabled] = useState(false);
  const [businessName, setBusinessName] = useState("");
  
  // Test State
  const [testQuery, setTestQuery] = useState("");
  const [testReply, setTestReply] = useState(null);
  const [testMatches, setTestMatches] = useState([]);
  const [testing, setTesting] = useState(false);

  // Load KB settings and entries
  useEffect(() => {
    if (!user) return;
    loadKBData();
  }, [user]);

  const loadKBData = async () => {
    setLoading(true);
    try {
      const { db } = await getFirebase();
      const { collection, getDocs, doc, getDoc, query, where } = await import("firebase/firestore");
      
      // Load settings
      const settingsRef = doc(db, "settings", user.uid);
      const settingsSnap = await getDoc(settingsRef);
      if (settingsSnap.exists()) {
        const data = settingsSnap.data();
        setKbEnabled(data.kbEnabled || false);
        setBusinessName(data.businessName || "");
      }

      // Load QA entries
      const q = query(collection(db, "knowledge_base"), where("ownerId", "==", user.uid));
      const snap = await getDocs(q);
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setEntries(list);
    } catch (err) {
      console.error("Error loading knowledge base:", err);
    }
    setLoading(false);
  };

  const handleAddEntry = async (e) => {
    e.preventDefault();
    if (!question.trim() || !answer.trim()) return;
    setSaving(true);

    const keywords = keywordsInput
      .split(",")
      .map(k => k.trim().toLowerCase())
      .filter(k => k.length > 0);

    try {
      const { db } = await getFirebase();
      const { collection, addDoc } = await import("firebase/firestore");

      const newEntry = {
        ownerId: user.uid,
        question: question.trim(),
        answer: answer.trim(),
        keywords,
        active: true,
        createdAt: new Date().toISOString()
      };

      const docRef = await addDoc(collection(db, "knowledge_base"), newEntry);
      setEntries(prev => [{ id: docRef.id, ...newEntry }, ...prev]);
      
      // Reset inputs
      setQuestion("");
      setAnswer("");
      setKeywordsInput("");
    } catch (err) {
      alert("Error adding entry: " + err.message);
    }
    setSaving(false);
  };

  const handleDeleteEntry = async (id) => {
    if (!confirm("Are you sure you want to delete this entry?")) return;
    try {
      const { db } = await getFirebase();
      const { doc, deleteDoc } = await import("firebase/firestore");
      await deleteDoc(doc(db, "knowledge_base", id));
      setEntries(prev => prev.filter(e => e.id !== id));
    } catch (err) {
      alert("Error deleting entry: " + err.message);
    }
  };

  const handleSaveSettings = async () => {
    try {
      const { db } = await getFirebase();
      const { doc, setDoc } = await import("firebase/firestore");
      
      await setDoc(doc(db, "settings", user.uid), {
        kbEnabled,
        businessName: businessName.trim()
      }, { merge: true });

      alert("Settings saved successfully!");
    } catch (err) {
      alert("Error saving settings: " + err.message);
    }
  };

  const handleTestKB = async () => {
    if (!testQuery.trim()) return;
    setTesting(true);
    setTestReply(null);
    setTestMatches([]);

    try {
      const res = await fetch("/api/ai/kb-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: testQuery, userId: user.uid })
      });
      const data = await res.json();
      if (data.error) {
        setTestReply(`Error: ${data.error}`);
      } else {
        setTestReply(data.reply);
        setTestMatches(data.matches || []);
      }
    } catch (err) {
      setTestReply("Network error during test execution.");
    }
    setTesting(false);
  };

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="page-content">
        <div style={{ maxWidth: 1100, margin: "0 auto", padding: "10px 0 40px" }}>
          
          {/* Header */}
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 32,
            borderBottom: "3px solid #000",
            paddingBottom: 20
          }}>
            <div>
              <h1 style={{ fontWeight: 900, fontSize: 32, textTransform: "uppercase", letterSpacing: "-0.5px", display: "flex", alignItems: "center", gap: 12 }}>
                <FiBookOpen color="var(--accent)" /> Knowledge Base Agent
              </h1>
              <p style={{ color: "var(--text-muted)", fontSize: 14, marginTop: 4, fontWeight: 600 }}>
                Set up automated replies for questions about pricing, booking, product info, and hours.
              </p>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 360px", gap: 30 }}>
            
            {/* Left Column: Management & Entry list */}
            <div>
              
              {/* Add Entry Card */}
              <div style={{
                background: "var(--bg-surface)",
                border: "3px solid #000",
                borderRadius: 14,
                padding: 24,
                boxShadow: "6px 6px 0 #000",
                marginBottom: 30
              }}>
                <h3 style={{ fontWeight: 800, fontSize: 18, marginBottom: 16 }}>➕ Add Q&A Entry</h3>
                <form onSubmit={handleAddEntry} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                    <div>
                      <label style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", marginBottom: 6, display: "block" }}>
                        Question / Query
                      </label>
                      <input
                        className="form-input"
                        placeholder="e.g. What is the pricing?"
                        value={question}
                        onChange={e => setQuestion(e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", marginBottom: 6, display: "block" }}>
                        Keywords (Comma separated)
                      </label>
                      <input
                        className="form-input"
                        placeholder="e.g. price, cost, rate, money"
                        value={keywordsInput}
                        onChange={e => setKeywordsInput(e.target.value)}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", marginBottom: 6, display: "block" }}>
                      Answer (Ground truth)
                    </label>
                    <textarea
                      className="form-input"
                      rows={3}
                      placeholder="e.g. Our starter plan is ₹2999/month, and premium plan is ₹5999/month."
                      value={answer}
                      onChange={e => setAnswer(e.target.value)}
                      required
                      style={{ resize: "vertical" }}
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={saving}
                    style={{
                      border: "2px solid #000",
                      alignSelf: "flex-end",
                      boxShadow: "3px 3px 0 #000"
                    }}
                  >
                    {saving ? "Saving..." : "Add to Knowledge Base"}
                  </button>
                </form>
              </div>

              {/* QA Entries List */}
              <div>
                <h3 style={{ fontWeight: 800, fontSize: 18, marginBottom: 14 }}>
                  📚 Knowledge Base Entries ({entries.length})
                </h3>

                {loading ? (
                  <div style={{ textAlign: "center", padding: 40 }}><span className="spinner" /></div>
                ) : entries.length === 0 ? (
                  <div style={{
                    background: "var(--bg-surface)",
                    border: "2px dashed var(--border)",
                    borderRadius: 12,
                    padding: "40px 20px",
                    textAlign: "center",
                    color: "var(--text-muted)"
                  }}>
                    <FiAlertCircle size={32} style={{ marginBottom: 10 }} />
                    <p style={{ fontWeight: 600 }}>Your knowledge base is empty.</p>
                    <p style={{ fontSize: 12, marginTop: 4 }}>Add questions above to train your AI agent.</p>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    {entries.map(entry => (
                      <div key={entry.id} style={{
                        background: "var(--bg-surface)",
                        border: "3px solid #000",
                        borderRadius: 14,
                        padding: 18,
                        boxShadow: "4px 4px 0 #000",
                        position: "relative",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        gap: 16
                      }}>
                        <div style={{ flex: 1 }}>
                          <h4 style={{ fontWeight: 800, fontSize: 15, display: "flex", alignItems: "center", gap: 8 }}>
                            <span style={{ background: "var(--accent)", color: "#000", fontSize: 10, padding: "2px 6px", borderRadius: 4, textTransform: "uppercase" }}>Q</span>
                            {entry.question}
                          </h4>
                          <p style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 6, lineHeight: 1.5 }}>
                            {entry.answer}
                          </p>
                          {entry.keywords?.length > 0 && (
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
                              {entry.keywords.map((kw, i) => (
                                <span key={i} style={{ fontSize: 10, background: "rgba(255,255,255,0.06)", border: "1px solid var(--border)", padding: "2px 8px", borderRadius: 10 }}>
                                  #{kw}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                        <button
                          onClick={() => handleDeleteEntry(entry.id)}
                          style={{
                            background: "rgba(239, 68, 68, 0.1)",
                            border: "1.5px solid #ef4444",
                            borderRadius: 8,
                            padding: 8,
                            cursor: "pointer",
                            color: "#ef4444"
                          }}
                        >
                          <FiTrash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>

            {/* Right Column: Settings & Testing */}
            <div>
              
              {/* Agent Settings */}
              <div style={{
                background: "var(--bg-surface)",
                border: "3px solid #000",
                borderRadius: 14,
                padding: 20,
                boxShadow: "6px 6px 0 #000",
                marginBottom: 24
              }}>
                <h3 style={{ fontWeight: 800, fontSize: 17, marginBottom: 16, display: "flex", alignItems: "center", gap: 8 }}>
                  <FiSettings /> Agent Settings
                </h3>

                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  <div>
                    <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={kbEnabled}
                        onChange={e => setKbEnabled(e.target.checked)}
                        style={{ width: 18, height: 18, accentColor: "var(--accent)" }}
                      />
                      <span style={{ fontWeight: 700, fontSize: 13 }}>Enable AI Auto-Reply</span>
                    </label>
                    <p style={{ color: "var(--text-muted)", fontSize: 11, marginTop: 4, marginLeft: 28 }}>
                      If enabled, when no campaign keyword matches a DM, the agent will reply using the Knowledge Base.
                    </p>
                  </div>

                  <div>
                    <label style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", marginBottom: 4, display: "block" }}>
                      Business Name (For AI Context)
                    </label>
                    <input
                      className="form-input"
                      placeholder="e.g. Nex-X Automations"
                      value={businessName}
                      onChange={e => setBusinessName(e.target.value)}
                    />
                  </div>

                  <button
                    onClick={handleSaveSettings}
                    className="btn btn-primary"
                    style={{
                      border: "2px solid #000",
                      boxShadow: "3px 3px 0 #000",
                      width: "100%",
                      justifyContent: "center",
                      display: "flex",
                      alignItems: "center",
                      gap: 6
                    }}
                  >
                    <FiSave /> Save Settings
                  </button>
                </div>
              </div>

              {/* Agent Test playground */}
              <div style={{
                background: "var(--bg-surface)",
                border: "3px solid #000",
                borderRadius: 14,
                padding: 20,
                boxShadow: "6px 6px 0 #000"
              }}>
                <h3 style={{ fontWeight: 800, fontSize: 17, marginBottom: 14, display: "flex", alignItems: "center", gap: 8 }}>
                  <FiPlay /> Playground Test
                </h3>
                <p style={{ color: "var(--text-muted)", fontSize: 11, marginBottom: 14 }}>
                  Type a user message to test the matching search + AI response generation.
                </p>

                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <input
                    className="form-input"
                    placeholder="e.g. What is the pricing?"
                    value={testQuery}
                    onChange={e => setTestQuery(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && handleTestKB()}
                  />

                  <button
                    onClick={handleTestKB}
                    disabled={testing || !testQuery.trim()}
                    className="btn btn-ghost"
                    style={{
                      border: "2px solid var(--border)",
                      width: "100%",
                      justifyContent: "center",
                      display: "flex",
                      alignItems: "center",
                      gap: 6
                    }}
                  >
                    {testing ? "Testing..." : "Simulate DM Reply"}
                  </button>

                  {testReply && (
                    <div style={{ marginTop: 8 }}>
                      <label style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", color: "var(--accent)" }}>
                        AI Generated Reply:
                      </label>
                      <div style={{
                        background: "rgba(255,255,255,0.04)",
                        border: "2px solid #000",
                        borderRadius: 10,
                        padding: 12,
                        fontSize: 13,
                        lineHeight: 1.5,
                        boxShadow: "3px 3px 0 #000",
                        marginTop: 4
                      }}>
                        {testReply}
                      </div>

                      {/* Display Matches */}
                      {testMatches.length > 0 && (
                        <div style={{ marginTop: 12 }}>
                          <label style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", color: "var(--text-muted)" }}>
                            Matched KB Entries (Fuzzy Match):
                          </label>
                          <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 4 }}>
                            {testMatches.map((m, i) => (
                              <div key={i} style={{ fontSize: 11, background: "rgba(255,255,255,0.02)", padding: 6, borderRadius: 6, border: "1px solid var(--border)" }}>
                                <strong>Q:</strong> {m.question} <br/>
                                <span style={{ color: "var(--text-muted)" }}>Score: {m.score.toFixed(2)}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

            </div>

          </div>

        </div>
      </main>
    </div>
  );
}
