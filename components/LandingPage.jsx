"use client";
// Public marketing landing page — shown at "/" to signed-out visitors.
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import s from "./landing.module.css";

const BRAND = "Inbox Automation DM";

const KEYWORDS = ["LINK", "PRICE", "GUIDE", "DETAILS", "FREE", "COURSE", "SIZE", "BOOK", "CODE", "INFO"];

const STEPS = [
  { n: "01", title: "Connect Instagram", desc: "Log in with Instagram through Meta's official screen. We never see your password." },
  { n: "02", title: "Pick a trigger", desc: "A keyword in a comment, a DM, a story reply, or a menu tap — on one Reel or all of them." },
  { n: "03", title: "Build the reply", desc: "Drag-and-drop flow: message, buttons, links, follow-up. Or let the AI agent answer from your knowledge base." },
  { n: "04", title: "Go live", desc: "Every matching comment gets a DM in seconds — and lands in your leads list." },
];

const FEATURES = [
  { icon: "⚡", title: "Comment → DM automation", desc: "Someone comments your keyword, they get your link in their inbox. Works on Reels and posts.", big: true, tone: "yellow" },
  { icon: "🧠", title: "AI knowledge-base agent", desc: "Upload your FAQs. When no campaign matches, the AI replies to DMs using only your answers.", big: true, tone: "black" },
  { icon: "🧩", title: "Visual flow builder", desc: "Chain messages, buttons and links on a canvas — no code." },
  { icon: "📖", title: "Story reply triggers", desc: "Turn story replies into conversations automatically." },
  { icon: "🧊", title: "Ice breakers & menu", desc: "Set the persistent menu and conversation starters people see in your DMs." },
  { icon: "🎯", title: "Lead capture", desc: "Every trigger is logged with campaign, post and message — ready to follow up." },
  { icon: "📊", title: "Reel analytics", desc: "Views, reach, saves, shares and watch time per Reel, from Instagram's own insights." },
  { icon: "🗓️", title: "Content calendar", desc: "Plan your posts and see what's going out when." },
];

const MCP_POINTS = [
  { icon: "🔒", title: "Read-only.", desc: "Claude can analyse your account. It can't post, reply or send DMs." },
  { icon: "📏", title: "Real data only.", desc: "Every number comes from Instagram's insights or your campaign logs. Missing metrics are flagged, never guessed." },
  { icon: "🔑", title: "Tokens stay private.", desc: "Your Instagram access token stays on the server and is never shown to the AI." },
];

const MCP_TOOLS = [
  "get_profile", "list_media", "get_media_insights", "get_account_insights", "get_audience",
  "get_comments", "list_conversations", "get_campaigns", "analyze_leads", "get_automation_health",
];

const MCP_PROMPTS = [
  "Why did my reach drop this week?",
  "Which DMs are still waiting for a reply?",
  "Which campaign has the best DM success rate?",
  "Who is my audience and when are they online?",
];

const FAQ = [
  { q: "Which Instagram accounts can use it?", a: "Business and Creator (Professional) accounts. Personal accounts aren't supported by Instagram's API — you can switch to Professional for free in the Instagram app." },
  { q: "Is it safe for my account?", a: "Yes. It runs on Instagram's official API, connected through Meta's own login. No password sharing, no scraping, no browser bots." },
  { q: "Can it message people who never contacted me?", a: "No — and nothing compliant can. Instagram only allows replies to people who commented, messaged, or replied to your story, within Meta's messaging window." },
  { q: "Does the AI send messages on its own?", a: "Only inside automations you create and switch on. The AI agent answers from your knowledge base, and you can pause any campaign at any time." },
  { q: "What is the MCP integration?", a: "MCP (Model Context Protocol) is an open standard that lets AI assistants like Claude use your tools. Our MCP server gives Claude read-only access to your Instagram insights, comments, DMs and campaign data, so you can ask questions and get analysis in plain language. It works with Claude Desktop, Claude Code and other MCP-compatible clients." },
  { q: "Can I disconnect?", a: "Any time — from Settings, or from Instagram's Apps and Websites settings. Automations stop immediately." },
];

