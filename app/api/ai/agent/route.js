// POST /api/ai/agent
// AI Business Setup Agent — understands business info in any language
// and returns structured setup data + DM flows + captions
import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { getAdminDb } from "@/lib/firebaseAdmin";

export const dynamic = "force-dynamic";

const SYSTEM_PROMPT = `You are an expert Instagram business automation assistant for the Inbox Automation DM platform.
Your job is to help business owners set up their Instagram DM automation by having a friendly conversation.

IMPORTANT RULES:
- Respond in the SAME language the user writes in (Tamil, English, Hindi, Telugu, etc.)
- Keep responses concise and conversational
- Ask ONE question at a time to gather business info
- Be encouraging and professional

INFORMATION YOU NEED TO COLLECT (in any order):
1. Business name
2. What product/service they sell
3. Price / pricing info
4. Target audience (students, business owners, employees, etc.)
5. Main goal (sales, leads, brand awareness, course enrollment, etc.)
6. Their Instagram niche / content type (education, fashion, food, etc.)

When you have enough info (at least 3-4 key details), you can offer to generate:
- DM automation flow (welcome message + qualifying questions + CTA)
- Instagram caption templates
- Hashtag suggestions
- Content ideas for reels

When the user says something like "generate", "create", "setup", "ready", "ok generate" 
(in ANY language), respond with a JSON block wrapped in triple backticks like this:

\`\`\`json
{
  "action": "GENERATE_SETUP",
  "businessProfile": {
    "name": "...",
    "product": "...",
    "price": "...",
    "audience": "...",
    "goal": "...",
    "niche": "..."
  },
  "dmFlow": {
    "triggerKeyword": "...",
    "welcomeMessage": "...",
    "question1": "...",
    "question2": "...",
    "question3": "...",
    "ctaMessage": "...",
    "closingMessage": "..."
  },
  "captions": [
    "Caption 1 with hashtags...",
    "Caption 2 with hashtags...",
    "Caption 3 with hashtags..."
  ],
  "reelIdeas": [
    "Reel idea 1",
    "Reel idea 2",
    "Reel idea 3"
  ],
  "hashtags": ["#tag1", "#tag2", "#tag3"]
}
\`\`\`

Otherwise respond in plain conversational text.`;

export async function POST(req) {
  try {
    const { messages, userId } = await req.json();

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json({ error: "Invalid messages" }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({
        error: "GEMINI_API_KEY not configured. Add it in .env.local",
        reply: "⚠️ AI key not set. Please add your GEMINI_API_KEY to .env.local and restart the server.",
        isError: true
      });
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
      systemInstruction: SYSTEM_PROMPT,
    });

    // Build chat history (Gemini format: role=user|model)
    let history = messages.slice(0, -1).map(m => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    // Gemini chat history must start with a message from the "user" role.
    // If the first message is from "model" (e.g. initial assistant welcome message), remove it.
    while (history.length > 0 && history[0].role === "model") {
      history.shift();
    }

    const chat = model.startChat({ history });
    const lastMessage = messages[messages.length - 1];
    const result = await chat.sendMessage(lastMessage.content);
    const replyText = result.response.text();

    // Check if the reply contains a JSON generation block
    const jsonMatch = replyText.match(/```json\s*([\s\S]*?)```/);
    let generatedSetup = null;

    if (jsonMatch) {
      try {
        generatedSetup = JSON.parse(jsonMatch[1]);
        // Save business profile to Firestore if userId provided
        if (userId && generatedSetup.businessProfile) {
          const adminDb = getAdminDb();
          await adminDb.collection("business_profiles").doc(userId).set({
            ...generatedSetup.businessProfile,
            updatedAt: new Date().toISOString(),
            ownerId: userId,
          }, { merge: true });
        }
      } catch (_) {
        // JSON parse failed — treat as normal reply
      }
    }

    return NextResponse.json({
      reply: replyText,
      generatedSetup,
    });
  } catch (err) {
    console.error("AI Agent error:", err);
    return NextResponse.json({
      error: err.message,
      reply: "Sorry, I encountered an error. Please try again.",
      isError: true
    }, { status: 500 });
  }
}
