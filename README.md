# AI Product Discovery Simulator

> Describe a product idea. Get AI-generated user personas, simulated discovery interviews, and a synthesized opportunity brief.

**Status:** Coming soon · **Built with:** Claude API · Vanilla JS

---

## What It Will Do

Product discovery is the most under-documented part of the PM workflow. This tool simulates the early discovery phase:

1. **Describe a product idea or problem space** — in plain language
2. **AI generates 3 user personas** — relevant to your problem, each with goals, frustrations, and context
3. **Simulated discovery interviews** — Claude roleplay as each persona, answering your discovery questions in character
4. **Synthesized opportunity brief** — top pain points across personas, unmet needs, PM recommendation on whether and how to pursue the idea

The output is the kind of brief a PM would produce after a week of user interviews — in minutes.

---

## Why This Matters

Most PMs skip or compress discovery. This tool demonstrates AI PM thinking at the most upstream phase of the product lifecycle — before roadmaps, before specs, before wireframes. It shows that good product decisions start with understanding users, not jumping to solutions.

---

## Planned Stack

- Claude API (`claude-sonnet-4-6`)
- Vanilla JS — no framework, no build step
- Marked.js for output rendering
- sessionStorage for API key handling

---

Built by [Roman Martins](https://romanmartins.com)
