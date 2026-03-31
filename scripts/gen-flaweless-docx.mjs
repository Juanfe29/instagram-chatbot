import {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  WidthType, BorderStyle, AlignmentType, ShadingType, convertInchesToTwip,
  TableLayoutType, VerticalAlign
} from "docx";
import fs from "fs";

// ── Palette ──────────────────────────────────────────────────────────────────
const C = {
  gold:       "C9A96E",
  dark:       "1C1C1C",
  gray:       "888888",
  lightGray:  "AAAAAA",
  cardBg:     "FDFBF8",
  cardBorder: "EDE8E0",
  accentBg:   "FDF8F2",
  accentBdr:  "D4B896",
  calloutBg:  "FDF5E8",
  calloutBdr: "E8D5B0",
  reqColor:   "C9732A",
  optColor:   "3A8C4A",
  answerLine: "D4C9B8",
  white:      "FFFFFF",
  none:       "FFFFFF",
};

const noBorder = { style: BorderStyle.NONE, size: 0, color: C.none };
const noBorders = { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder };

// ── Font helpers ──────────────────────────────────────────────────────────────
const t = (text, opts = {}) => new TextRun({
  text,
  font: opts.serif ? "Georgia" : "Helvetica Neue",
  size: opts.size ?? 20,
  bold: opts.bold ?? false,
  italics: opts.italic ?? false,
  color: opts.color ?? C.dark,
  characterSpacing: opts.spacing ?? 0,
});

const p = (runs, opts = {}) => new Paragraph({
  alignment: opts.align ?? AlignmentType.LEFT,
  spacing: { before: opts.before ?? 0, after: opts.after ?? 0, line: opts.line ?? 276 },
  border: opts.border ?? undefined,
  indent: opts.indent ? { left: opts.indent } : undefined,
  children: Array.isArray(runs) ? runs : [runs],
});

const sp = (pt = 1) => p(t(""), { before: 0, after: pt * 60 });

// ── Gold rule (full-width table with top border) ──────────────────────────────
const goldRule = () => new Table({
  width: { size: 100, type: WidthType.PERCENTAGE },
  layout: TableLayoutType.FIXED,
  borders: { ...noBorders, top: { style: BorderStyle.SINGLE, size: 8, color: C.gold } },
  rows: [new TableRow({ children: [new TableCell({
    borders: noBorders,
    children: [p(t(""), { before: 0, after: 0 })],
  })]})]
});

const thinRule = (color = C.cardBorder) => new Table({
  width: { size: 100, type: WidthType.PERCENTAGE },
  layout: TableLayoutType.FIXED,
  borders: { ...noBorders, top: { style: BorderStyle.SINGLE, size: 4, color } },
  rows: [new TableRow({ children: [new TableCell({
    borders: noBorders,
    children: [p(t(""), { before: 0, after: 0 })],
  })]})]
});

// ── Section header ────────────────────────────────────────────────────────────
const sectionHeader = (num, title, subtitle = "") => [
  sp(2),
  new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: { ...noBorders, bottom: { style: BorderStyle.SINGLE, size: 6, color: C.gold } },
    rows: [new TableRow({ children: [new TableCell({
      borders: noBorders,
      children: [p([
        t(num + "  ", { serif: true, size: 28, color: C.gold }),
        t(title.toUpperCase(), { size: 20, bold: true, color: C.dark, spacing: 30 }),
        subtitle ? t("   " + subtitle, { size: 18, italic: true, color: C.gray }) : t(""),
      ], { before: 60, after: 60 })],
    })]})]
  }),
  sp(1),
];

