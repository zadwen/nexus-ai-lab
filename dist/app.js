import { AGENTS, runTeam, requestCompletion } from './engine.js';

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => crypto.randomUUID();
const icons = {
  grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  chat:'M21 11.5a8.4 8.4 0 0 1-9 8.5H5l-3 2v-7a9 9 0 1 1 19-3.5z',
  tasks:'M9 5h12 M9 12h12 M9 19h12 M3 5l1 1 2-2 M3 12l1 1 2-2 M3 19l1 1 2-2',
  team:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M16 3a4 4 0 0 1 0 8 M22 21v-2a4 4 0 0 0-3-3.87 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z',
  history:'M3 11a9 9 0 1 1 2.5 7 M3 4v7h7 M12 7v5l3 2',
  settings:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M9 3l-1 3-3 1-2 3 2 2-1 3 2 3h3l2 3h3l2-3h3l2-3-1-3 2-2-2-3-3-1-1-3z',
  plus:'M12 5v14 M5 12h14',
  search:'M21 21l-5-5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0z',
  spark:'m12 3 2.8 6.2L21 12l-6.2 2.8L12 21l-2.8-6.2L3 12l6.2-2.8z',
  bolt:'m13 2-9 12h7l-1 8L21 9h-8z',
  code:'m8 6-6 6 6 6 M16 6l6 6-6 6 M14 3l-4 18',
  pen:'m15 5 4 4 M4 20l4-1L21 6a2.8 2.8 0 0 0-4-4L4 15z',
  idea:'M9 18h6 M10 22h4 M8 14a7 7 0 1 1 8 0l-1 4H9z',
  attach:'m8 13 7-7a3 3 0 0 1 4 4l-9 9a5 5 0 0 1-7-7L13 2',
  chevron:'m8 10 4 4 4-4',
  close:'m6 6 12 12 M6 18 18 6',
  check:'m5 12 4 4L19 6',
  download:'M12 3v12 M7 10l5 5 5-5 M4 16v5h16v-5',
  copy:'M9 9h12v12H9z M15 9V3H3v12h6',
  play:'m8 4 12 8-12 8z',
  stop:'M6 6h12v12H6z',
  trash:'M3 6h18 M8 6V3h8v3 M5 6l1 15h12l1-15 M10 10v7 M14 10v7',
  book:'M4 3h6l2 3 2-3h6v17h-6l-2 2-2-2H4z M12 6v16',
  menu:'M4 6h16 M4 12h16 M4 18h16',
  link:'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2 M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2'
};
const icon = (name, cls='') => `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name] || icons.spark}"/></svg>`;
let saved = {};
try { saved = JSON.parse(localStorage.getItem('nexus-lab-v1') || '{}'); } catch {}
const state = {
  view: 'workspace', current: null, sessions: Array.isArray(saved.sessions) ? saved.sessions : [], tasks: Array.isArray(saved.tasks) ? saved.tasks : [],
  selected: Array.isArray(saved.selected) && saved.selected.some(id=>AGENTS.some(a=>a.id===id)) ? saved.selected.filter(id=>AGENTS.some(a=>a.id===id)) : ['gpt','claude','deepseek'],
  config: saved.config || {}, mode: saved.mode || 'collaborate', depth: saved.depth || 'fast', prompt: '', attachment: null,
  key: '', busy: false, controller: null, live: {}, catalog: [], catalogError: '', taskFilter:'', sessionFilter:'', modal:null
};
state.sessions.forEach(s=> { if(s.status==='running') s.status='interrupted'; });
const agent = id => ({ ...AGENTS.find(a=>a.id===id), ...(state.config[id] || {}) });
const selected = () => state.selected.map(agent);
const current = () => state.sessions.find(s=>s.id===state.current);
const avatar = (a, small='') => `<span class="avatar ${a.color} ${small}" aria-hidden="true">${a.mark}</span>`;
function save() {
  try { localStorage.setItem('nexus-lab-v1', JSON.stringify({ sessions:state.sessions,tasks:state.tasks,selected:state.selected,config:state.config,mode:state.mode,depth:state.depth })); }
  catch { toast('Browser storage is full. Export your work to keep a copy.'); }
}
let toastTimer;
function toast(message) { $('#toast').textContent=message; $('#toast').classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),4500); }
const date = v => new Date(v).toLocaleDateString(undefined,{month:'short',day:'numeric'});
const inline = text => esc(text).replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,'<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
function markdown(text) {
  return String(text).split(/```/).map((block,i)=> {
    if(i%2) return `<pre><code>${esc(block.replace(/^\w+\n/,''))}</code></pre>`;
    return block.split('\n').map(line=> {
      if(/^###? /.test(line)) return `<h3>${inline(line.replace(/^#+ /,''))}</h3>`;
      if(/^# /.test(line)) return `<h2>${inline(line.slice(2))}</h2>`;
      if(/^[-*] /.test(line)) return `<div class="md-bullet">${inline(line.slice(2))}</div>`;
      if(/^\d+\. /.test(line)) return `<div class="md-step">${inline(line)}</div>`;
      return line.trim()?`<p>${inline(line)}</p>`:'<div class="md-gap"></div>';
    }).join('');
  }).join('');
}
function shell() {
  const active = state.view;
  $('#app').innerHTML=`
  <aside class="sidebar" id="sidebar">
    <a class="brand" href="#" data-action="nav" data-view="workspace"><img src="./icon.svg" alt=""><span>nexus<span class="brand-lab">AI LAB</span></span></a>
    <button class="new-session" data-action="new">${icon('plus')} New session</button>
    <div class="nav-label">YOUR WORKSPACE</div>
    <nav aria-label="Main navigation">
      ${[['workspace','grid','Workspace'],['tasks','tasks','Task board'],['team','team','AI team'],['sessions','history','Saved sessions']].map(([v,i,n])=>`<button class="nav-item ${active===v?'active':''}" data-action="nav" data-view="${v}">${icon(i)}${n}${v==='tasks'?`<span class="nav-count">${state.tasks.filter(t=>t.status!=='done').length}</span>`:''}${v==='team'?'<span class="nav-tag">6</span>':''}</button>`).join('')}
    </nav>
    <div class="recent-label"><span>RECENT SESSIONS</span><button class="icon-btn" data-action="search" aria-label="Search sessions">${icon('search')}</button></div>
    <div class="recent-list">${state.sessions.length?state.sessions.slice(0,6).map(s=>`<button data-action="session" data-id="${esc(s.id)}" class="recent-item ${s.id===state.current?'current':''}">${icon('chat')}<span>${esc(s.title)}</span></button>`).join(''):'<p class="no-recent">A fresh space for your next idea.</p>'}</div>
    <div class="sidebar-bottom">
      <div class="lab-note"><span class="note-spark">✧</span><strong>Better, together.</strong><p>Different minds.<br>One shared goal.</p><button data-action="how">How the lab works ${icon('book')}</button></div>
      <button class="nav-item" data-action="settings">${icon('settings')} Settings & connection</button>
      <div class="profile"><span class="profile-avatar">Y</span><span><strong>Your personal lab</strong><small>Saved on this device</small></span><span class="profile-dot"></span></div>
    </div>
  </aside>
  <div class="sidebar-backdrop" data-action="menu"></div>
  <div class="app-main">
    <header class="topbar"><div class="breadcrumb"><button class="icon-btn mobile-menu" data-action="menu" aria-label="Open navigation">${icon('menu')}</button><span class="top-icon">${icon(active==='tasks'?'tasks':active==='team'?'team':'grid')}</span><span>${({workspace:'Workspace',tasks:'Task board',team:'AI team',sessions:'Saved sessions'})[active]}</span>${active==='workspace'?`<span class="crumb-divider">/</span><strong>${esc(current()?.title || 'New session')}</strong>`:''}</div><div class="top-actions"><button class="icon-btn search-top" data-action="search" aria-label="Search your workspace">${icon('search')}</button><span class="top-separator"></span><button class="connection ${state.key?'connected':''}" data-action="settings">${state.key?'<span class="status-dot"></span>':icon('link')}<span>${state.key?'Connected':'Connect models'}</span></button></div></header>
    <div class="content-layout ${active==='workspace'?'has-team':''}"><main id="main-content">${active==='workspace'?workspace():active==='tasks'?taskBoard():active==='team'?teamPage():sessionsPage()}</main>${active==='workspace'?teamPanel():''}</div>
  </div>`;
  if(state.view==='workspace') {
    const input=$('#prompt'); if(input) input.value=state.prompt;
    if(current()?.messages.length) scrollConversation();
  }
}
function workspace() {
  const session=current();
  const hasMessages=!!session?.messages.length;
  return `<div class="workspace ${hasMessages?'in-session':''}">
  ${hasMessages?`<div class="session-heading"><div><span class="eyebrow">${session.example?'EXAMPLE SESSION':'SHARED CONVERSATION'}</span><h1>${esc(session.title)}</h1></div><div class="heading-actions"><button class="icon-btn" data-action="export-session" aria-label="Export session">${icon('download')}</button></div></div>${session.example?'<div class="example-banner">This is an illustrative example. Connect your models and start a new session for live answers.</div>':''}<div class="conversation" id="conversation" aria-live="polite">${session.messages.map(messageCard).join('')}</div>${state.busy?runStatus():''}`:
  `<section class="welcome"><div class="welcome-kicker"><span class="tiny-spark">✳</span> A SPACE FOR COLLECTIVE INTELLIGENCE</div><h1>Big ideas deserve<br>a <span>brilliant team.</span></h1><p>Bring your favorite AIs together. Think through problems,<br class="desktop-br"> build on each other’s ideas, and get things done.</p><div class="team-proof"><div class="avatar-stack">${selected().slice(0,4).map(a=>avatar(a,'small')).join('')}</div><span>${state.selected.length} minds. <strong>One shared goal.</strong></span></div></section>`}
  <div class="composer-wrap">${composer()}${hasMessages?'':`<div class="starter-heading"><span>A little inspiration to get started</span><button class="text-btn" data-action="example">Explore an example ${icon('book')}</button></div><div class="starter-grid">${[
    ['idea','purple','Brainstorm something big','Find the idea worth pursuing.','Help me brainstorm a useful AI product for small businesses. Compare 3 ideas, challenge the assumptions, and agree on one to develop.'],
    ['code','blue','Build it together','From a rough idea to a solid plan.','Help me build a personal productivity app. Work together on the features, architecture, and a practical development plan.'],
    ['search','green','Untangle a problem','A fresh perspective, or three.','Help me solve this problem. First ask me for the important context, then work together to compare practical solutions.'],
    ['tasks','peach','Make a plan that works','Turn your ambition into next steps.','Help me create a realistic 30-day plan to learn AI development. Review the plan together and create actionable tasks.']
  ].map(([i,c,t,d,p])=>`<button class="starter-card" data-action="template" data-prompt="${esc(p)}"><span class="template-icon ${c}">${icon(i)}</span><strong>${t}</strong><span>${d}</span></button>`).join('')}</div><div class="workspace-footer">${icon('link')} Your workspace stays on this device. You choose what to send.</div>`}</div>
  </div>`;
}
function composer() {
  return `<form id="composer" class="composer ${state.busy?'is-busy':''}"><label class="sr-only" for="prompt">Your message to the AI team</label><textarea id="prompt" name="prompt" rows="3" placeholder="What are we working on today?" maxlength="16000" ${state.busy?'disabled':''}></textarea>${state.attachment?`<div class="attachment-chip">${icon('attach')}${esc(state.attachment.name)}<button type="button" class="icon-btn" data-action="remove-attachment" aria-label="Remove attachment">${icon('close')}</button></div>`:''}<div class="composer-toolbar"><div class="composer-controls"><button type="button" class="icon-btn" data-action="attach" aria-label="Attach a text file" ${state.busy?'disabled':''}>${icon('attach')}</button><span class="control-divider"></span><div class="select-wrap">${icon('team')}<select id="mode-select" aria-label="Collaboration mode" ${state.busy?'disabled':''}><option value="collaborate" ${state.mode==='collaborate'?'selected':''}>Collaborate</option><option value="roundtable" ${state.mode==='roundtable'?'selected':''}>Roundtable</option><option value="solo" ${state.mode==='solo'?'selected':''}>Solo</option></select>${icon('chevron')}</div><div class="select-wrap depth-select">${icon(state.depth==='fast'?'bolt':'spark')}<select id="depth-select" aria-label="Working depth" ${state.busy||state.mode==='solo'?'disabled':''}><option value="fast" ${state.depth==='fast'?'selected':''}>Fast</option><option value="deep" ${state.depth==='deep'?'selected':''}>Deep review</option></select>${icon('chevron')}</div></div>${state.busy?`<button type="button" class="run-btn stop-btn" data-action="stop">${icon('stop')} Stop</button>`:`<button type="submit" class="run-btn">${icon('spark')}<span>Let’s work</span></button>`}</div><input id="file-input" type="file" accept=".txt,.md,.csv,.json,.js,.ts,.py,.html,.css,.log" hidden></form><div class="composer-hint"><span>${state.mode==='solo'?'One model, focused on your question.':state.mode==='roundtable'?'Each AI builds on the previous contribution.':state.depth==='deep'?'Parallel ideas, mutual review, then one shared answer.':'Independent ideas in parallel, then one shared answer.'}</span><span>Enter to send · Shift + Enter for a new line</span></div>`;
}
function messageCard(m) {
  if(m.role==='user') return `<article class="message user-message"><span class="user-icon">Y</span><div class="message-body"><div class="message-meta"><strong>You</strong><span>${date(m.created)}</span></div><div class="markdown">${markdown(m.content)}</div></div></article>`;
  const a=AGENTS.find(a=>a.id===m.agent)||AGENTS[0];
  const final=m.phase==='Team answer';
  return `<article class="message ${final?'final-message':''} ${m.error?'error-message':''}">${final?`<span class="avatar nexus-avatar"><img src="./icon.svg" alt=""></span>`:avatar(a)}<div class="message-body"><div class="message-meta"><strong>${final?'Team answer':esc(a.name)}</strong><span class="phase-label">${esc(m.phase || 'Contribution')}</span>${m.model?`<span class="model-meta" title="${esc(m.model)}">${esc(m.model.split('/')[1])}</span>`:''}</div><div class="markdown">${markdown(m.content)}</div>${!m.error?`<div class="message-actions"><button data-action="copy-message" data-id="${esc(m.id)}">${icon('copy')} Copy</button><button data-action="message-task" data-id="${esc(m.id)}">${icon('plus')} Make a task</button></div>`:''}</div></article>`;
}
function runStatus() {
  return `<div class="run-status"><span class="spinner"></span><span>${Object.values(state.live).some(x=>x.phase==='Synthesis')?'Bringing the team’s ideas together…':'Your team is working…'}</span><span>${Object.values(state.live).filter(x=>x.status==='done').length} responses</span></div>`;
}
function teamPanel() {
  return `<aside class="team-panel"><div class="panel-heading"><h2>Your team</h2><span class="number-badge">${state.selected.length}</span><button class="icon-btn" data-action="nav" data-view="team" aria-label="Manage team">${icon('settings')}</button></div><p class="panel-intro">A few different perspectives.<br>A much stronger answer.</p><div class="team-roster">${selected().map((a,i)=>{const live=state.live[a.id];return `<div class="roster-card">${avatar(a)}<div class="roster-info"><strong>${esc(a.name)}${i===0?'<span class="lead-tag">Lead</span>':''}</strong><span>${esc(a.role)} <b>·</b> ${esc(a.provider)}</span></div>${live?.status==='working'?'<span class="mini-spinner" title="Working"></span>':live?.status==='error'?'<span class="agent-error" title="Request failed">!</span>':live?.status==='done'?icon('check','done-check'):'<span class="selected-dot" title="Selected"></span>'}${live?`<small class="agent-phase">${esc(live.phase)}</small>`:''}</div>`;}).join('')}</div><button class="add-model" data-action="nav" data-view="team">${icon('plus')} Customize your team</button><div class="panel-divider"></div><div class="flow-heading"><span class="eyebrow">HOW THEY WORK TOGETHER</span>${icon('spark')}</div><div class="workflow"><div><span class="flow-node">${icon('idea')}</span><p><strong>Think independently</strong><span>Fresh ideas from every angle.</span></p></div><div><span class="flow-node">${icon('chat')}</span><p><strong>Build on each other</strong><span>Shared context. Smarter insights.</span></p></div><div><span class="flow-node">${icon('check')}</span><p><strong>Move things forward</strong><span>One answer. Clear next steps.</span></p></div></div><div class="session-task-box"><div><strong>Session tasks</strong><button class="icon-btn" data-action="add-task" aria-label="Add task">${icon('plus')}</button></div>${state.tasks.filter(t=>t.session===state.current && state.current).length?state.tasks.filter(t=>t.session===state.current).slice(0,4).map(t=>`<button class="mini-task" data-action="edit-task" data-id="${esc(t.id)}"><span class="task-check ${t.status==='done'?'checked':''}">${t.status==='done'?icon('check'):''}</span>${esc(t.title)}</button>`).join(''):'<p>Good ideas become next steps.<br>Your team’s tasks will appear here.</p>'}</div><div class="team-panel-bottom"><span class="tiny-spark">✧</span> A whole team in your corner.</div></aside>`;
}
function taskBoard() {
  const filtered=state.tasks.filter(t=>`${t.title} ${t.description}`.toLowerCase().includes(state.taskFilter.toLowerCase()));
  return `<div class="full-page"><div class="page-heading"><div><span class="eyebrow">FROM IDEAS TO ACTION</span><h1>Make good things happen.</h1><p>A shared plan for you and your AI team.</p></div><button class="primary-btn" data-action="add-task">${icon('plus')} New task</button></div><div class="page-toolbar"><div class="search-field">${icon('search')}<input id="task-search" placeholder="Find a task…" value="${esc(state.taskFilter)}" aria-label="Find a task"></div><span>${state.tasks.filter(t=>t.status==='done').length} of ${state.tasks.length} complete</span></div><div class="kanban">${[['todo','To do'],['progress','In progress'],['done','Done']].map(([s,n])=>`<section class="kanban-column" data-status="${s}"><div class="kanban-heading"><span class="column-indicator ${s}"></span><h2>${n}</h2><span>${filtered.filter(t=>t.status===s).length}</span><button class="icon-btn" data-action="add-task" data-status="${s}" aria-label="Add task to ${n}">${icon('plus')}</button></div><div class="kanban-cards">${filtered.filter(t=>t.status===s).map(taskCard).join('')||`<div class="empty-column">${icon(s==='done'?'check':s==='progress'?'bolt':'tasks')}<strong>${s==='done'?'Room for a win.':s==='progress'?'Ready when you are.':'Start with one next step.'}</strong><span>${s==='done'?'Completed tasks land here.':s==='progress'?'Move a task here to get going.':'Add a task or create one with your team.'}</span></div>`}</div></section>`).join('')}</div></div>`;
}
function taskCard(t) {
  const a=AGENTS.find(a=>a.name===t.assignee);
  return `<article class="task-card" draggable="true" data-task="${esc(t.id)}"><div class="task-card-top"><span class="priority ${esc(t.priority)}">${esc(t.priority)} priority</span><button class="icon-btn" data-action="edit-task" data-id="${esc(t.id)}" aria-label="Edit task">${icon('pen')}</button></div><button class="task-title" data-action="edit-task" data-id="${esc(t.id)}">${esc(t.title)}</button>${t.description?`<p>${esc(t.description.slice(0,160))}</p>`:''}<div class="task-card-footer"><span class="task-owner">${a?avatar(a,'tiny'):'<span class="tiny-user">Y</span>'}${esc(t.assignee)}</span><select class="task-status" data-id="${esc(t.id)}" aria-label="Status for ${esc(t.title)}">${[['todo','To do'],['progress','In progress'],['done','Done']].map(([v,n])=>`<option value="${v}" ${t.status===v?'selected':''}>${n}</option>`).join('')}</select></div><button class="task-work" data-action="work-task" data-id="${esc(t.id)}">${icon('spark')} Work on this with AI</button></article>`;
}
function teamPage() {
  return `<div class="full-page"><div class="page-heading"><div><span class="eyebrow">DIFFERENT STRENGTHS. SHARED CONTEXT.</span><h1>Build your brilliant team.</h1><p>Choose your collaborators. Give every mind a role.</p></div><button class="secondary-btn" data-action="settings">${icon('link')} ${state.key?'Manage connection':'Connect models'}</button></div><div class="team-info">${icon('team')}<p>The first selected model leads the synthesis. ${state.mode==='solo'?'Solo uses only your lead.':'Each selected model receives your prompt and shared conversation.'} <strong>${state.selected.length} selected.</strong></p></div><div class="model-grid">${AGENTS.map(base=>{const a=agent(base.id), included=state.selected.includes(a.id); return `<article class="model-card ${included?'included':''}"><div class="model-card-top">${avatar(a)}<button class="toggle ${included?'on':''}" data-action="toggle-agent" data-id="${a.id}" role="switch" aria-checked="${included}" aria-label="Include ${a.name}" ${state.busy?'disabled':''}><span></span></button></div><h2>${a.name}<span>${a.provider}</span></h2><p>${a.description}</p><label>Team role<input class="agent-role" data-id="${a.id}" value="${esc(a.role)}" maxlength="60" ${state.busy?'disabled':''}></label><label>Model<select class="model-select" data-id="${a.id}" ${state.busy?'disabled':''}>${modelOptions(a)}</select></label><div class="model-bottom"><span>${included?'On your team':'Available to add'}</span>${state.selected[0]===a.id?'<span class="lead-badge">Team lead</span>':included?`<button data-action="make-lead" data-id="${a.id}" ${state.busy?'disabled':''}>Make lead</button>`:''}</div></article>`;}).join('')}</div><p class="catalog-note">${state.catalog.length?`${state.catalog.length} text models loaded from the live OpenRouter catalog.`:state.catalogError||'Loading the live model catalog…'} Models and pricing depend on your OpenRouter account. <a href="https://openrouter.ai/models" target="_blank" rel="noopener noreferrer">Browse pricing</a></p></div>`;
}
function modelOptions(a) {
  const list=state.catalog.filter(m=>m.id.startsWith(a.prefix));
  if(!list.some(m=>m.id===a.model)) list.unshift({id:a.model,name:a.model});
  return list.map(m=>`<option value="${esc(m.id)}" ${m.id===a.model?'selected':''}>${esc(m.name)}</option>`).join('');
}
function sessionsPage() {
  const list=state.sessions.filter(s=>s.title.toLowerCase().includes(state.sessionFilter.toLowerCase()));
  return `<div class="full-page"><div class="page-heading"><div><span class="eyebrow">PICK UP WHERE YOU LEFT OFF</span><h1>A home for your ideas.</h1><p>Every conversation, contribution, and shared answer.</p></div><button class="primary-btn" data-action="new">${icon('plus')} New session</button></div><div class="page-toolbar"><div class="search-field">${icon('search')}<input id="session-search" placeholder="Find a session…" value="${esc(state.sessionFilter)}" aria-label="Find a session"></div><button class="text-btn" data-action="export-all">${icon('download')} Export workspace</button></div><div class="sessions-list">${list.length?list.map(s=>`<article class="session-card"><span class="session-icon">${icon('chat')}</span><button data-action="session" data-id="${esc(s.id)}"><strong>${esc(s.title)}</strong><span>${date(s.created)} · ${s.messages.length} messages · ${s.example?'Example':esc(s.status || 'Saved')}</span></button><div class="avatar-stack">${(s.agents||[]).slice(0,3).map(id=>avatar(agent(id),'small')).join('')}</div><button class="icon-btn" data-action="delete-session" data-id="${esc(s.id)}" aria-label="Delete session">${icon('trash')}</button></article>`).join(''):`<div class="empty-state">${icon('chat')}<h2>${state.sessionFilter?'No matching sessions.':'Your next great idea starts here.'}</h2><p>Start a conversation and it will be saved automatically.</p><button class="primary-btn" data-action="new">Start a session</button></div>`}</div></div>`;
}
function scrollConversation() { requestAnimationFrame(()=>{const c=$('#conversation');if(c)c.scrollTop=c.scrollHeight;}); }
function showModal(kind, data={}) {
  state.modal={kind,...data};
  let body='';
  if(kind==='settings') body=`<div class="modal-icon">${icon('link')}</div><h2>Connect your AI team.</h2><p>One OpenRouter key connects all the models in your lab.</p><div class="connection-models">${AGENTS.map(a=>avatar(a,'small')).join('')}<span>6 AI families. One connection.</span></div><form id="connection-form"><label for="api-key">OpenRouter API key</label><input id="api-key" type="password" placeholder="sk-or-v1-…" autocomplete="off" spellcheck="false" required><p class="field-note">Your key stays in memory in this tab and is sent only to OpenRouter. Reconnect after refreshing.</p><div id="connection-error" class="form-error" role="alert"></div><button class="primary-btn wide" type="submit">${icon('link')} ${state.key?'Replace connection':'Connect models'}</button></form>${state.key?'<button class="text-btn disconnect" data-action="disconnect">Disconnect current key</button>':''}<div class="modal-info"><strong>Bring your own API access</strong><p>OpenRouter usage is billed to your account. ChatGPT, Claude, and other chat subscriptions don’t include this API access. Team runs use several model requests.</p><a href="https://openrouter.ai/settings/keys" target="_blank" rel="noopener noreferrer">Get an OpenRouter key</a><span> · </span><a href="https://openrouter.ai/models" target="_blank" rel="noopener noreferrer">View model pricing</a></div>`;
  if(kind==='task') {
    const t=state.tasks.find(t=>t.id===data.id)||{title:data.title||'',description:data.description||'',assignee:'You',priority:'medium',status:data.status||'todo'};
    body=`<span class="eyebrow">A CLEAR NEXT STEP</span><h2>${data.id?'Edit your task.':'Make an idea actionable.'}</h2><form id="task-form"><label for="task-title">Task title</label><input id="task-title" required maxlength="180" value="${esc(t.title)}" placeholder="What needs to happen?"><label for="task-description">Details</label><textarea id="task-description" rows="4" maxlength="10000" placeholder="Context, requirements, or a definition of done…">${esc(t.description)}</textarea><div class="form-grid"><label>Assigned to<select id="task-assignee">${['You',...AGENTS.map(a=>a.name)].map(n=>`<option ${n===t.assignee?'selected':''}>${n}</option>`).join('')}</select></label><label>Priority<select id="task-priority">${['low','medium','high'].map(p=>`<option value="${p}" ${p===t.priority?'selected':''}>${p[0].toUpperCase()+p.slice(1)}</option>`).join('')}</select></label></div><label>Status<select id="task-form-status">${[['todo','To do'],['progress','In progress'],['done','Done']].map(([v,n])=>`<option value="${v}" ${t.status===v?'selected':''}>${n}</option>`).join('')}</select></label><p class="field-note">An AI assignee is a collaborator for drafting and reasoning. Use “Work on this with AI” to start; mark tasks done when the work is complete.</p><div class="modal-actions">${data.id?`<button type="button" class="danger-btn" data-action="delete-task" data-id="${esc(data.id)}">${icon('trash')} Delete</button>`:''}<button type="submit" class="primary-btn">${icon('check')} Save task</button></div></form>`;
  }
  if(kind==='how') body=`<div class="modal-icon">${icon('spark')}</div><h2>A little collective intelligence.</h2><p>Nexus gives your favorite models a shared place to think.</p><div class="how-step"><strong>Collaborate</strong><p>Models answer in parallel. Your lead combines their contributions into one answer and proposes tasks.</p></div><div class="how-step"><strong>Roundtable</strong><p>Models speak in sequence, each seeing the earlier contributions. Your lead brings the discussion together.</p></div><div class="how-step"><strong>Deep review</strong><p>Adds a parallel round where models review everyone’s contributions before synthesis. Fast uses fewer requests.</p></div><div class="how-step"><strong>You stay in the loop</strong><p>Edit tasks, add context, and send follow-ups. Models can reason and draft; they don’t execute code, browse, or operate external apps here.</p></div><button class="primary-btn wide" data-action="close-modal">Got it. Let’s make something.</button>`;
  if(kind==='search') body=`<h2>Find your next thought.</h2><div class="search-field modal-search">${icon('search')}<input id="global-search" placeholder="Search sessions and tasks…" autofocus></div><div id="search-results"><p class="field-note">Start typing to search this device’s workspace.</p></div>`;
  if(kind==='confirm') body=`<h2>${esc(data.title)}</h2><p>${esc(data.text)}</p><div class="modal-actions"><button class="secondary-btn" data-action="close-modal">Keep it</button><button class="danger-btn" data-action="confirm-delete">Delete session</button></div>`;
  $('#modal-root').innerHTML=`<div class="modal-backdrop"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><button class="modal-close icon-btn" data-action="close-modal" aria-label="Close dialog">${icon('close')}</button>${body}</section></div>`;
  const title=$('.modal h2');if(title)title.id='modal-title';
  requestAnimationFrame(()=>$('.modal input, .modal button:not(.modal-close)')?.focus());
}
function closeModal() { $('#modal-root').innerHTML=''; state.modal=null; }
async function loadCatalog() {
  try {
    const r=await fetch('https://openrouter.ai/api/v1/models',{signal:AbortSignal.timeout(20000)});
    if(!r.ok)throw new Error();
    const data=await r.json();
    state.catalog=data.data.filter(m=>!m.id.includes(':batch') && (m.architecture?.output_modalities?.includes('text') || m.architecture?.modality?.endsWith('->text')) && !m.architecture?.output_modalities?.some(type=>type!=='text'));
    state.catalog.sort((a,b)=>a.name.localeCompare(b.name));
    for(const base of AGENTS) {
      const a=agent(base.id);
      if(!state.catalog.some(m=>m.id===a.model)) {
        const replacement=state.catalog.find(m=>m.id.startsWith(a.prefix) && !m.id.includes(':'));
        if(replacement)state.config[a.id]={...state.config[a.id],model:replacement.id};
      }
    }
    save();
  } catch { state.catalogError='The live catalog is unavailable. Saved model IDs are still available; check their availability in OpenRouter.'; }
  if(state.view==='team')shell();
}
async function sendPrompt(override) {
  if(state.busy)return;
  const text=(override || state.prompt).trim();
  if(!text)return toast('Give your team something to work on.');
  if(!state.key){showModal('settings');return;}
  if(!state.selected.length)return toast('Select at least one model in AI team.');
  if(current()?.example)state.current=null;
  const team=selected().map(a=>({...a}));
  const mode=state.mode,depth=state.depth,key=state.key;
  let session=current();
  if(!session){session={id:uid(),title:text.slice(0,62),created:Date.now(),messages:[],agents:state.selected.slice(),status:'saved'};state.sessions.unshift(session);state.current=session.id;}
  const history=session.messages.filter(m=>!m.error && (m.role==='user'||m.phase==='Team answer'||m.phase==='Answer')).map(m=>({role:m.role,content:m.content}));
  const prompt=text+(state.attachment?`\n\nAttached text file: ${state.attachment.name}\n\n${state.attachment.content}`:'');
  session.messages.push({id:uid(),role:'user',content:prompt,created:Date.now()});
  session.status='running';session.agents=[...new Set([...session.agents,...state.selected])];
  state.prompt='';state.attachment=null;state.busy=true;state.view='workspace';state.live={};state.controller=new AbortController();save();shell();
  try {
    const result=await runTeam({agents:team,mode,depth,prompt,history,signal:state.controller.signal,request:args=>requestCompletion({...args,key}),onEvent:event=>{
      if(event.type==='working')state.live[event.agent]={status:'working',phase:event.phase};
      if(event.type==='response') {
        state.live[event.agent]={status:'done',phase:event.phase};
        if(event.phase!=='Synthesis')session.messages.push({id:uid(),role:'assistant',agent:event.agent,phase:event.phase,content:event.content,model:event.model,created:Date.now()});
      }
      if(event.type==='error') {
        state.live[event.agent]={status:'error',phase:event.phase};
        session.messages.push({id:uid(),role:'assistant',agent:event.agent,phase:'Request failed',content:event.message,error:true,created:Date.now()});
      }
      save();shell();
    }});
    if(mode!=='solo')session.messages.push({id:uid(),role:'assistant',agent:team[0].id,phase:'Team answer',content:result.answer,created:Date.now()});
    let added=0;
    for(const t of result.tasks) {
      if(!state.tasks.some(x=>x.session===session.id && x.title.toLowerCase()===t.title.toLowerCase())){
        state.tasks.push({...t,id:uid(),status:'todo',session:session.id,created:Date.now(),assignee:['You',...AGENTS.map(a=>a.name)].includes(t.assignee)?t.assignee:'You'});added++;
      }
    }
    session.status='complete';
    if(added)toast(`${added} next steps added to your task board.`);
  } catch(error) {
    const stopped=state.controller.signal.aborted;
    session.status=stopped?'stopped':'needs attention';
    session.messages.push({id:uid(),role:'assistant',agent:team[0].id,phase:stopped?'Stopped':'Run incomplete',error:true,content:stopped?'You stopped this run. Completed contributions have been kept.':'The run could not finish. '+error.message,created:Date.now()});
  } finally {state.busy=false;state.controller=null;save();shell();}
}
function newSession(){if(state.busy)return toast('Stop the current run before starting a new session.');state.current=null;state.prompt='';state.attachment=null;state.live={};state.view='workspace';shell();window.scrollTo(0,0);$('#prompt')?.focus({preventScroll:true});}
function startExample(){
  if(state.busy)return toast('Finish or stop your current run first.');
  const s={id:uid(),title:'A smarter morning routine',example:true,created:Date.now(),agents:['gpt','claude','deepseek'],status:'example',messages:[]};
  const add=(role,agent,phase,content)=>s.messages.push({id:uid(),role,agent,phase,content,created:Date.now()});
  add('user',null,null,'Help me design a 30-minute morning routine that helps me focus. Keep it realistic and make a plan together.');
  add('assistant','gpt','Contribution','**Start small, protect your attention.**\nI suggest 5 minutes of movement, 5 minutes to get ready, and 20 minutes of focused work. Choose your first task the night before so you don’t spend the morning deciding.');
  add('assistant','claude','Discussion','ChatGPT’s plan has a useful focus block. I’d add a buffer: a routine that needs perfect timing will break on a busy morning. Make movement optional on rushed days and keep one essential step: choose a single priority.');
  add('assistant','deepseek','Discussion','Building on Claude’s buffer idea, use a 5 / 5 / 15 / 5 split. The last 5 minutes absorb interruptions. A simple checklist is enough; no new productivity app needed.');
  add('assistant','gpt','Team answer','## Your 30-minute morning reset\n- **5 min:** Water, daylight, and a little movement.\n- **5 min:** Get ready and choose one meaningful priority.\n- **15 min:** Work on that priority with notifications off.\n- **5 min:** Buffer time, then note your next step.\n\n**On a rushed day:** Choose your priority and do just 5 minutes of focused work. Try this for one week, then adjust what feels unrealistic.\n\nThe team combined a focused work block with a buffer so the routine is easier to keep.');
  state.sessions.unshift(s);state.current=s.id;state.view='workspace';state.live={};state.prompt='';state.attachment=null;save();shell();window.scrollTo(0,0);
}
function download(name,content,type='application/json'){const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function globalSearch(q) {
  q=q.toLowerCase().trim();
  const results=[...state.sessions.filter(s=>`${s.title} ${s.messages.map(m=>m.content).join(' ')}`.toLowerCase().includes(q)).slice(0,6).map(s=>({action:'session',id:s.id,title:s.title,type:'Session'})),...state.tasks.filter(t=>`${t.title} ${t.description}`.toLowerCase().includes(q)).slice(0,6).map(t=>({action:'edit-task',id:t.id,title:t.title,type:'Task'}))];
  $('#search-results').innerHTML=q?(results.map(r=>`<button class="search-result" data-action="${r.action}" data-id="${esc(r.id)}"><span>${esc(r.title)}</span><small>${r.type}</small></button>`).join('')||'<p class="field-note">No matching ideas yet.</p>'):'<p class="field-note">Start typing to search this device’s workspace.</p>';
}

document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-action]');
  if(!b)return;
  e.preventDefault();
  const a=b.dataset.action,id=b.dataset.id;
  if(a==='nav'){state.view=b.dataset.view;shell();window.scrollTo(0,0);}
  if(a==='new')newSession();
  if(a==='menu')document.body.classList.toggle('menu-open');
  if(a==='settings')showModal('settings');
  if(a==='how')showModal('how');
  if(a==='search')showModal('search');
  if(a==='close-modal')closeModal();
  if(a==='template'){state.prompt=b.dataset.prompt;$('#prompt').value=state.prompt;$('#prompt').focus();}
  if(a==='example')startExample();
  if(a==='session'){closeModal();state.current=id;state.view='workspace';shell();window.scrollTo(0,0);}
  if(a==='add-task')showModal('task',{status:b.dataset.status});
  if(a==='edit-task')showModal('task',{id});
  if(a==='toggle-agent'){
    if(state.busy)return;
    if(state.selected.includes(id)){if(state.selected.length===1)return toast('Keep at least one model on your team.');state.selected=state.selected.filter(x=>x!==id);}else state.selected.push(id);
    save();shell();
  }
  if(a==='make-lead'){if(state.busy)return;state.selected=[id,...state.selected.filter(x=>x!==id)];save();shell();}
  if(a==='stop'){state.controller?.abort();toast('Stopping the run…');}
  if(a==='attach')$('#file-input')?.click();
  if(a==='remove-attachment'){state.attachment=null;shell();}
  if(a==='disconnect'){state.controller?.abort();state.key='';closeModal();shell();toast('Disconnected. Your saved work is still here.');}
  if(a==='copy-message'){
    const m=current()?.messages.find(m=>m.id===id);
    if(m)try{await navigator.clipboard.writeText(m.content);toast('Copied to clipboard.');}catch{toast('Clipboard access is unavailable in this browser. Export the session instead.');}
  }
  if(a==='message-task'){const m=current()?.messages.find(m=>m.id===id);if(m)showModal('task',{description:m.content.slice(0,10000)});}
  if(a==='delete-task'){state.tasks=state.tasks.filter(t=>t.id!==id);save();closeModal();shell();toast('Task deleted.');}
  if(a==='work-task'){
    if(state.busy)return toast('Finish or stop your current run first.');
    const t=state.tasks.find(t=>t.id===id);if(!t)return;
    state.current=null;state.view='workspace';state.prompt=`Help me work on this task: ${t.title}\n\n${t.description}\n\nDraft the work, explain any steps I need to carry out, and review the result together.`;
    t.status='progress';save();shell();$('#prompt')?.focus();toast('Task moved to In progress. Review the prompt and send it to your team.');
  }
  if(a==='export-session'){
    const s=current();if(!s)return;
    download('nexus-session.md',`# ${s.title}\n\n${s.example?'Illustrative example session.\n\n':''}${s.messages.map(m=>`## ${m.role==='user'?'You':m.phase==='Team answer'?'Team answer':AGENTS.find(a=>a.id===m.agent)?.name||'AI'}${m.phase?' · '+m.phase:''}\n\n${m.content}`).join('\n\n---\n\n')}`,'text/markdown');
  }
  if(a==='export-all')download('nexus-workspace.json',JSON.stringify({exported:new Date().toISOString(),sessions:state.sessions,tasks:state.tasks,config:state.config},null,2));
  if(a==='delete-session'){if(state.sessions.find(s=>s.id===id)?.status==='running')return toast('Stop this run before deleting its session.');showModal('confirm',{id,title:'Delete this session?',text:'This removes its saved conversation from this device. Tasks created from it will stay on your board.'});}
  if(a==='confirm-delete'){const sid=state.modal.id;state.sessions=state.sessions.filter(s=>s.id!==sid);if(state.current===sid)state.current=null;closeModal();save();shell();}
  if(a==='nav'||a==='new'||a==='session')document.body.classList.remove('menu-open');
});
document.addEventListener('input',e=>{
  if(e.target.id==='prompt')state.prompt=e.target.value;
  if(e.target.id==='global-search')globalSearch(e.target.value);
  if(e.target.id==='task-search'){state.taskFilter=e.target.value;const p=e.target.selectionStart;shell();$('#task-search').focus();$('#task-search').setSelectionRange(p,p);}
  if(e.target.id==='session-search'){state.sessionFilter=e.target.value;const p=e.target.selectionStart;shell();$('#session-search').focus();$('#session-search').setSelectionRange(p,p);}
});
document.addEventListener('change',async e=>{
  const el=e.target;
  if(el.id==='mode-select'){state.mode=el.value;save();shell();}
  if(el.id==='depth-select'){state.depth=el.value;save();shell();}
  if(el.classList.contains('agent-role')){state.config[el.dataset.id]={...state.config[el.dataset.id],role:el.value.trim()||AGENTS.find(a=>a.id===el.dataset.id).role};save();}
  if(el.classList.contains('model-select')){state.config[el.dataset.id]={...state.config[el.dataset.id],model:el.value};save();}
  if(el.classList.contains('task-status')){const t=state.tasks.find(t=>t.id===el.dataset.id);if(t){t.status=el.value;save();shell();}}
  if(el.id==='file-input'&&el.files[0]){
    const file=el.files[0];
    if(file.size>100000)return toast('Choose a text file smaller than 100 KB.');
    if(!/\.(txt|md|csv|json|js|ts|py|html|css|log)$/i.test(file.name))return toast('Please choose a supported text or code file.');
    state.attachment={name:file.name,content:await file.text()};shell();toast('Text attached. It will be sent with your next message.');
  }
});
document.addEventListener('submit',async e=>{
  if(e.target.id==='composer'){e.preventDefault();sendPrompt();}
  if(e.target.id==='task-form'){
    e.preventDefault();const title=$('#task-title').value.trim();if(!title)return;
    const id=state.modal.id,t=state.tasks.find(t=>t.id===id),fields={title,description:$('#task-description').value.trim(),assignee:$('#task-assignee').value,priority:$('#task-priority').value,status:$('#task-form-status').value};
    if(t)Object.assign(t,fields);else state.tasks.unshift({...fields,id:uid(),created:Date.now(),session:state.current});
    save();closeModal();shell();toast(t?'Task updated.':'Task added to your board.');
  }
  if(e.target.id==='connection-form'){
    e.preventDefault();const key=$('#api-key').value.trim();if(!key)return;
    const button=e.target.querySelector('button');button.disabled=true;button.textContent='Checking connection…';$('#connection-error').textContent='';
    try {
      const r=await fetch('https://openrouter.ai/api/v1/key',{headers:{Authorization:`Bearer ${key}`},signal:AbortSignal.timeout(20000)});
      if(!r.ok)throw new Error(r.status===401?'That key was not accepted. Check it and try again.':`Could not verify the key (${r.status}). Try again.`);
      const data=await r.json();if(data.error)throw new Error(data.error.message||'Could not verify your key.');
      state.key=key;closeModal();shell();toast('Connected. Your team is ready to work.');
    }catch(error){if($('#connection-error'))$('#connection-error').textContent=error.message;button.disabled=false;button.innerHTML=icon('link')+' Connect models';}
  }
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && state.modal)closeModal();
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();showModal('search');}
  if(e.target.id==='prompt'&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();sendPrompt();}
  if(e.key==='Tab' && state.modal){
    const all=[...document.querySelectorAll('.modal button:not([disabled]),.modal input,.modal textarea,.modal select,.modal a')].filter(x=>x.offsetParent!==null);
    if(e.shiftKey&&document.activeElement===all[0]){e.preventDefault();all.at(-1)?.focus();}
    if(!e.shiftKey&&document.activeElement===all.at(-1)){e.preventDefault();all[0]?.focus();}
  }
});
document.addEventListener('dragstart',e=>{const card=e.target.closest('[data-task]');if(card)e.dataTransfer.setData('text/plain',card.dataset.task);});
document.addEventListener('dragover',e=>{const col=e.target.closest('.kanban-column');if(col){e.preventDefault();col.classList.add('drag-over');}});
document.addEventListener('dragleave',e=>{const col=e.target.closest('.kanban-column');if(col&&!col.contains(e.relatedTarget))col.classList.remove('drag-over');});
document.addEventListener('drop',e=>{const col=e.target.closest('.kanban-column');if(!col)return;e.preventDefault();const t=state.tasks.find(t=>t.id===e.dataTransfer.getData('text/plain'));if(t){t.status=col.dataset.status;save();shell();}});
window.addEventListener('beforeunload',e=>{if(state.busy){e.preventDefault();e.returnValue='';}});
shell();
loadCatalog();
