import './style.css';

const state = {
  repo: '',
  connected: false,
  busy: false,
  token: '',
  provider: 'openai-compatible',
  endpoint: '',
  model: '',
  apiKey: '',
  tasks: [],
  latestResult: null,
  engineOnline: null,
  tab: 'workspace'
};

const app = document.querySelector('#app');
const esc = (value = '') => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function render() {
  app.innerHTML = `
    <div class="shell">
      <aside class="sidebar">
        <div class="brand"><div class="brand-mark">P<span>·</span></div><div><b>popcorn</b><small>AGENT / EARLY ACCESS</small></div></div>
        <button class="new-task" id="focus-task"><span>＋</span> New task <kbd>⌘ K</kbd></button>
        <div class="side-label">WORKSPACE</div>
        <button class="nav ${state.tab === 'workspace' ? 'active' : ''}" data-tab="workspace"><span>◫</span> Agent workspace</button>
        <button class="nav ${state.tab === 'activity' ? 'active' : ''}" data-tab="activity"><span>◷</span> Activity <i class="count">${state.tasks.length}</i></button>
        <button class="nav ${state.tab === 'settings' ? 'active' : ''}" data-tab="settings"><span>⚙</span> Connections & models</button>
        <div class="sidebar-bottom">
          <div class="status-line"><span class="status-dot"></span> <span id="engine-status">${state.engineOnline === null ? 'Checking engine…' : state.engineOnline ? 'Engine online' : 'Engine offline · restart Popcorn Agent'}</span></div>
          <div class="user-card"><div class="avatar">P</div><div><b>PopcornParty</b><small>Personal workspace</small></div><span class="more">···</span></div>
        </div>
      </aside>
      <main class="main">
        <header class="topbar"><div class="breadcrumb">Workspace <span>/</span> <b>${state.tab === 'workspace' ? 'Agent' : state.tab === 'settings' ? 'Connections & models' : 'Activity'}</b></div><div class="top-actions"><span class="plan-pill"><span></span> FREE-FIRST BUILD</span><button class="icon-btn" id="settings-shortcut" aria-label="Settings">⚙</button></div></header>
        ${state.tab === 'settings' ? settingsView() : state.tab === 'activity' ? activityView() : workspaceView()}
      </main>
    </div>`;
  bind();
}

