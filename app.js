/* ─────────────────────────────────────────────────────────────
   AI Product Discovery Simulator
   Built by Roman Martins · romanmartins.com
   Uses the Anthropic Claude API via Vercel serverless function
───────────────────────────────────────────────────────────── */

const PERSONA_COLORS = ['#5b8def', '#3ecf8e', '#f0a04b'];
const PERSONA_AVATARS = ['👩‍💻', '👨‍💼', '🧑‍🎨'];

/* ─── State ───────────────────────────────────────────────── */
let state = {
  problem:        '',
  personas:       [],       // [{name, role, age, context, goals, frustrations, quote}]
  currentPersona: 0,
  interviews:     [],       // [{persona, insights, followup, followupAnswer}]
  followupAsked:  false,
};

/* ─── DOM ─────────────────────────────────────────────────── */
const $ = id => document.getElementById(id);

const phases = [1,2,3,4].map(n => $(`phase-${n}`));
const loading = $('loading');
const loadingText = $('loading-text');

document.addEventListener('DOMContentLoaded', () => {
  $('problem-submit').addEventListener('click', handleProblemSubmit);
  $('start-interviews').addEventListener('click', startInterviews);
  $('followup-submit').addEventListener('click', handleFollowup);
  $('next-persona').addEventListener('click', nextPersona);
  $('copy-btn').addEventListener('click', handleCopy);
  $('restart-btn').addEventListener('click', handleRestart);

  $('followup-input').addEventListener('keydown', e => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleFollowup();
  });
});