// ── Callout box ───────────────────────────────────────────────────────────────
const callout = (text) => new Table({
  width: { size: 100, type: WidthType.PERCENTAGE },
  layout: TableLayoutType.FIXED,
  margins: { top: 0, bottom: 0, left: 0, right: 0 },
  rows: [new TableRow({ children: [
    // Gold left stripe
    new TableCell({
      width: { size: convertInchesToTwip(0.08), type: WidthType.DXA },
      shading: { type: ShadingType.CLEAR, fill: C.gold },
      borders: noBorders,
      children: [p(t(""), { before: 0, after: 0 })],
    }),
    // Content
    new TableCell({
      shading: { type: ShadingType.CLEAR, fill: C.calloutBg },
      borders: {
        top:    { style: BorderStyle.SINGLE, size: 4, color: C.calloutBdr },
        bottom: { style: BorderStyle.SINGLE, size: 4, color: C.calloutBdr },
        left:   noBorder,
        right:  { style: BorderStyle.SINGLE, size: 4, color: C.calloutBdr },
      },
      margins: { top: 80, bottom: 80, left: 140, right: 120 },
      children: [p(t(text, { size: 18, italic: true, color: "5A4A2A" }), { before: 60, after: 60 })],
    }),
  ]})]
});

// ── Question card (single full-width) ─────────────────────────────────────────
const makeCard = (children, accent = false) => new Table({
  width: { size: 100, type: WidthType.PERCENTAGE },
  layout: TableLayoutType.FIXED,
  rows: [new TableRow({ children: [new TableCell({
    shading: { type: ShadingType.CLEAR, fill: accent ? C.accentBg : C.cardBg },
    borders: {
      top:    { style: BorderStyle.SINGLE, size: 4, color: accent ? C.accentBdr : C.cardBorder },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: accent ? C.accentBdr : C.cardBorder },
      left:   { style: BorderStyle.SINGLE, size: 4, color: accent ? C.accentBdr : C.cardBorder },
      right:  { style: BorderStyle.SINGLE, size: 4, color: accent ? C.accentBdr : C.cardBorder },
    },
    margins: { top: 100, bottom: 100, left: 140, right: 140 },
    children,
  })]})]
});

// ── Two-column card row ────────────────────────────────────────────────────────
const twoColCards = (leftChildren, rightChildren) => new Table({
  width: { size: 100, type: WidthType.PERCENTAGE },
  layout: TableLayoutType.FIXED,
  rows: [new TableRow({ children: [
    new TableCell({
      width: { size: 49, type: WidthType.PERCENTAGE },
      shading: { type: ShadingType.CLEAR, fill: C.cardBg },
      borders: {
        top:    { style: BorderStyle.SINGLE, size: 4, color: C.cardBorder },
        bottom: { style: BorderStyle.SINGLE, size: 4, color: C.cardBorder },
        left:   { style: BorderStyle.SINGLE, size: 4, color: C.cardBorder },
        right:  { style: BorderStyle.SINGLE, size: 4, color: C.cardBorder },
      },
      margins: { top: 100, bottom: 100, left: 140, right: 120 },
      children: leftChildren,
    }),
    // spacer column
    new TableCell({
      width: { size: 2, type: WidthType.PERCENTAGE },
      borders: noBorders,
      children: [p(t(""))],
    }),
    new TableCell({
      width: { size: 49, type: WidthType.PERCENTAGE },
      shading: { type: ShadingType.CLEAR, fill: C.cardBg },
      borders: {
        top:    { style: BorderStyle.SINGLE, size: 4, color: C.cardBorder },
        bottom: { style: BorderStyle.SINGLE, size: 4, color: C.cardBorder },
        left:   { style: BorderStyle.SINGLE, size: 4, color: C.cardBorder },
        right:  { style: BorderStyle.SINGLE, size: 4, color: C.cardBorder },
      },
      margins: { top: 100, bottom: 100, left: 140, right: 120 },
      children: rightChildren,
    }),
  ]})]
});

// ── Card content helpers ───────────────────────────────────────────────────────
const cardLabel = (text, required = true) => p([
  t(text.toUpperCase(), { size: 17, bold: true, color: C.gold, spacing: 20 }),
  t("  " + (required ? "★ Required" : "Optional"), { size: 15, italic: true, color: required ? C.reqColor : C.optColor }),
], { before: 0, after: 40 });