function workspaceView() {
  return `
    <section class="welcome">
      <div class="eyebrow"><span class="spark">✳</span> YOUR AUTONOMOUS DEVELOPMENT WORKSPACE</div>
      <h1>Build something<br><em>worth shipping.</em></h1>
      <p class="subhead">Give your agent a goal. It will inspect the project, plan the work and help you turn proposed changes into reviewed branches.</p>
      <div class="connection-strip">
        <div class="connection-item"><span class="connection-icon">⌘</span><div><b>GitHub</b><small>${state.connected ? esc(state.repo) : 'Not connected'}</small></div><span class="connection-state ${state.connected ? 'good' : ''}">${state.connected ? 'CONNECTED' : 'SET UP'}</span></div>
        <div class="divider"></div>
        <div class="connection-item"><span class="connection-icon ai">✳</span><div><b>Model provider</b><small>${state.model ? esc(state.model) : 'Not configured'}</small></div><span class="connection-state ${state.model ? 'good' : ''}">${state.model ? 'READY' : 'SET UP'}</span></div>
        <button class="arrow-btn" id="open-settings">→</button>
      </div>
      <div class="composer-wrap">
        <div class="composer-label"><span class="live-dot"></span> NEW DEVELOPMENT TASK <span class="label-right">AGENT MODE</span></div>
        <textarea id="task-input" placeholder="Describe what you want to build, fix or investigate…"></textarea>
        <div class="composer-footer"><div class="attach-hint">⌁ <span>Connect a repository to give the agent project context.</span></div><button class="run-btn" id="start-task">Start task <span>↗</span></button></div>
      </div>
      <div class="quick-row"><span>TRY A TASK</span><button data-prompt="Inspect this repository and explain its architecture, entry points, and how to run its tests.">Understand my codebase <span>↗</span></button><button data-prompt="Review this project for bugs and reliability issues. Report findings with file paths and evidence; do not change files yet.">Find bugs <span>↗</span></button><button data-prompt="Create a clear implementation plan for the next meaningful improvement to this project. Do not change files yet.">Plan an improvement <span>↗</span></button></div>
      ${resultView()}
    </section>
    <section class="lower-grid">
      <div class="panel"><div class="panel-head"><div><span class="panel-kicker">01 / WORKFLOW</span><h3>From idea to verified change</h3></div><span class="muted-tag">DESIGNED FOR REAL PROJECTS</span></div><div class="steps"><div class="step"><span>01</span><b>Understand</b><small>Map files, dependencies and project conventions.</small></div><div class="step"><span>02</span><b>Plan</b><small>Break the goal into small, verifiable steps.</small></div><div class="step"><span>03</span><b>Implement</b><small>Make focused edits and explain every change.</small></div><div class="step"><span>04</span><b>Verify</b><small>Prepare verification steps and report what still needs testing.</small></div></div></div>
      <div class="panel limits-panel"><span class="panel-kicker">02 / TRANSPARENCY</span><h3>No fake “unlimited” claims.</h3><p>Popcorn Agent won't add its own arbitrary message counter. Model APIs, free tiers, GitHub and cloud hosting still have provider limits or costs.</p><div class="limit-note"><span>↗</span> Provider usage is shown honestly; no hidden paid fallback.</div></div>
    </section>
    <div class="footer-note">POPcorn AGENT <span>BUILD 0.3.0 · DESKTOP + LOCAL ENGINE</span><span class="right-note">MADE TO SHIP, NOT JUST GENERATE</span></div>`;
}

function settingsView() {
  return `
    <section class="page-content"><div class="eyebrow"><span class="spark">✳</span> CONFIGURATION</div><h1 class="page-title">Connections &<br><em>models.</em></h1><p class="subhead">GitHub access and model credentials are held in this tab and sent only when a task runs. The local engine does not persist them.</p>
      <div class="settings-grid">
        <div class="panel settings-card"><div class="panel-head"><div><span class="panel-kicker">01 / SOURCE CONTROL</span><h3>GitHub repository</h3></div><span class="badge">GITHUB API</span></div><label>Repository</label><input id="repo-input" placeholder="PopcornParty/your-repository" value="${esc(state.repo)}"><label>Personal access token</label><input id="github-token" type="password" autocomplete="off" placeholder="ghp_… (session only)"><p class="field-help">Use a fine-grained token limited to this repository. Contents: Read-only is enough to inspect. Contents: Read and write is required only if you choose to create a review branch after inspecting proposals. The default branch is never changed.</p><button class="secondary-btn" id="save-github">Save connection</button><div class="inline-status" id="github-status"></div></div>
        <div class="panel settings-card"><div class="panel-head"><div><span class="panel-kicker">02 / INTELLIGENCE</span><h3>AI model provider</h3></div><span class="badge">OPENAI-COMPATIBLE</span></div><label>API base URL</label><input id="endpoint-input" placeholder="https://api.example.com/v1" value="${esc(state.endpoint)}"><label>Model ID</label><input id="model-input" placeholder="model-name" value="${esc(state.model)}"><label>API key</label><input id="api-key" type="password" autocomplete="off" placeholder="Provider API key (session only)"><p class="field-help">Use the provider's HTTPS API base URL (for example, ending in /v1). The local engine calls its chat-completions endpoint. Provider quotas and pricing apply; credentials are never written to this repository.</p><button class="secondary-btn" id="save-model">Save model settings</button><div class="inline-status" id="model-status"></div></div>
      </div>
      <div class="panel safety-card"><span class="panel-kicker">03 / EXECUTION POLICY</span><h3>Review before running code</h3><p>Repository files are untrusted input. A future runner must isolate builds, restrict network access and keep secrets outside the execution environment. Changes should be reviewed before they are pushed.</p></div>
    </section>`;
}

