"use client";
export const dynamic = "force-dynamic";

import { useState, useCallback, useEffect, useMemo, useRef, Suspense } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  ReactFlow, ReactFlowProvider, addEdge,
  useNodesState, useEdgesState,
  Background, Controls, MiniMap, Panel,
  useReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import { TriggerNode, MessageNode, FollowNode, LikeNode } from "@/components/flow/FlowNodes";
import { TriggerPanel, MessagePanel, FollowPanel } from "@/components/flow/ConfigPanels";
import { getFirebase } from "@/lib/firebase";
import { useAuth } from "@/components/AuthGuard";
import { CAMPAIGN_TEMPLATES } from "@/lib/templates";

/* ─── node type registry (stable ref outside component) ──────────────── */
const NODE_TYPES = {
  triggerNode: TriggerNode,
  messageNode: MessageNode,
  followNode: FollowNode,
  likeNode: LikeNode,
};

const newNodeId = (type) => `${type}-${Date.now()}`;

/* ─── Default trigger config ──────────────────────────────────────────── */
const DEFAULT_TRIG = {
  triggerType: "comment",
  allMessages: false,
  keywords: [],
  mediaScope: "all",
  mediaId: "",
  mediaPosition: 3,
  commentReplyEnabled: false,
  commentReplies: [
    "Thanks for your comment! 🙏",
    "We appreciate your support! ❤️",
    "Feel free to DM us for more info.",
  ],
};