const cardQuestion = (text) => p(t(text, { size: 20, color: "2A2A2A" }), { before: 0, after: 40 });

const cardHint = (text) => p(t(text, { size: 17, italic: true, color: C.lightGray }), { before: 0, after: 60 });

// Answer lines inside a card (bottom-border style)
const answerLine = () => new Table({
  width: { size: 100, type: WidthType.PERCENTAGE },
  layout: TableLayoutType.FIXED,
  rows: [new TableRow({ children: [new TableCell({
    borders: { ...noBorders, bottom: { style: BorderStyle.SINGLE, size: 4, color: C.answerLine } },
    children: [p(t(""), { before: 0, after: 80 })],
  })]})]
});

const answerBox = (rows = 2) => {
  const children = [];
  for (let i = 0; i < rows; i++) children.push(p(t(""), { before: 0, after: 0 }));
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [new TableRow({ children: [new TableCell({
      borders: {
        top:    { style: BorderStyle.SINGLE, size: 4, color: C.answerLine },
        bottom: { style: BorderStyle.SINGLE, size: 4, color: C.answerLine },
        left:   { style: BorderStyle.SINGLE, size: 4, color: C.answerLine },
        right:  { style: BorderStyle.SINGLE, size: 4, color: C.answerLine },
      },
      margins: { top: 60, bottom: 60, left: 80, right: 80 },
      children,
    })]})]
  });
};

// checkbox / radio items inside cards
const chk = (text) => p([
  t("☐  ", { size: 20, color: C.gold }),
  t(text,  { size: 20, color: C.dark }),
], { before: 40, after: 0 });

const radio = (text) => p([
  t("○  ", { size: 20, color: C.gold }),
  t(text,  { size: 20, color: C.dark }),
], { before: 40, after: 0 });

// Helper: wrap children in card + spacer
const card = (children, accent = false) => [makeCard(children, accent), sp(1)];
const two  = (l, r) => [twoColCards(l, r), sp(1)];