function activityView() {
  const rows = state.tasks.length ? state.tasks.map(t => `<div class="activity-row"><span class="activity-dot"></span><div><b>${esc(t.title)}</b><small>${esc(t.time)}</small></div><span class="activity-status">${esc(t.status)}</span></div>`).join('') : '<div class="empty-state"><span>◷</span><b>No tasks yet</b><small>Your task history will appear here.</small></div>';
  return `<section class="page-content"><div class="eyebrow"><span class="spark">✳</span> HISTORY</div><h1 class="page-title">Task <em>activity.</em></h1><p class="subhead">A transparent record of agent work and outcomes.</p><div class="panel activity-panel">${rows}</div></section>`;
}

function bind() {
  document.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { state.tab = b.dataset.tab; render(); }));
  document.querySelector('#settings-shortcut')?.addEventListener('click', () => { state.tab = 'settings'; render(); });
  document.querySelector('#open-settings')?.addEventListener('click', () => { state.tab = 'settings'; render(); });
  document.querySelector('#focus-task')?.addEventListener('click', () => { state.tab = 'workspace'; render(); document.querySelector('#task-input')?.focus(); });
  document.querySelectorAll('[data-prompt]').forEach(b => b.addEventListener('click', () => { const box = document.querySelector('#task-input'); if (box) { box.value = b.dataset.prompt; box.focus(); } }));
  document.querySelector('#save-github')?.addEventListener('click', saveGithub);
  document.querySelector('#save-model')?.addEventListener('click', saveModel);
  document.querySelector('#start-task')?.addEventListener('click', startTask);
  const reviewApproval = document.querySelector('#review-approval');
  const applyButton = document.querySelector('#apply-proposals');
  reviewApproval?.addEventListener('change', () => { if (applyButton) applyButton.disabled = !reviewApproval.checked; });
  applyButton?.addEventListener('click', applyProposals);
}

async function saveGithub() {
  const repo = document.querySelector('#repo-input').value.trim();
  const token = document.querySelector('#github-token').value.trim();
  const status = document.querySelector('#github-status');
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !token) { status.textContent = 'Enter a repository in owner/name format and a token.'; return; }
  status.textContent = 'Checking GitHub access…';
  try {
    const response = await fetch(`https://api.github.com/repos/${repo}`, {headers:{Authorization:`Bearer ${token}`,Accept:'application/vnd.github+json'}});
    if (!response.ok) throw new Error(response.status === 404 ? 'Repository not found or token cannot access it.' : `GitHub returned ${response.status}.`);
    const data = await response.json();
    state.repo = data.full_name;
    state.token = token;
    state.connected = true;
    status.textContent = `Connected to ${data.full_name} · ${data.default_branch} branch`;
    render();
  } catch (error) { status.textContent = error.message; }
}

function saveModel() {
  state.endpoint = document.querySelector('#endpoint-input').value.trim().replace(/\/$/, '');
  state.model = document.querySelector('#model-input').value.trim();
  state.apiKey = document.querySelector('#api-key').value.trim();
  const status = document.querySelector('#model-status');
  status.textContent = state.endpoint && state.model && state.apiKey ? 'Settings held in memory for this tab. Model settings saved in memory for this session.' : 'Enter an endpoint, model ID and API key.';
  if (state.endpoint && state.model && state.apiKey) render();
}