/* ─── Builder inner ───────────────────────────────────────────────────── */
function BuilderInner() {
  const { id }   = useParams();
  const router   = useRouter();
  const searchParams = useSearchParams();
  const templateId = searchParams.get("template");
  const rfInstance = useReactFlow();
  const { user } = useAuth();
  const isNew    = id === "new";

  const [campName, setCampName] = useState("Untitled");
  const [isActive, setIsActive] = useState(true);
  const [saving,   setSaving]   = useState(false);
  const [loading,  setLoading]  = useState(!isNew);
  const [toast,    setToast]    = useState(null); // { type: "success"|"error", msg: string }

  /* show a toast for 3s then auto-dismiss */
  const showToast = (type, msg) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3500);
  };

  /* panel state */
  const [panel,    setPanel]   = useState(null); // null | "trigger" | nodeId
  const [trigCfg,  setTrigCfg] = useState(DEFAULT_TRIG);

  /* node-level configs stored separately from RF state */
  const nodeCfgsRef = useRef({});
  const [nodeCfgs,  setNodeCfgs] = useState({});

  /* react-flow state */
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);

  /* ── stable callbacks via refs so we don't need to re-attach ─────── */
  const openPanel  = useCallback((nid) => setPanel(nid), []);
  const closePanel = useCallback(() => setPanel(null), []);

  /* Build node data with callbacks — called for each node update */
  const makeNodeData = useCallback((nodeId, cfg) => {
    if (nodeId === "trigger") {
      return { ...cfg, onOpen: () => setPanel("trigger") };
    }
    return {
      ...cfg,
      onOpen:   () => setPanel(nodeId),
      onDelete: () => {
        setNodes(ns => ns.filter(n => n.id !== nodeId));
        setEdges(es => es.filter(e => e.source !== nodeId && e.target !== nodeId));
        setNodeCfgs(c => { const n = { ...c }; delete n[nodeId]; return n; });
        setPanel(p => p === nodeId ? null : p);
      },
    };
  }, [setNodes, setEdges]);

  /* ── initialise trigger node (new campaign, blank or template) ────── */
  useEffect(() => {
    if (!isNew) return;

    if (templateId) {
      const template = CAMPAIGN_TEMPLATES.find(t => t.id === templateId);
      if (template) {
        setCampName(template.name);
        
        const tc = {
          triggerType:          template.trigger?.triggerType          || "comment",
          allMessages:          template.trigger?.allMessages          || false,
          keywords:             template.trigger?.keywords             || [],
          mediaScope:           template.trigger?.mediaScope           || "all",
          mediaId:              template.trigger?.mediaId              || "",
          mediaPosition:        template.trigger?.mediaPosition        || 3,
          commentReplyEnabled:  template.trigger?.commentReplyEnabled  || false,
          commentReplies:       template.trigger?.commentReplies       || DEFAULT_TRIG.commentReplies,
        };
        setTrigCfg(tc);

        const tcfgs = template.nodeCfgs || {};
        nodeCfgsRef.current = tcfgs;
        setNodeCfgs(tcfgs);

        const tNodes = template.nodes || [];
        setNodes(tNodes.map(n => ({
          ...n,
          data: makeNodeData(n.id, n.id === "trigger" ? tc : (tcfgs[n.id] || {})),
        })));

        if (template.edges) {
          setEdges(template.edges);
        }
        return;
      }
    }

    // Default for blank campaign
    setNodes([{
      id: "trigger",
      type: "triggerNode",
      position: { x: 200, y: 160 },
      data: makeNodeData("trigger", DEFAULT_TRIG),
    }]);
  }, [isNew, templateId]); // eslint-disable-line

  /* ── load existing campaign ───────────────────────────────────────── */
  useEffect(() => {
    if (isNew || !user) return;
    getFirebase().then(async ({ db }) => {
      const { doc, getDoc } = await import("firebase/firestore");
      const snap = await getDoc(doc(db, "campaigns", id));
      if (snap.exists()) {
        const d = snap.data();
        if ((d.ownerId && d.ownerId !== user.uid) || (d.userId && d.userId !== user.uid)) {
          router.replace("/campaigns");
          return;
        }
        setCampName(d.name || "Untitled");
        setIsActive(d.active ?? true);

        const tc = {
          triggerType:          d.trigger         || "comment",
          allMessages:          d.triggerAllMessages ?? false,
          keywords:             d.keywords        || [],
          mediaScope:           d.mediaScope      || "all",
          mediaId:              d.mediaId         || "",
          mediaPosition:        d.mediaPosition   || 3,
          commentReplyEnabled:  d.commentReplyEnabled ?? false,
          commentReplies:       d.commentReplies  || DEFAULT_TRIG.commentReplies,
        };
        setTrigCfg(tc);

        const storedCfgs = d.nodeCfgs || {};
        nodeCfgsRef.current = storedCfgs;
        setNodeCfgs(storedCfgs);

        const rfNodes = d.nodes?.length ? d.nodes : [{ id:"trigger", type:"triggerNode", position:{x:200,y:160} }];
        setNodes(rfNodes.map(n => ({
          ...n,
          data: makeNodeData(n.id, n.id === "trigger" ? tc : (storedCfgs[n.id] || {})),
        })));

        if (d.edges?.length) setEdges(d.edges);
      }
      setLoading(false);
    });
  }, [id, user]); // eslint-disable-line

  /* ── keep trigger node in sync when trigCfg changes ──────────────── */
  useEffect(() => {
    setNodes(ns => ns.map(n =>
      n.id === "trigger"
        ? { ...n, data: makeNodeData("trigger", trigCfg) }
        : n
    ));
  }, [trigCfg]); // eslint-disable-line

  /* ── keep action nodes in sync when their cfg changes ────────────── */
  useEffect(() => {
    nodeCfgsRef.current = nodeCfgs;
    setNodes(ns => ns.map(n => {
      if (n.id === "trigger") return n;
      const cfg = nodeCfgs[n.id];
      if (cfg === undefined) return n;
      return { ...n, data: makeNodeData(n.id, cfg) };
    }));
  }, [nodeCfgs]); // eslint-disable-line

  /* ── ADD ACTION NODE ──────────────────────────────────────────────── */
  function addActionNode(type) {
    const nid = newNodeId(type);

    const defaultCfg =
      type === "follow"
        ? {
            lines: [
              "✨ Before we go ahead",
              "📸 Following this page = access to content I don't post anywhere else.",
              "💡 Once you're in, let me know and we'll proceed.",
            ],
            btnLabel: "I'm Following",
          }
        : type === "message"
        ? { message: "", linkLabel: "", linkUrl: "" }
        : {};

    const rfType =
      type === "message" ? "messageNode" :
      type === "follow"  ? "followNode"  : "likeNode";

    /* Position new node in the visible viewport area, offset from existing nodes */
    let position = { x: 520, y: 200 };
    /* Continue from the last step that can lead somewhere, so nothing is left unconnected */
    const source = nodes.filter(n => n.type !== "likeNode").sort((a, b) => b.position.x - a.position.x)[0];
    try {
      const existingNodes = rfInstance.getNodes();
      if (existingNodes.length > 0) {
        // Place right of the rightmost node
        const maxX = Math.max(...existingNodes.map(n => n.position.x + (n.measured?.width || 220)));
        const avgY = existingNodes.reduce((s, n) => s + n.position.y, 0) / existingNodes.length;
        position = {
          x: maxX + 80,
          y: source ? source.position.y : avgY,
        };
      } else {
        // Convert screen center to flow coords so node appears in view
        const el = document.querySelector(".builder-canvas");
        const rect = el?.getBoundingClientRect() || { width: 900, height: 600 };
        position = rfInstance.screenToFlowPosition({
          x: rect.left + rect.width / 2,
          y: rect.top  + rect.height / 2,
        });
      }
    } catch (_) {}

    /* Sync cfg ref and state together */
    const newCfg = { ...nodeCfgsRef.current, [nid]: defaultCfg };
    nodeCfgsRef.current = newCfg;
    setNodeCfgs(newCfg);

    setNodes(ns => [...ns, {
      id: nid,
      type: rfType,
      position,
      data: makeNodeData(nid, defaultCfg),
    }]);

    if (source) {
      onConnect({
        source: source.id, target: nid, targetHandle: "in",
        sourceHandle: source.type === "followNode" ? "out-yes" : "out",
      });
    }
    setTimeout(() => rfInstance.fitView({ padding: 0.25, maxZoom: 1, duration: 300 }), 120);

    /* Open its config panel immediately */
    if (type !== "like") {
      setTimeout(() => setPanel(nid), 50);
    }
  }

  /* ── update a node's stored config from panel ─────────────────────── */
  function updateNodeCfg(nid, cfg) {
    setNodeCfgs(c => ({ ...c, [nid]: cfg }));
  }

  /* ── connect edges ───────────────────────────────────────────────── */
  const onConnect = useCallback((params) =>
    setEdges(es => addEdge({
      ...params, animated: true,
      style: { stroke: "#7c3aed", strokeWidth: 2 },
      markerEnd: { type: "arrowclosed", color: "#7c3aed" },
    }, es)),
  [setEdges]);

  /* ── save ────────────────────────────────────────────────────────── */
  async function save() {
    if (!user) return;
    setSaving(true);
    try {
      const { db } = await getFirebase();
      if (!db) throw new Error("Firebase not initialised — check NEXT_PUBLIC_FIREBASE_* env vars.");

      const { collection, addDoc, doc, updateDoc } = await import("firebase/firestore");
      const stripped = nodes.map(n => ({ id: n.id, type: n.type, position: n.position }));
      const payload = {
        ownerId: user.uid,
        userId: user.uid,
        name: campName.trim() || "Untitled",
        active: isActive,
        trigger: trigCfg.triggerType,
        triggerAllMessages: trigCfg.allMessages,
        keywords: trigCfg.keywords,
        mediaScope: trigCfg.mediaScope,
        mediaId: trigCfg.mediaId,
        mediaPosition: trigCfg.mediaPosition,
        commentReplyEnabled: trigCfg.commentReplyEnabled,
        commentReplies: trigCfg.commentReplies,
        nodeCfgs: nodeCfgsRef.current,
        nodes: stripped,
        edges: edges,
        updatedAt: new Date().toISOString(),
      };

      if (isNew) {
        payload.createdAt = new Date().toISOString();
        payload.totalDMs = 0;
        payload.lastTriggered = null;
        console.log("[save] Creating new campaign…", payload);
        const ref = await addDoc(collection(db, "campaigns"), payload);
        console.log("[save] Created with id:", ref.id);
        showToast("success", "✅ Automation saved!");
        router.replace(`/campaigns/${ref.id}`);
      } else {
        console.log("[save] Updating campaign", id, payload);
        await updateDoc(doc(db, "campaigns", id), payload);
        console.log("[save] Updated successfully");
        showToast("success", "✅ Changes saved!");
      }
    } catch (err) {
      console.error("[save] Error:", err);
      const msg = err?.code === "permission-denied"
        ? "❌ Firestore permission denied — check your security rules."
        : `❌ Save failed: ${err.message}`;
      showToast("error", msg);
    }
    setSaving(false);
  }

  /* ── recent posts, shared by the picker and the trigger node ─────── */
  const needsMedia = trigCfg.triggerType === "comment" && trigCfg.mediaScope === "specific";
  const [mediaTry, setMediaTry] = useState(0);
  const [mediaState, setMediaState] = useState({ media: [], status: "loading", error: "" });
  useEffect(() => {
    if (!needsMedia || !user) return;
    let live = true;
    fetch(`/api/instagram/media?userId=${user.uid}`)
      .then(r => r.json())
      .then(d => { if (d.error) throw new Error(d.error); return d.media || []; })
      .then(media => live && setMediaState({ media, status: "ready", error: "" }))
      .catch(e => live && setMediaState({ media: [], status: "error", error: e.message }));
    return () => { live = false; };
  }, [needsMedia, user, mediaTry]);
  const library = {
    ...mediaState,
    reload: () => { setMediaState({ media: [], status: "loading", error: "" }); setMediaTry(n => n + 1); },
  };
  const pickedMedia = mediaState.media.find(m => m.id === trigCfg.mediaId);

  /* The thumbnail is display-only (Instagram's image links expire), so it is
     added when rendering and never saved with the automation. */
  const shownNodes = useMemo(() => nodes.map(n =>
    n.id === "trigger" ? { ...n, data: { ...n.data, media: pickedMedia } } : n
  ), [nodes, pickedMedia]);

  /* ── what still stops this automation from sending anything ──────── */
  const todo = useMemo(() => {
    const list = [];
    const usesKeywords = !["persistent_menu", "ice_breaker"].includes(trigCfg.triggerType);
    if (usesKeywords && !trigCfg.allMessages && trigCfg.keywords.length === 0)
      list.push({ open: "trigger", text: "Add a keyword, or turn on Reply to everyone" });
    if (needsMedia && !trigCfg.mediaId)
      list.push({ open: "trigger", text: "Pick the reel or post" });
    const reached = new Set(["trigger"]);
    for (let grew = true; grew;) {
      grew = false;
      for (const e of edges) if (reached.has(e.source) && !reached.has(e.target)) { reached.add(e.target); grew = true; }
    }
    const actions = nodes.filter(n => n.id !== "trigger");
    if (!actions.some(n => n.type !== "likeNode")) list.push({ text: "Add a message to send" });
    for (const n of actions) {
      const c = nodeCfgs[n.id] || {};
      if (!reached.has(n.id)) list.push({ open: n.type === "likeNode" ? null : n.id, text: "Connect every step to the one before it" });
      if (n.type === "messageNode" && !c.message?.trim() && !(c.linkLabel && c.linkUrl)) list.push({ open: n.id, text: "Write the message" });
    }
    return list;
  }, [trigCfg, needsMedia, nodes, edges, nodeCfgs]);

  /* ── derive panel type ───────────────────────────────────────────── */
  const panelType = useMemo(() => {
    if (!panel) return null;
    if (panel === "trigger") return "trigger";
    const n = nodes.find(x => x.id === panel);
    if (n?.type === "messageNode") return "message";
    if (n?.type === "followNode")  return "follow";
    return null;
  }, [panel, nodes]);

  /* ── loading ─────────────────────────────────────────────────────── */
  if (loading) return (
    <div style={{ height:"100vh", background:"#f4f6f9", display:"flex", alignItems:"center", justifyContent:"center" }}>
      <span className="spinner" style={{ width:36, height:36, borderWidth:3, borderColor:"#e2e6ed", borderTopColor:"#7c3aed" }}/>
    </div>
  );

  return (
    <div className="builder-shell">

      {/* ── Toast notification ─────────────────────────────── */}
      {toast && (
        <div className={`builder-toast builder-toast-${toast.type}`}>
          {toast.msg}
        </div>
      )}

      {/* ── Top Bar ──────────────────────────────────────────── */}
      <div className="builder-topbar">
        <button className="builder-back" aria-label="Back to automations" onClick={() => router.push("/campaigns")}>‹</button>
        <div className="builder-name-wrap">
          <input
            className="builder-name"
            value={campName}
            onChange={e => setCampName(e.target.value)}
            placeholder="Automation name" aria-label="Automation name"
          />
          
        </div>

        {/* ── Add Action buttons ─────────────────────────── */}
        <div className="topbar-actions">
          <span className="topbar-actions-label">Add a step</span>
          <button className="add-node-btn add-node-msg"    onClick={() => addActionNode("message")}>Message</button>
          <button className="add-node-btn add-node-follow" onClick={() => addActionNode("follow")}>Ask to follow</button>
          <button className="add-node-btn add-node-like"   onClick={() => addActionNode("like")}>Like</button>
        </div>

        <div className="builder-spacer" style={{ flex:1 }}/>
        <label className="builder-active-label">
          Active
          <label className="toggle">
            <input type="checkbox" checked={isActive} onChange={e => setIsActive(e.target.checked)}/>
            <span className="toggle-slider"/>
          </label>
        </label>
        <button className="builder-save" onClick={save} disabled={saving}>
          {saving ? <span className="spinner" style={{width:14,height:14}}/> : "Save"}
        </button>
      </div>

      {/* ── Canvas + Panel ────────────────────────────────────── */}
      <div className="builder-body">

        {/* Left config panel */}
        {panel && panelType && (
          <div className="builder-panel-wrap">
            {panelType === "trigger" && (
              <TriggerPanel library={library} cfg={trigCfg} onChange={setTrigCfg} onClose={closePanel}/>
            )}
            {panelType === "message" && (
              <MessagePanel
                key={panel}
                cfg={nodeCfgs[panel] || {}}
                onChange={c => updateNodeCfg(panel, c)}
                onClose={closePanel}
              />
            )}
            {panelType === "follow" && (
              <FollowPanel
                key={panel}
                cfg={nodeCfgs[panel] || {}}
                onChange={c => updateNodeCfg(panel, c)}
                onClose={closePanel}
              />
            )}
          </div>
        )}

        {/* React Flow canvas */}
        <div className="builder-canvas">
          <ReactFlow
            nodes={shownNodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            nodeTypes={NODE_TYPES}
            fitView
            fitViewOptions={{ padding: 0.25, maxZoom: 1 }}
            minZoom={0.15}
            maxZoom={2}
            proOptions={{ hideAttribution: true }}
            deleteKeyCode="Delete"
            connectionLineStyle={{ stroke: "#7c3aed", strokeWidth: 2, strokeDasharray: "6 3" }}
            connectionRadius={40}
            snapToGrid={false}
            elevateEdgesOnSelect
          >
            <Background color="#c8d0de" gap={28} size={1}/>
            <Controls className="flow-controls"/>
            <MiniMap
              className="flow-minimap"
              nodeColor="#c4b5fd"
              maskColor="rgba(228,232,240,0.8)"
            />

            {/* Hint pill */}
            {!panel && (
              <Panel position="top-center">
                {todo.length > 0 ? (
                  <button type="button" className="builder-todo" disabled={!todo[0].open} onClick={() => setPanel(todo[0].open)}>
                    <strong>{todo.length === 1 ? "1 thing left" : `${todo.length} things left`}</strong> {todo[0].text}
                  </button>
                ) : (
                  <div className="canvas-hint">Tap a box to edit it. Drag from its <strong>dot</strong> to connect it.</div>
                )}
              </Panel>
            )}
          </ReactFlow>
        </div>
      </div>
    </div>
  );
}

/* ─── Page export (wraps with ReactFlowProvider & Suspense) ──────────── */
export default function CampaignBuilderPage() {
  return (
    <ReactFlowProvider>
      <Suspense fallback={
        <div style={{ height:"100vh", background:"#f4f6f9", display:"flex", alignItems:"center", justifyContent:"center" }}>
          <span className="spinner" style={{ width:36, height:36, borderWidth:3, borderColor:"#e2e6ed", borderTopColor:"#7c3aed" }}/>
        </div>
      }>
        <BuilderInner/>
      </Suspense>
    </ReactFlowProvider>
  );
}