/* ─── Phase navigation ────────────────────────────────────── */
function showPhase(n) {
  phases.forEach((p, i) => p.classList.toggle('hidden', i !== n - 1));
  updatePhaseTrack(n);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updatePhaseTrack(active) {
  document.querySelectorAll('.phase-dot').forEach((dot, i) => {
    const phase = i + 1;
    dot.classList.remove('active', 'complete');
    if (phase < active)  dot.classList.add('complete');
    if (phase === active) dot.classList.add('active');
  });
}

/* ─── Phase 1: Problem input ──────────────────────────────── */
async function handleProblemSubmit() {
  const problem = $('problem-input').value.trim();
  if (problem.length < 20) {
    $('problem-error').classList.remove('hidden');
    return;
  }
  $('problem-error').classList.add('hidden');
  state.problem = problem;

  showPhase(1);
  showLoading('Creating user personas...');

  try {
    state.personas = await generatePersonas(problem);
    hideLoading();
    renderPersonas();
    showPhase(2);
  } catch (err) {
    hideLoading();
    alert('Error: ' + err.message);
  }
}

/* ─── Phase 2: Personas ───────────────────────────────────── */
function renderPersonas() {
  const grid = $('persona-grid');
  grid.innerHTML = '';

  state.personas.forEach((p, i) => {
    const color = PERSONA_COLORS[i];
    const avatar = PERSONA_AVATARS[i];
    const card = document.createElement('div');
    card.className = 'persona-card';
    card.style.cssText = `--p-color:${color}`;
    card.style.setProperty('--p-color', color);

    const frustrationsList = p.frustrations.slice(0, 3).map(f =>
      `<li>${f}</li>`
    ).join('');

    card.innerHTML = `
      <div style="position:absolute;top:0;left:0;right:0;height:3px;background:${color};border-radius:10px 10px 0 0;"></div>
      <div class="persona-avatar">${avatar}</div>
      <div>
        <div class="persona-name" style="color:${color}">${p.name}</div>
        <div class="persona-role">${p.role}</div>
      </div>
      <div>
        <div class="persona-detail-label" style="color:${color}">Context</div>
        <div class="persona-detail-text">${p.context}</div>
      </div>
      <div>
        <div class="persona-detail-label" style="color:${color}">Goals</div>
        <div class="persona-detail-text">${p.goals}</div>
      </div>
      <div>
        <div class="persona-detail-label" style="color:${color}">Frustrations</div>
        <ul style="padding-left:14px;font-size:12px;color:var(--text-muted);line-height:1.6;">${frustrationsList}</ul>
      </div>
      ${p.quote ? `<div style="border-left:2px solid ${color};padding-left:10px;font-size:12px;color:var(--text-muted);font-style:italic;">"${p.quote}"</div>` : ''}
    `;

    grid.appendChild(card);
  });
}

/* ─── Phase 3: Interviews ─────────────────────────────────── */
function startInterviews() {
  state.currentPersona = 0;
  state.interviews = [];
  showPhase(3);
  loadPersonaInterview();
}

async function loadPersonaInterview() {
  const p = state.personas[state.currentPersona];
  const i = state.currentPersona;
  const color = PERSONA_COLORS[i];
  const avatar = PERSONA_AVATARS[i];

  state.followupAsked = false;

  // Update labels
  $('interview-phase-label').textContent = `Phase 3 of 4 · Interview ${i + 1} of ${state.personas.length}`;
  $('interview-title').textContent = `Interviewing ${p.name}`;
  $('interview-sub').textContent = `Listen to what ${p.name.split(' ')[0]} shares. Then ask one follow-up question.`;

  // Active persona card
  $('active-persona-card').style.borderLeftColor = color;
  $('active-persona-card').innerHTML = `
    <div class="active-persona-avatar">${avatar}</div>
    <div class="active-persona-info">
      <div class="active-persona-name" style="color:${color}">${p.name}</div>
      <div class="active-persona-role">${p.role}</div>
      <div class="active-persona-context">${p.context}</div>
    </div>
  `;

  // Clear thread
  $('interview-thread').innerHTML = '';
  $('followup-section').classList.add('hidden');
  $('next-section').classList.add('hidden');

  showLoading(`Getting ${p.name.split(' ')[0]}'s perspective...`);

  try {
    const insights = await generatePersonaInsights(p, state.problem);
    hideLoading();

    const interview = { persona: p, color, avatar, insights, followup: null, followupAnswer: null };
    state.interviews[i] = interview;

    // Render insights bubble
    appendInterviewBubble('persona', p.name, color, insights);

    // Show followup input
    $('followup-input').value = '';
    $('followup-section').classList.remove('hidden');
    $('followup-input').focus();

  } catch (err) {
    hideLoading();
    appendInterviewBubble('persona', 'Error', color, `Something went wrong: ${err.message}`);
  }
}

async function handleFollowup() {
  const question = $('followup-input').value.trim();
  if (!question || state.followupAsked) return;

  state.followupAsked = true;
  $('followup-section').classList.add('hidden');

  const p = state.personas[state.currentPersona];
  const color = PERSONA_COLORS[state.currentPersona];

  appendInterviewBubble('you', 'You', color, question);
  state.interviews[state.currentPersona].followup = question;

  showLoading(`${p.name.split(' ')[0]} is responding...`);

  try {
    const answer = await generateFollowupAnswer(p, state.problem, state.interviews[state.currentPersona].insights, question);
    hideLoading();

    appendInterviewBubble('persona', p.name, color, answer);
    state.interviews[state.currentPersona].followupAnswer = answer;

    showNextButton();
  } catch (err) {
    hideLoading();
    showNextButton();
  }
}

function showNextButton() {
  const nextBtn = $('next-persona');
  const isLast  = state.currentPersona >= state.personas.length - 1;
  nextBtn.textContent = isLast ? 'Generate Opportunity Brief →' : `Next: ${state.personas[state.currentPersona + 1].name} →`;
  $('next-section').classList.remove('hidden');
}

async function nextPersona() {
  const isLast = state.currentPersona >= state.personas.length - 1;

  if (isLast) {
    showPhase(4);
    showLoading('Synthesising opportunity brief...');
    try {
      const brief = await generateOpportunityBrief();
      hideLoading();
      $('brief-content').innerHTML = marked.parse(brief);
    } catch (err) {
      hideLoading();
      $('brief-content').innerHTML = `<p style="color:#e05a5a">Error: ${err.message}</p>`;
    }
  } else {
    state.currentPersona++;
    loadPersonaInterview();
  }
}

/* ─── Phase 4: Brief ──────────────────────────────────────── */
function handleCopy() {
  navigator.clipboard.writeText($('brief-content').innerText).then(() => {
    const btn = $('copy-btn');
    btn.textContent = 'Copied!';
    setTimeout(() => { btn.textContent = 'Copy'; }, 2000);
  });
}

function handleRestart() {
  state = { problem: '', personas: [], currentPersona: 0, interviews: [], followupAsked: false };
  $('problem-input').value = '';
  $('interview-thread').innerHTML = '';
  showPhase(1);
}

/* ─── Claude API calls ────────────────────────────────────── */

async function generatePersonas(problem) {
  const system = `You are an expert UX researcher and product strategist. Generate 3 distinct, realistic user personas for the given product idea or problem space.

Return ONLY a valid JSON array of exactly 3 persona objects. No preamble, no explanation.

Each object must have these exact keys:
- name: string (realistic full name)
- role: string (job title + years of experience or situation, max 60 chars)
- age: number
- context: string (1-2 sentences about their daily work/life situation, max 120 chars)
- goals: string (what they're trying to achieve, max 100 chars)
- frustrations: array of 3 strings (specific pain points, each max 60 chars)
- quote: string (something they'd actually say about this problem space, max 100 chars)

Make personas meaningfully different from each other — vary seniority, context, technical ability, and relationship to the problem.`;

  const text = await callClaude(
    [{ role: 'user', content: `Product idea: ${problem}` }],
    system, 1024
  );

  const match = text.trim().match(/\[[\s\S]*\]/);
  if (!match) throw new Error('Could not parse personas. Please try again.');
  return JSON.parse(match[0]);
}

async function generatePersonaInsights(persona, problem) {
  const system = `You are roleplaying as ${persona.name}, ${persona.role}.

Your context: ${persona.context}
Your goals: ${persona.goals}
Your frustrations: ${persona.frustrations.join(', ')}

A product researcher has asked to understand your experience with the following topic: "${problem}"

Respond AS ${persona.name} — in first person, naturally, as you would in a real discovery interview. Share 3-4 specific, honest insights about your experience with this problem space. Be concrete, not generic. Mention specific tools you use, workarounds you've built, moments of frustration, or things that almost work. Do NOT be a salesperson for the product idea — you're a real person with real problems.

Keep the response conversational and under 200 words. No bullet points — flowing speech.`;

  return await callClaude(
    [{ role: 'user', content: `Tell me about your experience with this problem.` }],
    system, 512
  );
}

async function generateFollowupAnswer(persona, problem, insights, question) {
  const system = `You are roleplaying as ${persona.name}, ${persona.role}.

Context: ${persona.context}
Goals: ${persona.goals}
Frustrations: ${persona.frustrations.join(', ')}

You already shared your initial thoughts on "${problem}". Now a researcher is asking you a follow-up question. Answer honestly and specifically, in character, in under 120 words.`;

  return await callClaude([
    { role: 'user', content: `My initial thoughts: ${insights}` },
    { role: 'assistant', content: insights },
    { role: 'user', content: question },
  ], system, 300);
}

async function generateOpportunityBrief() {
  const interviewSummary = state.interviews.map((iv, i) => {
    const lines = [`Persona ${i + 1}: ${iv.persona.name} (${iv.persona.role})`, `Insights: ${iv.insights}`];
    if (iv.followup) lines.push(`Follow-up Q: ${iv.followup}`, `Answer: ${iv.followupAnswer}`);
    return lines.join('\n');
  }).join('\n\n---\n\n');

  const system = `You are a senior product manager synthesising discovery research into an opportunity brief. Based on 3 user interviews about the following product idea, produce a structured opportunity brief in markdown.

Product idea: ${state.problem}

Use this exact structure:

## Opportunity Brief: [concise product title]

### Executive Summary
[3-sentence synthesis: what problem exists, who has it, how big is the opportunity]

### Key Pain Points
[Ranked list — most frequent/severe first. Note which personas mentioned each.]

### Unmet Needs
[What users wish existed. Not features — underlying needs.]

| Need | Frequency | Severity |
|------|-----------|----------|
| ... | 1/3 · 2/3 · 3/3 | Low/Med/High |

### Surprising Insights
[2-3 things that weren't obvious from the original idea — contradictions, unexpected use cases, hidden workarounds]

### What's Working Today
[How are people solving this now? What does that tell you about the solution space?]

### PM Recommendation

**Verdict:** [Build / Pivot / Don't Build]

[2-3 sentences explaining the verdict with specific evidence from the interviews]

**If building:** The core value proposition should be...
**Biggest risk:** ...
**First thing to validate:** ...

### Suggested Next Steps
1. ...
2. ...
3. ...

---
*Generated by AI Product Discovery Simulator · [romanmartins.com](https://romanmartins.com)*

Be direct. Ground every claim in specific interview evidence. Avoid generic product advice.`;

  return await callClaude(
    [{ role: 'user', content: `Interview transcripts:\n\n${interviewSummary}` }],
    system, 2048
  );
}

async function callClaude(messages, system, max_tokens = 1024) {
  const res = await fetch('/api/claude', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ messages, system, max_tokens }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    if (res.status === 429) throw new Error('Rate limit reached. Please wait and try again.');
    throw new Error(err?.error ?? `Server error ${res.status}.`);
  }

  const data = await res.json();
  return data.content?.[0]?.text ?? '';
}

/* ─── UI helpers ──────────────────────────────────────────── */

function appendInterviewBubble(role, name, color, text) {
  const thread = $('interview-thread');
  const wrap   = document.createElement('div');
  wrap.className = `interview-bubble bubble-${role}`;

  const label = document.createElement('span');
  label.className = 'interview-bubble-role';
  label.textContent = role === 'persona' ? name : 'You';
  if (role === 'persona') label.style.color = color;

  const body = document.createElement('div');
  body.className = 'interview-bubble-body';
  if (role === 'persona') body.style.borderLeftColor = color;
  body.innerHTML = marked.parse(text);

  wrap.appendChild(label);
  wrap.appendChild(body);
  thread.appendChild(wrap);
  wrap.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function showLoading(text) {
  loadingText.textContent = text;
  loading.classList.remove('hidden');
}

function hideLoading() {
  loading.classList.add('hidden');
}
