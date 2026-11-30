"use client";
export const dynamic = "force-dynamic";

import { useState, useRef, useEffect } from "react";
import Sidebar from "@/components/Sidebar";
import { useAuth } from "@/components/AuthGuard";
import { getFirebase } from "@/lib/firebase";
import {
  FiSend, FiZap, FiCopy, FiCheck, FiRefreshCw,
  FiMessageCircle, FiTarget, FiHash, FiFilm, FiUser
} from "react-icons/fi";

const STARTER_SUGGESTIONS = [
  "I sell Digital Marketing courses for ₹5000",
  "நான் clothing business நடத்துகிறேன்",
  "मैं fitness coaching देता हूं ₹3000/month",
  "I run a food delivery business",
  "நான் students-க்கு English speaking class கொடுக்கிறேன்",
];

const INITIAL_MESSAGE = {
  role: "assistant",
  content: `👋 **Welcome to Inbox Automation DM � AI Business Setup Agent!**

I'll help you set up your Instagram automation in minutes. Just tell me about your business in **any language** — English, Tamil, Hindi, Telugu, or whatever you're comfortable with!

For example:
- *"I sell online courses for ₹5000"*
- *"நான் clothing business நடத்துகிறேன்"*
- *"मैं एक fitness coach हूं"*

**What's your business about?** 🚀`,
};

function TypingDots() {
  return (
    <div style={{ display: "flex", gap: 5, alignItems: "center", padding: "12px 16px" }}>
      {[0, 1, 2].map(i => (
        <div key={i} style={{
          width: 8, height: 8, borderRadius: "50%", background: "var(--accent)",
          animation: `typingBounce 1.2s ease-in-out ${i * 0.2}s infinite`
        }} />
      ))}
    </div>
  );
}