// ═════════════════════════════════════════════════════════════════════════════
// DOCUMENT
// ═════════════════════════════════════════════════════════════════════════════
const doc = new Document({
  styles: {
    default: {
      document: {
        run: { font: "Helvetica Neue", size: 20, color: C.dark },
      },
    },
  },
  sections: [{
    properties: {
      page: {
        margin: {
          top:    convertInchesToTwip(0.9),
          bottom: convertInchesToTwip(0.9),
          left:   convertInchesToTwip(1.0),
          right:  convertInchesToTwip(1.0),
        }
      }
    },
    children: [

      // ── HEADER ───────────────────────────────────────────────────────────
      p(t("AI CHATBOT — CLIENT ONBOARDING", { size: 17, bold: true, color: C.gold, spacing: 50 }), { before: 0, after: 60 }),

      // Header: title left, contact right
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        layout: TableLayoutType.FIXED,
        rows: [new TableRow({ children: [
          new TableCell({
            borders: noBorders,
            children: [
              p([ t("Client ", { serif: true, size: 52, color: C.dark }), t("Questionnaire", { serif: true, size: 52, italic: true, color: C.gold }) ], { before: 0, after: 80 }),
              p(t("Flaweless Studio + Shop  ·  Luxury Events & Private Dining  ·  New York City", { size: 19, color: C.gray }), { before: 0, after: 40 }),
            ],
          }),
          // spacer
          new TableCell({ width: { size: convertInchesToTwip(0.3), type: WidthType.DXA }, borders: { ...noBorders, left: { style: BorderStyle.SINGLE, size: 4, color: "E8E0D5" } }, children: [p(t(""))] }),
          new TableCell({
            width: { size: convertInchesToTwip(2.0), type: WidthType.DXA },
            borders: noBorders,
            verticalAlign: VerticalAlign.TOP,
            margins: { left: 180 },
            children: [
              p(t("Flaweless", { size: 20, bold: true, color: C.dark }), { align: AlignmentType.RIGHT, before: 0, after: 40 }),
              p(t("12 White Street, Tribeca", { size: 18, color: C.gray }), { align: AlignmentType.RIGHT, before: 0, after: 0 }),
              p(t("New York, NY 10013", { size: 18, color: C.gray }), { align: AlignmentType.RIGHT, before: 0, after: 0 }),
              p(t("info@flaweless.com", { size: 18, color: C.gray }), { align: AlignmentType.RIGHT, before: 0, after: 0 }),
              p(t("+1 (917) 426-1025", { size: 18, color: C.gray }), { align: AlignmentType.RIGHT, before: 0, after: 0 }),
            ],
          }),
        ]})],
      }),

      sp(1),
      goldRule(),
      sp(1),

      // Intro
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        layout: TableLayoutType.FIXED,
        rows: [new TableRow({ children: [
          new TableCell({
            width: { size: convertInchesToTwip(0.08), type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, fill: C.gold },
            borders: noBorders,
            children: [p(t(""))],
          }),
          new TableCell({
            borders: noBorders,
            margins: { left: 160 },
            children: [p([
              t("This questionnaire allows us to configure an ", { size: 20, color: "444444" }),
              t("AI concierge", { size: 20, bold: true, color: C.dark }),
              t(" for your Instagram DMs — one that speaks in Flaweless's voice, qualifies inquiries, shares the right information, and escalates conversations to you at the right moment. Please be as detailed as possible.", { size: 20, color: "444444" }),
            ], { before: 60, after: 60 })],
          }),
        ]})],
      }),

      // ═══════════════════════════════════════════════════════════════
      // SECTION 1 — BUSINESS ESSENTIALS
      // ═══════════════════════════════════════════════════════════════
      ...sectionHeader("01", "Business Essentials", "— What the AI always knows"),

      ...two(
        [
          cardLabel("Official brand name", true),
          cardQuestion("How it should appear in all responses"),
          answerLine(),
        ],
        [
          cardLabel("Instagram handle", true),
          cardQuestion("The account that will receive DMs"),
          cardHint("Current: @flawelesslife — confirm or update"),
          answerLine(),
        ]
      ),

      ...card([
        cardLabel("Brand elevator pitch", true),
        cardQuestion("How would you describe Flaweless in 2–3 sentences to someone who has never heard of it? This becomes the AI's core identity."),
        answerBox(3),
      ]),

      ...two(
        [
          cardLabel("Founder / Public face", true),
          cardQuestion("Name and role for the AI to reference"),
          cardHint("e.g., Christine Cole, Founder, Chef & Sommelier"),
          answerLine(),
        ],
        [
          cardLabel("Locations / Venues", true),
          cardQuestion("All venues the AI should reference"),
          cardHint("e.g., Tribeca Loft Studio, SoHo Rooftop, client-hosted"),
          answerBox(2),
        ]
      ),

      ...two(
        [
          cardLabel("Operating / Contact hours", true),
          cardQuestion("When should customers expect responses?"),
          cardHint("Current website: Mon–Fri 10AM–6PM — confirm?"),
          answerBox(2),
        ],
        [
          cardLabel("Key links to share", false),
          cardQuestion("URLs the AI should reference"),
          cardHint("e.g., shop.flaweless.com, booking form, Substack"),
          answerBox(2),
        ]
      ),

      ...card([
        cardLabel("Press / Credibility points", false),
        cardQuestion("Which media features should the AI reference for high-value inquiries?"),
        cardHint("e.g., As featured in NYT, Robb Report, Town & Country, Departures"),
        answerBox(2),
      ]),

      // ═══════════════════════════════════════════════════════════════
      // SECTION 2 — SERVICES & EXPERIENCES
      // ═══════════════════════════════════════════════════════════════
      ...sectionHeader("02", "Services & Experiences", "— What you offer and how to present it"),

      callout("Why this matters: Customers will ask 'what do you do?' in many ways. Define each offering precisely so the AI can pitch the right service — and never overpromise or confuse your tiers."),
      sp(1),

      ...card([
        cardLabel("Services offered — check all that apply", true),
        sp(0.5),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          layout: TableLayoutType.FIXED,
          borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder, insideH: noBorder, insideV: noBorder },
          rows: [
            new TableRow({ children: [
              new TableCell({ borders: noBorders, children: [chk("Supper Club Experiences (ticketed)")] }),
              new TableCell({ borders: noBorders, children: [chk("Private Chef Dinners (in-home)")] }),
            ]}),
            new TableRow({ children: [
              new TableCell({ borders: noBorders, children: [chk("Private Event Hosting at Studio")] }),
              new TableCell({ borders: noBorders, children: [chk("Corporate Off-Sites & Retreats")] }),
            ]}),
            new TableRow({ children: [
              new TableCell({ borders: noBorders, children: [chk("Weddings & Custom Celebrations")] }),
              new TableCell({ borders: noBorders, children: [chk("Happy Hours & Cocktail Events")] }),
            ]}),
            new TableRow({ children: [
              new TableCell({ borders: noBorders, children: [chk("Hospitality / Entertaining Consulting")] }),
              new TableCell({ borders: noBorders, children: [chk("Retail Shop (hostess gifts)")] }),
            ]}),
            new TableRow({ children: [
              new TableCell({ borders: noBorders, children: [chk("Catering for External Venues")] }),
              new TableCell({ borders: noBorders, children: [chk("Culinary / Entertaining Classes")] }),
            ]}),
          ]
        }),
        sp(0.5),
        cardHint("Other services not listed:"),
        answerBox(2),
      ]),

      ...card([
        cardLabel("Supper Club details", true),
        cardQuestion("Describe 'The Entertainer' and any other series: format, guest count, price, frequency, and how people get tickets."),
        cardHint("Website states $160+/person for 8–14 guests — please confirm and expand."),
        answerBox(4),
      ], true),

      ...card([
        cardLabel("Private event offering — what's included", true),
        cardQuestion("For a privately booked event (corporate or personal), what is typically included and what is the standard capacity / price range?"),
        answerBox(4),
      ]),

      ...two(
        [
          cardLabel("Min / Max guest count", true),
          cardHint("e.g., 'Minimum 8 guests, maximum 40'"),
          answerBox(2),
        ],
        [
          cardLabel("Lead time required", true),
          cardHint("e.g., 'At least 3 weeks for private events'"),
          answerBox(2),
        ]
      ),

      ...card([
        cardLabel("Pricing structure", true),
        cardQuestion("Describe your pricing model. Should the AI share prices, ranges, or direct customers to a consultation?"),
        answerBox(4),
      ]),

      ...two(
        [
          cardLabel("What's NOT included / exclusions", false),
          cardQuestion("Anything you don't offer that customers often ask about"),
          answerBox(2),
        ],
        [
          cardLabel("Add-ons / customization options", false),
          cardQuestion("Florals, photography, music, wine pairings, etc."),
          answerBox(2),
        ]
      ),

      // ═══════════════════════════════════════════════════════════════
      // SECTION 3 — BOOKING & INQUIRY PROCESS
      // ═══════════════════════════════════════════════════════════════
      ...sectionHeader("03", "Booking & Inquiry Process", "— How prospects become clients"),

      ...card([
        cardLabel("Inquiry flow", true),
        cardQuestion("Walk us through the exact steps from first DM to confirmed booking. The AI will guide customers through this process."),
        answerBox(4),
      ]),

      ...card([
        cardLabel("Information needed before providing a proposal", true),
        cardQuestion("What does a customer need to share before you can quote them?"),
        cardHint("e.g., event date, guest count, type of occasion, venue, budget range"),
        answerBox(3),
      ]),

      ...two(
        [
          cardLabel("Booking / deposit policy", true),
          cardHint("e.g., '50% deposit to hold date; remainder due 1 week before'"),
          answerBox(2),
        ],
        [
          cardLabel("Cancellation & refund policy", true),
          answerBox(2),
        ]
      ),

      ...card([
        cardLabel("Preferred contact method for consultation", true),
        cardQuestion("Once a lead is qualified, how should they book a consultation?"),
        sp(0.3),
        radio("Phone call"),
        radio("Email"),
        radio("Online form / booking link"),
        radio("DM continues"),
        radio("Calendly / scheduling link"),
        radio("Other: _______________________________"),
      ]),

      // ═══════════════════════════════════════════════════════════════
      // SECTION 4 — AGENT VOICE & PERSONALITY
      // ═══════════════════════════════════════════════════════════════
      ...sectionHeader("04", "Agent Voice & Personality", "— How your AI concierge sounds"),

      ...card([
        cardLabel("Concierge name", true),
        cardQuestion("What should the AI introduce itself as?"),
        cardHint("e.g., 'Hi, I'm Cleo from Flaweless' or 'You've reached the Flaweless concierge'"),
        answerLine(),
      ]),

      ...card([
        cardLabel("Tone of voice — select one or describe your own", true),
        sp(0.3),
        radio("Warm & Elevated"),
        radio("Sophisticated & Poised"),
        radio("Inviting & Conversational"),
        radio("Bold & Confident"),
        radio("Gracious & Detail-Oriented"),
        sp(0.5),
        cardHint("Describe in your own words (optional):"),
        answerBox(2),
      ]),

      ...two(
        [
          cardLabel("Three brand words", true),
          cardHint("e.g., Refined · Warm · Intentional"),
          answerLine(),
          sp(0.5),
          cardLabel("Emoji usage", true),
          radio("Never — keep it clean"),
          radio("Sparingly (1 max)"),
          radio("Tastefully (2–3)"),
        ],
        [
          cardLabel("Response language", true),
          radio("English only"),
          radio("Match customer's language"),
          radio("English + French"),
          radio("Other: ___________________"),
          sp(0.5),
          cardLabel("Response length", true),
          radio("Brief (1–2 sentences)"),
          radio("Moderate (3–5 sentences)"),
          radio("Full & detailed"),
          radio("Depends on the question"),
        ]
      ),

      ...card([
        cardLabel("Signature opening / welcome message", false),
        cardQuestion("Write the exact greeting you'd like the AI to use for new DMs"),
        answerBox(3),
      ]),

      ...card([
        cardLabel("Phrases / words to strictly avoid", true),
        cardHint("e.g., 'Never say affordable', 'Avoid ASAP', 'Don't promise same-week availability'"),
        answerBox(3),
      ]),

      // ═══════════════════════════════════════════════════════════════
      // SECTION 5 — FAQs
      // ═══════════════════════════════════════════════════════════════
      ...sectionHeader("05", "Frequently Asked Questions", "— Train the AI with real answers"),

      callout("These become the AI's knowledge base. Answer every question you regularly receive in DMs. The more specific you are, the less often you'll need to intervene manually."),
      sp(1),

      ...card([
        cardLabel("What types of events do you host / cater?", true),
        answerBox(2),
      ]),
      ...card([
        cardLabel("Can you come to my venue / home, or does it have to be at your space?", true),
        answerBox(2),
      ]),
      ...card([
        cardLabel("Do you accommodate dietary restrictions (vegan, gluten-free, allergies)?", true),
        answerBox(2),
      ]),
      ...card([
        cardLabel("What does the menu look like — is it fixed or customizable?", true),
        answerBox(2),
      ]),
      ...card([
        cardLabel("Do you handle florals, décor, and music, or just food & beverage?", true),
        answerBox(2),
      ]),
      ...card([
        cardLabel("Is Christine Cole personally present at every event?", true),
        answerBox(2),
      ]),
      ...card([
        cardLabel("Do you ship or deliver items from the shop?", true),
        answerBox(2),
      ]),
      ...card([
        cardLabel("What is the next available supper club date and how do I get tickets?", true),
        answerBox(2),
      ]),
      ...card([
        cardLabel("Do you work with corporate budgets / can you issue invoices?", true),
        answerBox(2),
      ]),
      ...card([
        cardLabel("Do you have a waitlist or membership for returning guests?", true),
        answerBox(2),
      ]),
      ...card([
        cardLabel("What makes Flaweless different from a regular caterer or event planner?", true),
        answerBox(2),
      ]),
      ...card([
        cardLabel("Other common questions your DMs receive", false),
        answerBox(4),
      ]),

      // ═══════════════════════════════════════════════════════════════
      // SECTION 6 — HUMAN HANDOFF
      // ═══════════════════════════════════════════════════════════════
      ...sectionHeader("06", "Human Handoff", "— When Christine / your team takes over"),

      ...card([
        cardLabel("Escalation triggers — check all that apply", true),
        sp(0.3),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          layout: TableLayoutType.FIXED,
          borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder, insideH: noBorder, insideV: noBorder },
          rows: [
            new TableRow({ children: [
              new TableCell({ borders: noBorders, children: [chk("High-value inquiry (large corporate event)")] }),
              new TableCell({ borders: noBorders, children: [chk("Media, press, or partnership inquiry")] }),
            ]}),
            new TableRow({ children: [
              new TableCell({ borders: noBorders, children: [chk("Wedding inquiry")] }),
              new TableCell({ borders: noBorders, children: [chk("Custom multi-day experience request")] }),
            ]}),
            new TableRow({ children: [
              new TableCell({ borders: noBorders, children: [chk("Guest complaint or bad experience")] }),
              new TableCell({ borders: noBorders, children: [chk("Refund or dispute")] }),
            ]}),
            new TableRow({ children: [
              new TableCell({ borders: noBorders, children: [chk("VIP or celebrity client")] }),
              new TableCell({ borders: noBorders, children: [chk("AI cannot answer after 2 attempts")] }),
            ]}),
            new TableRow({ children: [
              new TableCell({ borders: noBorders, children: [chk("Customer explicitly requests Christine")] }),
              new TableCell({ borders: noBorders, children: [chk("International inquiry")] }),
            ]}),
          ]
        }),
        sp(0.5),
        cardHint("Other escalation situations:"),
        answerBox(2),
      ]),

      ...two(
        [
          cardLabel("Handoff message", true),
          cardHint("e.g., 'I'll pass this along to Christine — she'll personally be in touch shortly.'"),
          answerBox(2),
        ],
        [
          cardLabel("Expected human response time", true),
          cardHint("e.g., 'Within 24 business hours'"),
          answerLine(),
          sp(0.5),
          cardLabel("Who handles escalated DMs?", true),
          cardHint("Christine personally or a team member?"),
          answerLine(),
        ]
      ),

      ...card([
        cardLabel("Lead qualification before escalating", false),
        cardQuestion("Should the AI collect specific info before handing off? e.g., date, budget, guest count"),
        answerBox(2),
      ]),

      // ═══════════════════════════════════════════════════════════════
      // SECTION 7 — UPCOMING EVENTS
      // ═══════════════════════════════════════════════════════════════
      ...sectionHeader("07", "Upcoming Events & Announcements", "— Time-sensitive info"),

      ...card([
        cardLabel("Upcoming supper clubs / events", true),
        cardQuestion("List any confirmed upcoming events the AI should mention. Include date, name, price, and ticket link."),
        answerBox(4),
      ]),

      ...card([
        cardLabel("2026 World Cup / Flaweless SoHo Residence", false),
        cardQuestion("Describe this initiative so the AI can pitch it to relevant inquiries."),
        answerBox(3),
      ]),

      ...card([
        cardLabel("Active promotions or seasonal offers", false),
        cardQuestion("Any current discounts, early-bird pricing, or limited offers?"),
        answerBox(2),
      ]),

      // ═══════════════════════════════════════════════════════════════
      // SECTION 8 — BRAND POSITIONING
      // ═══════════════════════════════════════════════════════════════
      ...sectionHeader("08", "Brand Positioning & Context", "— Depth for complex conversations"),

      ...card([
        cardLabel("Ideal client profile", true),
        cardQuestion("Who is your ideal client? Describe them so the AI can recognize and prioritize high-fit leads."),
        cardHint("e.g., NYC executives, corporate planners with $5K+ budgets, individuals celebrating milestones, Airbnb hosts"),
        answerBox(3),
      ]),

      ...card([
        cardLabel("Competitor differentiation", true),
        cardQuestion("How should the AI position Flaweless vs. standard caterers, event planners, or restaurant private dining?"),
        answerBox(3),
      ]),

      ...two(
        [
          cardLabel("Testimonials / social proof", false),
          cardQuestion("1–2 short client quotes the AI can reference to build trust"),
          answerBox(3),
        ],
        [
          cardLabel("Anything else we should know", false),
          cardQuestion("Any policies, nuances, or context that makes Flaweless unique"),
          answerBox(3),
        ]
      ),

      // ═══════════════════════════════════════════════════════════════
      // SIGNATURE
      // ═══════════════════════════════════════════════════════════════
      sp(2),
      goldRule(),
      sp(1),

      p(t("Sign-off & Authorization", { serif: true, size: 26, italic: true, color: C.gold }), { before: 0, after: 100 }),
      p(t("By signing below, you confirm that the information provided is accurate and authorize its use to configure your AI concierge. You understand that the quality of the chatbot's responses depends directly on the completeness of this form.", { size: 19, color: C.gray }), { before: 0, after: 240 }),

      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        layout: TableLayoutType.FIXED,
        rows: [
          new TableRow({ children: [
            new TableCell({ borders: { ...noBorders, bottom: { style: BorderStyle.SINGLE, size: 4, color: "BBBBBB" } }, children: [p(t(""), { before: 0, after: 200 })] }),
            new TableCell({ width: { size: convertInchesToTwip(0.3), type: WidthType.DXA }, borders: noBorders, children: [p(t(""))] }),
            new TableCell({ borders: { ...noBorders, bottom: { style: BorderStyle.SINGLE, size: 4, color: "BBBBBB" } }, children: [p(t(""), { before: 0, after: 200 })] }),
            new TableCell({ width: { size: convertInchesToTwip(0.3), type: WidthType.DXA }, borders: noBorders, children: [p(t(""))] }),
            new TableCell({ borders: { ...noBorders, bottom: { style: BorderStyle.SINGLE, size: 4, color: "BBBBBB" } }, children: [p(t(""), { before: 0, after: 200 })] }),
          ]}),
          new TableRow({ children: [
            new TableCell({ borders: noBorders, children: [p(t("Client Signature", { size: 17, color: C.lightGray }), { before: 40 })] }),
            new TableCell({ borders: noBorders, children: [p(t(""))] }),
            new TableCell({ borders: noBorders, children: [p(t("Full Name & Title", { size: 17, color: C.lightGray }), { before: 40 })] }),
            new TableCell({ borders: noBorders, children: [p(t(""))] }),
            new TableCell({ borders: noBorders, children: [p(t("Date", { size: 17, color: C.lightGray }), { before: 40 })] }),
          ]}),
        ]
      }),

      sp(2),
      p([
        t("AI Concierge Onboarding — Flaweless Studio + Shop  ·  Confidential     ", { size: 17, color: "CCCCCC" }),
        t("Manhattan · Affila", { serif: true, size: 17, italic: true, color: C.gold }),
      ], { align: AlignmentType.RIGHT }),

    ]
  }]
});

const buffer = await Packer.toBuffer(doc);
fs.writeFileSync("docs/flaweless-client-questionnaire.docx", buffer);
console.log("done");
