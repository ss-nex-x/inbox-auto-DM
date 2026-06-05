// lib/kbAgent.js
// Knowledge Base Agent — Fuse.js fuzzy search + Gemini reply generator
// Used by the webhook when no campaign matches a DM

import Fuse from "fuse.js";
import { GoogleGenerativeAI } from "@google/generative-ai";

/**
 * Search the knowledge base with Fuse.js fuzzy matching.
 * Returns top N matches with their answers.
 */
export function searchKnowledgeBase(entries, userMessage, topN = 3) {
  if (!entries || entries.length === 0) return [];

  // Build a searchable list — combine question + keywords into a single search field
  const searchable = entries.map(e => ({
    ...e,
    _searchText: [
      e.question || "",
      ...(Array.isArray(e.keywords) ? e.keywords : []),
    ].join(" "),
  }));

  const fuse = new Fuse(searchable, {
    keys: ["_searchText"],
    threshold: 0.45,        // 0 = exact, 1 = match anything — 0.45 is good balance
    includeScore: true,
    minMatchCharLength: 2,
  });

  const results = fuse.search(userMessage);
  return results
    .slice(0, topN)
    .map(r => ({
      question: r.item.question,
      answer: r.item.answer,
      score: r.score,
    }));
}

/**
 * Generate a natural reply using Gemini, grounded on the KB matches.
 * Falls back to the best matching answer if Gemini is not available.
 */
export async function generateKBReply({ userMessage, matches, businessName, language }) {
  const apiKey = process.env.GEMINI_API_KEY;

  // No Gemini key → return best match answer directly
  if (!apiKey || matches.length === 0) {
    return matches[0]?.answer || null;
  }

  const context = matches
    .map((m, i) => `[${i + 1}] Q: ${m.question}\n    A: ${m.answer}`)
    .join("\n\n");

  const prompt = `You are a friendly Instagram customer support agent for "${businessName || "this business"}".

A customer sent this message: "${userMessage}"

Based on your knowledge base, here are the relevant answers:
${context}

Instructions:
- Reply in the SAME language as the customer's message (detect it automatically)
- Keep reply SHORT and conversational (2-4 sentences max)
- Sound human and friendly, not robotic
- If you can answer from the context, do so directly
- Add a relevant emoji at the start
- Do NOT mention "knowledge base" or "AI" — just reply naturally

Generate the reply now:`;

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    const result = await model.generateContent(prompt);
    return result.response.text().trim();
  } catch (err) {
    console.error("[KB Agent] Gemini error:", err.message);
    // Fallback to direct answer
    return matches[0]?.answer || null;
  }
}