function MessageBubble({ msg }) {
  const isUser = msg.role === "user";
  const [copied, setCopied] = useState(false);

  const copyText = () => {
    navigator.clipboard.writeText(msg.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Render markdown-ish bold
  const renderText = (text) => {
    const parts = text.split(/(\*\*.*?\*\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return <strong key={i}>{part.slice(2, -2)}</strong>;
      }
      return <span key={i}>{part}</span>;
    });
  };

  return (
    <div style={{
      display: "flex",
      flexDirection: isUser ? "row-reverse" : "row",
      gap: 10,
      alignItems: "flex-end",
      marginBottom: 16,
    }}>
      {/* Avatar */}
      <div style={{
        width: 34, height: 34, borderRadius: "50%", flexShrink: 0,
        background: isUser ? "var(--accent)" : "linear-gradient(135deg,#7c3aed,#db2777)",
        border: "2px solid #000",
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: 16, fontWeight: 800, color: "#000"
      }}>
        {isUser ? <FiUser size={16} /> : "🤖"}
      </div>

      {/* Bubble */}
      <div style={{
        maxWidth: "72%",
        background: isUser
          ? "var(--accent)"
          : "var(--bg-surface)",
        color: isUser ? "#000" : "var(--text-primary)",
        border: "2px solid #000",
        borderRadius: isUser ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
        padding: "12px 16px",
        boxShadow: "3px 3px 0 #000",
        fontSize: 14,
        lineHeight: 1.6,
        position: "relative",
      }}>
        <div style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
          {renderText(msg.content)}
        </div>
        {!isUser && (
          <button onClick={copyText} style={{
            position: "absolute", top: 8, right: 8,
            background: "none", border: "none", cursor: "pointer",
            color: "var(--text-muted)", opacity: 0.6,
            padding: 2,
          }}>
            {copied ? <FiCheck size={12} color="#059669" /> : <FiCopy size={12} />}
          </button>
        )}
      </div>
    </div>
  );
}

function GeneratedSetupCard({ setup, onSaveFlow }) {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState(null);

  const copyCaption = (text, idx) => {
    navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 2000);
  };

  return (
    <div style={{
      margin: "16px 0",
      border: "3px solid #000",
      borderRadius: 14,
      overflow: "hidden",
      boxShadow: "6px 6px 0 #000",
    }}>
      {/* Header */}
      <div style={{
        background: "linear-gradient(135deg,#7c3aed 0%,#db2777 100%)",
        padding: "16px 20px",
        color: "#fff",
      }}>
        <div style={{ fontWeight: 800, fontSize: 16, display: "flex", alignItems: "center", gap: 8 }}>
          <FiZap /> 🎉 AI Setup Generated!
        </div>
        <div style={{ fontSize: 12, opacity: 0.85, marginTop: 4 }}>
          {setup.businessProfile?.name} · {setup.businessProfile?.product}
        </div>
      </div>

      <div style={{ background: "var(--bg-surface)", padding: 20, display: "flex", flexDirection: "column", gap: 16 }}>

        {/* DM Flow */}
        {setup.dmFlow && (
          <div style={{ border: "2px solid var(--border)", borderRadius: 10, overflow: "hidden" }}>
            <div style={{ background: "rgba(124,58,237,0.1)", padding: "10px 14px", fontWeight: 700, fontSize: 13, display: "flex", alignItems: "center", gap: 8, borderBottom: "2px solid var(--border)" }}>
              <FiMessageCircle size={14} color="#7c3aed" /> DM Automation Flow
              <span style={{ marginLeft: "auto", background: "#7c3aed", color: "#fff", borderRadius: 6, padding: "2px 8px", fontSize: 11 }}>
                Trigger: "{setup.dmFlow.triggerKeyword}"
              </span>
            </div>
            <div style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
              {[
                { label: "👋 Welcome", text: setup.dmFlow.welcomeMessage },
                { label: "❓ Question 1", text: setup.dmFlow.question1 },
                { label: "❓ Question 2", text: setup.dmFlow.question2 },
                { label: "❓ Question 3", text: setup.dmFlow.question3 },
                { label: "🎯 CTA", text: setup.dmFlow.ctaMessage },
                { label: "✅ Closing", text: setup.dmFlow.closingMessage },
              ].filter(item => item.text).map((item, i) => (
                <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", minWidth: 80, paddingTop: 2 }}>{item.label}</span>
                  <div style={{ flex: 1, background: "rgba(255,255,255,0.05)", border: "1.5px solid var(--border)", borderRadius: 8, padding: "8px 12px", fontSize: 13, lineHeight: 1.5 }}>
                    {item.text}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Captions */}
        {setup.captions?.length > 0 && (
          <div style={{ border: "2px solid var(--border)", borderRadius: 10, overflow: "hidden" }}>
            <div style={{ background: "rgba(219,39,119,0.1)", padding: "10px 14px", fontWeight: 700, fontSize: 13, display: "flex", alignItems: "center", gap: 8, borderBottom: "2px solid var(--border)" }}>
              <FiTarget size={14} color="#db2777" /> Caption Templates
            </div>
            <div style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
              {setup.captions.map((cap, i) => (
                <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                  <div style={{ flex: 1, background: "rgba(255,255,255,0.05)", border: "1.5px solid var(--border)", borderRadius: 8, padding: "10px 12px", fontSize: 12, lineHeight: 1.6 }}>
                    {cap}
                  </div>
                  <button onClick={() => copyCaption(cap, i)} style={{ flexShrink: 0, background: "none", border: "1.5px solid var(--border)", borderRadius: 6, padding: "6px 8px", cursor: "pointer", color: copiedIdx === i ? "#059669" : "var(--text-muted)" }}>
                    {copiedIdx === i ? <FiCheck size={13} /> : <FiCopy size={13} />}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Reel Ideas & Hashtags */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          {setup.reelIdeas?.length > 0 && (
            <div style={{ border: "2px solid var(--border)", borderRadius: 10, overflow: "hidden" }}>
              <div style={{ background: "rgba(5,150,105,0.1)", padding: "10px 14px", fontWeight: 700, fontSize: 12, display: "flex", alignItems: "center", gap: 6, borderBottom: "2px solid var(--border)" }}>
                <FiFilm size={13} color="#059669" /> Reel Ideas
              </div>
              <div style={{ padding: 12 }}>
                {setup.reelIdeas.map((idea, i) => (
                  <div key={i} style={{ display: "flex", gap: 8, marginBottom: 8, fontSize: 12, lineHeight: 1.5 }}>
                    <span style={{ color: "#059669", fontWeight: 700 }}>{i + 1}.</span>
                    <span>{idea}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {setup.hashtags?.length > 0 && (
            <div style={{ border: "2px solid var(--border)", borderRadius: 10, overflow: "hidden" }}>
              <div style={{ background: "rgba(245,196,0,0.1)", padding: "10px 14px", fontWeight: 700, fontSize: 12, display: "flex", alignItems: "center", gap: 6, borderBottom: "2px solid var(--border)" }}>
                <FiHash size={13} color="var(--accent)" /> Hashtags
              </div>
              <div style={{ padding: 12, display: "flex", flexWrap: "wrap", gap: 6 }}>
                {setup.hashtags.map((tag, i) => (
                  <span key={i} style={{ background: "rgba(245,196,0,0.15)", border: "1.5px solid var(--accent)", borderRadius: 20, padding: "3px 10px", fontSize: 11, fontWeight: 600 }}>
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Save button */}
        <button
          onClick={async () => {
            setSaving(true);
            const success = await onSaveFlow(setup);
            setSaving(false);
            if (success) {
              setSaved(true);
            }
          }}
          disabled={saving || saved}
          style={{
            background: saved ? "#059669" : "var(--accent)",
            border: "2px solid #000",
            borderRadius: 10,
            padding: "12px 20px",
            fontWeight: 800,
            fontSize: 14,
            cursor: saving || saved ? "default" : "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            boxShadow: "3px 3px 0 #000",
            color: "#000",
          }}
        >
          {saved ? <><FiCheck /> Saved to Dashboard!</> : saving ? "Saving..." : <><FiZap /> Apply Setup to Dashboard</>}
        </button>
      </div>
    </div>
  );
}

export default function AIAgentPage() {
  const { user } = useAuth();
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [generatedSetups, setGeneratedSetups] = useState({});
  const [hasKey, setHasKey] = useState(true);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  const sendMessage = async (text) => {
    const trimmed = (text || input).trim();
    if (!trimmed || isTyping) return;

    const userMsg = { role: "user", content: trimmed };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setIsTyping(true);

    try {
      const res = await fetch("/api/ai/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: newMessages.filter(m => m.role !== "system"),
          userId: user?.uid,
        }),
      });
      const data = await res.json();

      if (data.error && data.isError) setHasKey(false);

      const assistantMsg = {
        role: "assistant",
        content: data.reply || "Sorry, something went wrong.",
        generatedSetup: data.generatedSetup || null,
      };

      setMessages(prev => [...prev, assistantMsg]);

      if (data.generatedSetup) {
        setGeneratedSetups(prev => ({
          ...prev,
          [newMessages.length]: data.generatedSetup,
        }));
      }
    } catch (err) {
      setMessages(prev => [...prev, {
        role: "assistant",
        content: "Network error. Please check your connection and try again.",
      }]);
    }
    setIsTyping(false);
    setTimeout(() => inputRef.current?.focus(), 100);
  };

  const handleSaveFlow = async (setup) => {
    if (!user) return;
    try {
      const { db } = await getFirebase();
      const { collection, addDoc } = await import("firebase/firestore");

      const triggerKeyword = setup.dmFlow?.triggerKeyword || "START";
      const welcomeMessage = setup.dmFlow?.welcomeMessage || "";

      // Initialize trigger and welcome nodes
      const nodes = [
        {
          id: "trigger",
          type: "triggerNode",
          position: { x: 200, y: 160 }
        },
        {
          id: "msg-welcome",
          type: "messageNode",
          position: { x: 500, y: 160 }
        }
      ];

      const edges = [
        {
          id: "e-trig-welcome",
          source: "trigger",
          sourceHandle: "out",
          target: "msg-welcome",
          targetHandle: "in",
          animated: true,
          style: { stroke: "#7c3aed", strokeWidth: 2 },
          markerEnd: { type: "arrowclosed", color: "#7c3aed" }
        }
      ];

      const nodeCfgs = {
        "msg-welcome": {
          message: welcomeMessage,
          linkLabel: "",
          linkUrl: ""
        }
      };

      // Add subsequent sequential message nodes if they exist in the generated setup
      const steps = [
        { key: "question1", id: "msg-q1" },
        { key: "question2", id: "msg-q2" },
        { key: "question3", id: "msg-q3" },
        { key: "ctaMessage", id: "msg-cta" },
        { key: "closingMessage", id: "msg-closing" }
      ];

      let lastNodeId = "msg-welcome";
      let xOffset = 800;

      steps.forEach((step) => {
        const text = setup.dmFlow?.[step.key];
        if (text && text.trim()) {
          nodes.push({
            id: step.id,
            type: "messageNode",
            position: { x: xOffset, y: 160 }
          });

          edges.push({
            id: `e-${lastNodeId}-${step.id}`,
            source: lastNodeId,
            sourceHandle: "out",
            target: step.id,
            targetHandle: "in",
            animated: true,
            style: { stroke: "#7c3aed", strokeWidth: 2 },
            markerEnd: { type: "arrowclosed", color: "#7c3aed" }
          });

          nodeCfgs[step.id] = {
            message: text,
            linkLabel: "",
            linkUrl: ""
          };

          lastNodeId = step.id;
          xOffset += 300;
        }
      });

      // Save complete campaign payload compatible with Campaign Builder and Webhook runner
      await addDoc(collection(db, "campaigns"), {
        ownerId: user.uid,
        userId: user.uid,
        name: `${setup.businessProfile?.name || "AI"} — Auto Setup`,
        active: true,
        trigger: "comment",
        triggerAllMessages: false,
        keywords: [triggerKeyword],
        mediaScope: "all",
        mediaId: "",
        mediaPosition: 3,
        commentReplyEnabled: true,
        commentReplies: [
          "Just sent you a DM! 🚀",
          "Check your inbox! 📩",
          "Sent! Check your DM. 👍"
        ],
        nodes,
        edges,
        nodeCfgs,
        totalDMs: 0,
        lastTriggered: null,
        status: "active",
        source: "ai_agent",
        businessProfile: setup.businessProfile || null,
        captions: setup.captions || [],
        hashtags: setup.hashtags || [],
        reelIdeas: setup.reelIdeas || [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      return true;
    } catch (err) {
      alert("Error saving: " + err.message);
      return false;
    }
  };

  const resetChat = () => {
    setMessages([INITIAL_MESSAGE]);
    setGeneratedSetups({});
    setInput("");
  };

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="page-content" style={{ display: "flex", flexDirection: "column", height: "100vh", padding: 0 }}>

        {/* Header */}
        <div style={{
          padding: "16px 28px",
          borderBottom: "var(--border-width) solid var(--border)",
          background: "var(--bg-surface)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexShrink: 0,
        }}>
          <div>
            <h1 style={{ fontWeight: 800, fontSize: 20, margin: 0, display: "flex", alignItems: "center", gap: 10 }}>
              🤖 AI Business Setup Agent
            </h1>
            <p style={{ color: "var(--text-muted)", fontSize: 12, margin: "3px 0 0", fontWeight: 600 }}>
              Type in any language — English, Tamil, Hindi, Telugu... AI understands all!
            </p>
          </div>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            {!hasKey && (
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                rel="noopener noreferrer"
                style={{ fontSize: 11, color: "#fb923c", fontWeight: 700, textDecoration: "underline" }}
              >
                ⚠️ Get Free Gemini API Key
              </a>
            )}
            <button onClick={resetChat} className="btn btn-ghost btn-sm" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <FiRefreshCw size={13} /> Reset
            </button>
          </div>
        </div>

        {/* API Key Warning */}
        {!hasKey && (
          <div style={{ padding: "12px 28px", background: "rgba(251,146,60,0.1)", borderBottom: "2px solid #fb923c", fontSize: 13, display: "flex", gap: 10, alignItems: "center" }}>
            <span>⚠️</span>
            <span>
              <strong>GEMINI_API_KEY</strong> is missing. Get your free key at{" "}
              <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" style={{ color: "#fb923c", fontWeight: 700 }}>
                aistudio.google.com
              </a>
              {" "}→ paste it in <code>.env.local</code> → restart server.
            </span>
          </div>
        )}

        {/* Chat Area */}
        <div style={{ flex: 1, overflowY: "auto", padding: "24px 28px", display: "flex", flexDirection: "column" }}>

          {messages.map((msg, idx) => (
            <div key={idx}>
              <MessageBubble msg={msg} />
              {msg.generatedSetup && (
                <GeneratedSetupCard
                  setup={msg.generatedSetup}
                  onSaveFlow={handleSaveFlow}
                />
              )}
            </div>
          ))}

          {isTyping && (
            <div style={{ display: "flex", gap: 10, alignItems: "flex-end", marginBottom: 16 }}>
              <div style={{ width: 34, height: 34, borderRadius: "50%", background: "linear-gradient(135deg,#7c3aed,#db2777)", border: "2px solid #000", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>🤖</div>
              <div style={{ background: "var(--bg-surface)", border: "2px solid #000", borderRadius: "16px 16px 16px 4px", boxShadow: "3px 3px 0 #000" }}>
                <TypingDots />
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Suggestions (shown when few messages) */}
        {messages.length <= 2 && !isTyping && (
          <div style={{ padding: "0 28px 12px", display: "flex", gap: 8, flexWrap: "wrap" }}>
            {STARTER_SUGGESTIONS.map((s, i) => (
              <button
                key={i}
                onClick={() => sendMessage(s)}
                style={{
                  background: "var(--bg-surface)",
                  border: "2px solid var(--border)",
                  borderRadius: 20,
                  padding: "6px 14px",
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                  color: "var(--text-secondary)",
                  transition: "all 0.15s",
                }}
                onMouseEnter={e => { e.target.style.borderColor = "var(--accent)"; e.target.style.color = "var(--text-primary)"; }}
                onMouseLeave={e => { e.target.style.borderColor = "var(--border)"; e.target.style.color = "var(--text-secondary)"; }}
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {/* Input Bar */}
        <div style={{
          padding: "16px 28px",
          borderTop: "var(--border-width) solid var(--border)",
          background: "var(--bg-surface)",
          display: "flex",
          gap: 10,
          flexShrink: 0,
        }}>
          <input
            ref={inputRef}
            id="ai-agent-input"
            className="form-input"
            placeholder="Type in any language — Tamil, English, Hindi... (e.g. 'நான் course sell பண்றேன்')"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
            disabled={isTyping}
            style={{ flex: 1, fontSize: 14 }}
            autoFocus
          />
          <button
            id="ai-agent-send"
            className="btn btn-primary"
            onClick={() => sendMessage()}
            disabled={isTyping || !input.trim()}
            style={{ display: "flex", alignItems: "center", gap: 6, padding: "0 20px", flexShrink: 0 }}
          >
            <FiSend size={16} />
          </button>
        </div>

        <style jsx global>{`
          @keyframes typingBounce {
            0%, 60%, 100% { transform: translateY(0); }
            30% { transform: translateY(-6px); }
          }
        `}</style>
      </main>
    </div>
  );
}