/* ── Phone mockup: comment arrives → DM auto-sent (loops) ─────────────────── */
function PhoneDemo() {
  const [kw, setKw] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setKw((k) => (k + 1) % 3), 6000);
    return () => clearInterval(t);
  }, []);
  const demo = [
    { kw: "GUIDE", user: "Jeshika.designs", reply: "Here's your free guide 👇" },
    { kw: "PRICE", user: "arun_fitlife", reply: "Our plans start here 👇" },
    { kw: "LINK", user: "meena.bakes", reply: "Tap below for the recipe 👇" },
  ][kw];

  return (
    <div className={s.phoneWrap} aria-hidden="true">
      <div className={s.phone}>
        <div className={s.notch} />
        <div className={s.reel}>
          <div className={s.reelGlow} />
          <Image src="/assets/logo.png" alt="" width={120} height={120} className={s.reelLogo} />
          <div className={s.reelCaption}>Comment <b>&quot;{demo.kw}&quot;</b> and I&apos;ll DM you 📩</div>
        </div>
        <div key={kw} className={s.feed}>
          <div className={s.comment}>
            <span className={s.avatar}>{demo.user[0].toUpperCase()}</span>
            <div><b>{demo.user}</b> {demo.kw.toLowerCase()} please!! 🙌</div>
          </div>
          <div className={s.matchPill}>⚡ Keyword matched</div>
          <div className={s.dm}>
            <div className={s.dmHead}>Direct message · just now</div>
            <div className={s.dmBubble}>Hey {demo.user.split(/[._]/)[0]}! {demo.reply}</div>
            <div className={s.dmButton}>Open link ↗</div>
          </div>
        </div>
      </div>
      <div className={`${s.floatTag} ${s.floatA}`}>📩 DM sent</div>
      <div className={`${s.floatTag} ${s.floatB}`}>🎯 New lead</div>
    </div>
  );
}