function resultView() {
  if (!state.latestResult) return '';
  const result = state.latestResult;
  const proposals = (result.proposals || []).map((item, index) => `
    <details class="proposal"><summary><b>${esc(item.path)}</b><span>${item.baseSha ? 'UPDATE' : 'NEW FILE'} · REVIEW ${index + 1}</span></summary>
      <p>${esc(item.reason)}</p>
      <div class="proposal-diff">
        <div><small>CURRENT VERSION</small><pre>${item.baseSha ? esc(item.baseContent || '') : '(New file)'}</pre></div>
        <div><small>PROPOSED VERSION</small><pre>${esc(item.content)}</pre></div>
      </div>
    </details>`).join('');
  const applyControls = proposals && !result.applyResult ? `
    <div class="apply-controls">
      <label><input type="checkbox" id="review-approval"> I have reviewed the proposed file contents.</label>
      <button class="secondary-btn" id="apply-proposals" disabled>Create a separate review branch ↗</button>
    </div>` : '';
  const applied = result.applyResult ? `
    <div class="apply-success"><b>Review branch created.</b><p>${esc(result.applyResult.note)}</p><a href="${esc(result.applyResult.url)}" target="_blank" rel="noopener noreferrer">Open branch on GitHub ↗</a></div>` : '';
  return `
    <section class="panel result-panel" aria-live="polite">
      <div class="panel-head"><div><span class="panel-kicker">AGENT RESULT</span><h3>${result.error ? 'Task could not run' : 'Task response'}</h3></div><span class="badge">${result.error ? 'ERROR' : 'COMPLETE'}</span></div>
      <div class="result-answer">${esc(result.error || result.answer || '')}</div>
      ${proposals ? '<div class="proposal-list"><div class="panel-kicker">PROPOSED FILE CHANGES · NOT APPLIED</div>' + proposals + '</div>' : ''}
      ${result.applyError ? '<p class="apply-error">' + esc(result.applyError) + '</p>' : ''}
      ${applyControls}${applied}
      <p class="result-footnote">The agent does not execute repository code. Approved proposals are committed only to a new branch; your default branch is never changed.</p>
    </section>`;
}

async function startTask() {
  const input = document.querySelector('#task-input');
  const prompt = input.value.trim();
  if (!prompt || state.busy) { input.focus(); return; }
  const missing = [];
  if (!state.connected) missing.push('GitHub repository');
  if (!state.endpoint || !state.model || !state.apiKey) missing.push('AI model');
  if (missing.length) {
    state.latestResult = {error:'Configure ' + missing.join(' and ') + ' in Connections & models before starting a task.'};
    render(); return;
  }
  state.busy = true;
  state.latestResult = {answer:'Inspecting the repository and working through your task…',proposals:[]};
  state.tasks.unshift({title:prompt,time:new Date().toLocaleString(),status:'RUNNING'});
  render();
  try {
    const response = await fetch('/api/agent', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({repo:state.repo,token:state.token,endpoint:state.endpoint,model:state.model,apiKey:state.apiKey,prompt})
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'The local agent engine returned an error.');
    state.latestResult = data;
    state.tasks[0].status = 'COMPLETE · review required';
  } catch (error) {
    state.latestResult = {error:error.message};
    state.tasks[0].status = 'FAILED';
  } finally {
    state.busy = false;
    state.tab = 'workspace';
    render();
  }
}

async function applyProposals() {
  const proposals = state.latestResult?.proposals || [];
  if (!proposals.length) return;
  const approved = window.confirm('Create a new review branch containing these exact proposed file changes? This requires Contents: Read and write permission. Your default branch will not be changed or merged.');
  if (!approved) return;
  const button = document.querySelector('#apply-proposals');
  if (button) { button.disabled = true; button.textContent = 'Creating branch…'; }
  try {
    const response = await fetch('/api/apply', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({repo:state.repo,token:state.token,proposals,approved:true})
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'GitHub could not create the review branch.');
    state.latestResult.applyResult = data;
    state.latestResult.applyError = '';
  } catch (error) {
    state.latestResult.applyError = error.message;
  }
  render();
}

async function checkEngine() {
  try {
    const response = await fetch('/api/health');
    state.engineOnline = response.ok;
  } catch {
    state.engineOnline = false;
  }
  const status = document.querySelector('#engine-status');
  if (status) status.textContent = state.engineOnline ? 'Engine online' : 'Engine offline · restart Popcorn Agent';
}

render();
checkEngine();
