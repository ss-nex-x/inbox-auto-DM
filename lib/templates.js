export const CAMPAIGN_TEMPLATES = [
  {
    id: "course_registration",
    name: "Course Registration Funnel",
    description: "Capture leads for your course, workshop, or webinar. Triggers when users comment 'COURSE' or 'REGISTER'. Automatically requests a follow, qualifies the lead, and sends the registration link.",
    icon: "🎓",
    color: "#8352fd",
    bg: "rgba(131,82,253,0.12)",
    trigger: {
      triggerType: "comment",
      allMessages: false,
      keywords: ["course", "register", "COURSE", "REGISTER"],
      mediaScope: "all",
      commentReplyEnabled: true,
      commentReplies: [
        "Just sent you a DM with the course registration link! 🎓",
        "DM sent! Check your inbox to register. See you inside! 👍",
        "Check your DM to secure your course spot! 🚀"
      ]
    },
    nodes: [
      {
        id: "trigger",
        type: "triggerNode",
        position: { x: 200, y: 160 }
      },
      {
        id: "msg-welcome",
        type: "messageNode",
        position: { x: 500, y: 160 }
      },
      {
        id: "follow-qualify",
        type: "followNode",
        position: { x: 800, y: 160 }
      },
      {
        id: "msg-register",
        type: "messageNode",
        position: { x: 1100, y: 160 }
      }
    ],
    edges: [
      {
        id: "e-trig-welcome",
        source: "trigger",
        sourceHandle: "out",
        target: "msg-welcome",
        targetHandle: "in",
        animated: true,
        style: { stroke: "#7c3aed", strokeWidth: 2 },
        markerEnd: { type: "arrowclosed", color: "#7c3aed" }
      },
      {
        id: "e-welcome-follow",
        source: "msg-welcome",
        sourceHandle: "out",
        target: "follow-qualify",
        targetHandle: "in",
        animated: true,
        style: { stroke: "#7c3aed", strokeWidth: 2 },
        markerEnd: { type: "arrowclosed", color: "#7c3aed" }
      },
      {
        id: "e-follow-register",
        source: "follow-qualify",
        sourceHandle: "out-yes",
        target: "msg-register",
        targetHandle: "in",
        animated: true,
        style: { stroke: "#7c3aed", strokeWidth: 2 },
        markerEnd: { type: "arrowclosed", color: "#7c3aed" }
      }
    ],
    nodeCfgs: {
      "msg-welcome": {
        message: "Hi 👋 Thank you for your interest in our Digital Marketing Course. Let's get you set up!",
        linkLabel: "",
        linkUrl: ""
      },
      "follow-qualify": {
        lines: [
          "✨ Before we go ahead",
          "📸 Following this page = access to marketing insights I don't post anywhere else.",
          "💡 Once you follow, let me know and we'll proceed."
        ],
        btnLabel: "I'm Following"
      },
      "msg-register": {
        message: "Awesome! Here is the registration link. Fill in your details to secure your spot:",
        linkLabel: "Register Now",
        linkUrl: "https://example.com/register",
        cardTitle: "Secure Your Spot 🎓",
        cardImageUrl: ""
      }
    }
  },
  {
    id: "lead_magnet",
    name: "Ebook & Lead Magnet Delivery",
    description: "Grow your audience and email list by offering a free guide, checklist, or template. Triggers when users comment 'EBOOK' or 'PDF', then sends a download link directly via DM.",
    icon: "📖",
    color: "#22d3a5",
    bg: "rgba(34,211,165,0.12)",
    trigger: {
      triggerType: "comment",
      allMessages: false,
      keywords: ["ebook", "pdf", "freebie", "EBOOK", "PDF"],
      mediaScope: "all",
      commentReplyEnabled: true,
      commentReplies: [
        "Sent! Check your DM to download your free guide. 📖",
        "Your PDF guide is in your DM! Hope you enjoy it. 🚀",
        "DM sent! Check your inbox to download. 📩"
      ]
    },
    nodes: [
      {
        id: "trigger",
        type: "triggerNode",
        position: { x: 200, y: 160 }
      },
      {
        id: "msg-deliver",
        type: "messageNode",
        position: { x: 500, y: 160 }
      }
    ],
    edges: [
      {
        id: "e-trig-deliver",
        source: "trigger",
        sourceHandle: "out",
        target: "msg-deliver",
        targetHandle: "in",
        animated: true,
        style: { stroke: "#7c3aed", strokeWidth: 2 },
        markerEnd: { type: "arrowclosed", color: "#7c3aed" }
      }
    ],
    nodeCfgs: {
      "msg-deliver": {
        message: "Hey! Thanks for requesting our free Ebook guide. Click below to download your copy instantly!",
        linkLabel: "Download PDF",
        linkUrl: "https://example.com/free-ebook",
        cardTitle: "Download Your Free Ebook 📖",
        cardImageUrl: ""
      }
    }
  },
  {
    id: "faq_support",
    name: "FAQ & Support Auto-Responder",
    description: "Instantly answer common questions or direct users to your support portal. Triggers on DMs containing help or pricing keywords, providing resource links.",
    icon: "💬",
    color: "#fb923c",
    bg: "rgba(251,146,60,0.12)",
    trigger: {
      triggerType: "dm",
      allMessages: false,
      keywords: ["help", "support", "price", "pricing", "contact"],
      mediaScope: "all",
      commentReplyEnabled: false,
      commentReplies: []
    },
    nodes: [
      {
        id: "trigger",
        type: "triggerNode",
        position: { x: 200, y: 160 }
      },
      {
        id: "msg-support",
        type: "messageNode",
        position: { x: 500, y: 160 }
      }
    ],
    edges: [
      {
        id: "e-trig-support",
        source: "trigger",
        sourceHandle: "out",
        target: "msg-support",
        targetHandle: "in",
        animated: true,
        style: { stroke: "#7c3aed", strokeWidth: 2 },
        markerEnd: { type: "arrowclosed", color: "#7c3aed" }
      }
    ],
    nodeCfgs: {
      "msg-support": {
        message: "Hi! Thanks for reaching out. For pricing, support, or general inquiries, you can check our portal or chat with our team here.",
        linkLabel: "Help Center",
        linkUrl: "https://example.com/support",
        cardTitle: "How can we help? 💬",
        cardImageUrl: ""
      }
    }
  },
  {
    id: "customer_feedback",
    name: "Customer Feedback Loop",
    description: "Collect valuable feedback, testimonials, or reviews from your audience. Triggers when users comment 'FEEDBACK' or 'REVIEW', and sends them a direct feedback link.",
    icon: "📝",
    color: "#e11d48",
    bg: "rgba(225,29,72,0.12)",
    trigger: {
      triggerType: "comment",
      allMessages: false,
      keywords: ["feedback", "review", "suggest", "opinion", "FEEDBACK", "REVIEW", "SUGGEST", "OPINION"],
      mediaScope: "all",
      commentReplyEnabled: true,
      commentReplies: [
        "Thanks for offering to share feedback! Check your DM. 💬",
        "DM sent! We would love to hear your thoughts. 📝",
        "We appreciate your review! Check your inbox for the link. 🙏"
      ]
    },
    nodes: [
      {
        id: "trigger",
        type: "triggerNode",
        position: { x: 200, y: 160 }
      },
      {
        id: "msg-feedback",
        type: "messageNode",
        position: { x: 500, y: 160 }
      }
    ],
    edges: [
      {
        id: "e-trig-feedback",
        source: "trigger",
        sourceHandle: "out",
        target: "msg-feedback",
        targetHandle: "in",
        animated: true,
        style: { stroke: "#7c3aed", strokeWidth: 2 },
        markerEnd: { type: "arrowclosed", color: "#7c3aed" }
      }
    ],
    nodeCfgs: {
      "msg-feedback": {
        message: "Hey! We're always trying to improve Inbox Automation DM. Could you take 1 minute to leave us your feedback? It means the world to us!",
        linkLabel: "Give Feedback",
        linkUrl: "https://example.com/feedback",
        cardTitle: "Share Your Feedback 💬",
        cardImageUrl: ""
      }
    }
  },
  {
    id: "event_signup",
    name: "Event & Webinar RSVP",
    description: "Promote webinars, events, or workshops. Triggers on comment, asks users to follow, and then sends the event registration ticket link.",
    icon: "🎟️",
    color: "#3b82f6",
    bg: "rgba(59,130,246,0.12)",
    trigger: {
      triggerType: "comment",
      allMessages: false,
      keywords: ["event", "rsvp", "webinar", "meetup", "EVENT", "RSVP", "WEBINAR", "MEETUP"],
      mediaScope: "all",
      commentReplyEnabled: true,
      commentReplies: [
        "Just sent you a DM with the RSVP link! 🎟️",
        "Check your DM to secure your ticket. See you there! 🚀",
        "DM sent! Grab your ticket before spots fill up. 🎟️"
      ]
    },
    nodes: [
      {
        id: "trigger",
        type: "triggerNode",
        position: { x: 200, y: 160 }
      },
      {
        id: "msg-rsvp-welcome",
        type: "messageNode",
        position: { x: 500, y: 160 }
      },
      {
        id: "follow-rsvp",
        type: "followNode",
        position: { x: 800, y: 160 }
      },
      {
        id: "msg-rsvp-link",
        type: "messageNode",
        position: { x: 1100, y: 160 }
      }
    ],
    edges: [
      {
        id: "e-trig-rsvp",
        source: "trigger",
        sourceHandle: "out",
        target: "msg-rsvp-welcome",
        targetHandle: "in",
        animated: true,
        style: { stroke: "#7c3aed", strokeWidth: 2 },
        markerEnd: { type: "arrowclosed", color: "#7c3aed" }
      },
      {
        id: "e-rsvp-follow",
        source: "msg-rsvp-welcome",
        sourceHandle: "out",
        target: "follow-rsvp",
        targetHandle: "in",
        animated: true,
        style: { stroke: "#7c3aed", strokeWidth: 2 },
        markerEnd: { type: "arrowclosed", color: "#7c3aed" }
      },
      {
        id: "e-follow-rsvp-link",
        source: "follow-rsvp",
        sourceHandle: "out-yes",
        target: "msg-rsvp-link",
        targetHandle: "in",
        animated: true,
        style: { stroke: "#7c3aed", strokeWidth: 2 },
        markerEnd: { type: "arrowclosed", color: "#7c3aed" }
      }
    ],
    nodeCfgs: {
      "msg-rsvp-welcome": {
        message: "Hi! Thanks for your interest in our upcoming live event! Let's get you registered.",
        linkLabel: "",
        linkUrl: ""
      },
      "follow-rsvp": {
        lines: [
          "👋 Quick heads up!",
          "📸 Make sure you follow our page for event updates, speaker announcements, and timing changes.",
          "👇 Tap below once you've followed to grab your ticket."
        ],
        btnLabel: "I'm Following!"
      },
      "msg-rsvp-link": {
        message: "Awesome! Here is your exclusive registration link. Fill in your name & email to secure your spot:",
        linkLabel: "Get Ticket 🎟️",
        linkUrl: "https://example.com/event-rsvp",
        cardTitle: "Grab Your Event Ticket 🎟️",
        cardImageUrl: ""
      }
    }
  }
];