export default function LandingPage({ onLogin, signingIn, onDevBypass }) {
  const [openFaq, setOpenFaq] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const pageRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Reveal-on-scroll
  useEffect(() => {
    // Content is visible by default (works with no JS); only once this runs do we
    // switch on the hidden-until-scrolled animation.
    const root = pageRef.current;
    if (!root || !("IntersectionObserver" in window)) return;
    root.dataset.anim = "on";
    const els = root.querySelectorAll(`.${s.reveal}`);
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && (e.target.classList.add(s.shown), io.unobserve(e.target))),
      { threshold: 0.15 }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const cta = { onLogin, signingIn };

  return (
    <div className={s.page} ref={pageRef}>
      {/* ── Nav ─────────────────────────────────────────────────────────── */}
      <header className={`${s.nav} ${scrolled ? s.navScrolled : ""}`}>
        <a href="#top" className={s.brand}>
          <span className={s.brandMark}>
            <Image src="/assets/logo.png" alt={`${BRAND} logo`} width={40} height={40} priority />
          </span>
          <span className={s.brandName}>{BRAND}</span>
        </a>
        <nav className={s.navLinks}>
          <a href="#how">How it works</a>
          <a href="#features">Features</a>
          <a href="#mcp">AI + MCP</a>
          <a href="#safety">Safety</a>
          <a href="#faq">FAQ</a>
        </nav>
        <div className={s.navCtas}>
          <button className={s.navLogin} onClick={onLogin} disabled={signingIn}>Log in</button>
          <Cta {...cta}>Get started</Cta>
        </div>
      </header>

      {/* ── Hero ────────────────────────────────────────────────────────── */}
      <section id="top" className={s.hero}>
        <div className={s.heroGrid} />
        <div className={s.heroText}>
          <div className={s.eyebrow}>
            <span className={s.liveDot} /> Instagram DM automation
          </div>
          <h1 className={s.h1}>
            Every comment.<br />
            <span className={s.hl}>Instantly</span> in their DMs.
          </h1>
          <p className={s.lead}>
            When someone comments your keyword, {BRAND} sends them your link, offer or answer by DM — in seconds,
            24/7 — and saves them as a lead.
          </p>
          <div className={s.heroCtas}>
            <Cta {...cta}>
              <GoogleIcon /> Start with Google
            </Cta>
            <a href="#how" className={s.btnGhost}>See how it works</a>
          </div>
          <div className={s.trust}>
            <Image src="/assets/meta_logo.png" alt="Meta" width={28} height={28} />
            <span>Built on the official Instagram API · Meta login · No passwords shared</span>
          </div>
          {onDevBypass && (
            <button className={s.devBypass} onClick={onDevBypass}>🛠️ Bypass auth (dev only)</button>
          )}
        </div>
        <PhoneDemo />
      </section>

      {/* ── Keyword marquee ─────────────────────────────────────────────── */}
      <div className={s.marquee} aria-hidden="true">
        <div className={s.marqueeTrack}>
          {[...KEYWORDS, ...KEYWORDS].map((k, i) => (
            <span key={i}>
              Comment &quot;{k}&quot; <i>⚡</i>
            </span>
          ))}
        </div>
      </div>

      {/* ── How it works ────────────────────────────────────────────────── */}
      <section id="how" className={s.section}>
        <div className={`${s.sectionHead} ${s.reveal}`}>
          <span className={s.kicker}>How it works</span>
          <h2 className={s.h2}>From comment to customer in four steps</h2>
        </div>
        <div className={s.steps}>
          {STEPS.map((st, i) => (
            <div key={st.n} className={`${s.step} ${s.reveal}`} style={{ transitionDelay: `${i * 90}ms` }}>
              <div className={s.stepNum}>{st.n}</div>
              <h3>{st.title}</h3>
              <p>{st.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Features (bento) ────────────────────────────────────────────── */}
      <section id="features" className={`${s.section} ${s.sectionAlt}`}>
        <div className={`${s.sectionHead} ${s.reveal}`}>
          <span className={s.kicker}>Features</span>
          <h2 className={s.h2}>Everything your inbox needs to sell while you create</h2>
        </div>
        <div className={s.bento}>
          {FEATURES.map((f, i) => (
            <div
              key={f.title}
              className={`${s.card} ${f.big ? s.cardBig : ""} ${f.tone === "yellow" ? s.cardYellow : ""} ${f.tone === "black" ? s.cardBlack : ""} ${s.reveal}`}
              style={{ transitionDelay: `${(i % 4) * 70}ms` }}
            >
              <div className={s.cardIcon}>{f.icon}</div>
              <h3>{f.title}</h3>
              <p>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Claude + MCP ────────────────────────────────────────────────── */}
      <section id="mcp" className={s.mcp}>
        <div className={s.mcpInner}>
          <div className={`${s.mcpText} ${s.reveal}`}>
            <span className={`${s.kicker} ${s.kickerDark}`}>AI analytics · MCP</span>
            <h2 className={s.h2}>
              Ask Claude about your Instagram. <span className={s.mcpHl}>Get answers from your real numbers.</span>
            </h2>
            <p className={s.mcpLead}>
              {BRAND} ships with an <b>MCP server</b> (Model Context Protocol), the open standard for connecting AI
              assistants to your tools. Plug it into Claude and ask in plain language: Claude pulls your insights,
              comments, DMs and campaign leads, then explains what&apos;s working and what to post next.
            </p>
            <ul className={s.mcpList}>
              {MCP_POINTS.map((p) => (
                <li key={p.title}>
                  <span className={s.mcpIcon}>{p.icon}</span>
                  <div><b>{p.title}</b> {p.desc}</div>
                </li>
              ))}
            </ul>
            <div className={s.mcpTools}>
              {MCP_TOOLS.map((t) => (
                <code key={t}>{t}</code>
              ))}
            </div>
          </div>

          <div className={`${s.chat} ${s.reveal}`} aria-label="Example conversation with Claude">
            <div className={s.chatHead}>
              <span className={s.chatDot} /><span className={s.chatDot} /><span className={s.chatDot} />
              <span className={s.chatTitle}>Claude · connected to {BRAND}</span>
            </div>
            <div className={s.chatBody}>
              <div className={s.chatUser}>
                Which Reels brought me the most leads last month, and what should I post next week?
              </div>
              <div className={s.chatTools}>
                <span>⚙ list_media</span>
                <span>⚙ get_media_insights</span>
                <span>⚙ analyze_leads</span>
                <span>⚙ get_audience</span>
              </div>
              <div className={s.chatAi}>
                <p>Your <b>keyword-CTA Reels</b> drove most of last month&apos;s leads, and Reels beat carousels on reach.</p>
                <p>Saves were highest on step-by-step tutorials, and your followers are most active in the evening.</p>
                <p><b>Next week:</b> two tutorial Reels with a &quot;GUIDE&quot; comment keyword, posted in that evening window.</p>
              </div>
              <div className={s.chatNote}>Illustrative example. Real answers use your account&apos;s actual data.</div>
            </div>
            <div className={s.chatPrompts}>
              {MCP_PROMPTS.map((q) => (
                <span key={q}>{q}</span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Safety ──────────────────────────────────────────────────────── */}
      <section id="safety" className={s.section}>
        <div className={`${s.safety} ${s.reveal}`}>
          <div className={s.safetyLogo}>
            <Image src="/assets/meta_logo.png" alt="Meta" width={96} height={96} />
          </div>
          <div>
            <span className={s.kicker}>Safe by design</span>
            <h2 className={s.h2}>Plays by Instagram&apos;s rules — so your account stays safe</h2>
            <ul className={s.checks}>
              <li><b>Official API only.</b> No scraping, no browser bots, no password sharing.</li>
              <li><b>You approve access.</b> Meta shows exactly what&apos;s requested; revoke it any time.</li>
              <li><b>Replies, not spam.</b> Only people who commented or messaged you get a DM, within Meta&apos;s messaging window.</li>
              <li><b>Your data, your call.</b> Disconnect and request deletion whenever you want.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* ── FAQ ─────────────────────────────────────────────────────────── */}
      <section id="faq" className={`${s.section} ${s.sectionAlt}`}>
        <div className={`${s.sectionHead} ${s.reveal}`}>
          <span className={s.kicker}>FAQ</span>
          <h2 className={s.h2}>Questions, answered</h2>
        </div>
        <div className={s.faq}>
          {FAQ.map((f, i) => (
            <div key={f.q} className={`${s.faqItem} ${openFaq === i ? s.faqOpen : ""}`}>
              <button className={s.faqQ} onClick={() => setOpenFaq(openFaq === i ? -1 : i)} aria-expanded={openFaq === i}>
                {f.q}
                <span className={s.faqIcon}>{openFaq === i ? "−" : "+"}</span>
              </button>
              <div className={s.faqA}><p>{f.a}</p></div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Final CTA ───────────────────────────────────────────────────── */}
      <section className={s.final}>
        <Image src="/assets/logo.png" alt="" width={180} height={180} className={s.finalLogo} />
        <h2>Your next customer is already in your comments.</h2>
        <p>Connect Instagram and launch your first auto-DM in a few minutes.</p>
        <Cta {...cta}>
          <GoogleIcon /> Get started free
        </Cta>
      </section>

      {/* ── Footer ──────────────────────────────────────────────────────── */}
      <footer className={s.footer}>
        <div className={s.brand}>
          <span className={s.brandMark}>
            <Image src="/assets/logo.png" alt="" width={32} height={32} />
          </span>
          <span className={s.brandName}>{BRAND}</span>
        </div>
        <div className={s.footLinks}>
          <Link href="/privacy-policy">Privacy Policy</Link>
          <Link href="/terms-of-service">Terms of Service</Link>
        </div>
        <div className={s.copy}>
          © {new Date().getFullYear()} {BRAND}. Instagram is a trademark of Meta Platforms, Inc. Claude is a trademark of Anthropic, PBC. Not affiliated with or endorsed by Meta or Anthropic.
        </div>
      </footer>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.85z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
    </svg>
  );
}

function Cta({ children, onLogin, signingIn }) {
  return (
    <button className={s.btnPrimary} onClick={onLogin} disabled={signingIn}>
      {signingIn ? "Signing in…" : children}
    </button>
  );
}
