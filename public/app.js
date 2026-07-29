// ================================
// Daily Load — Frontend
// ================================

const CATEGORIES = [
  { id: "code", label: "Coding", color: "#00D4AA", icon: "⌨️" },
  { id: "meeting", label: "Meeting", color: "#7B68EE", icon: "📞" },
  { id: "trading", label: "Charts", color: "#FFB020", icon: "📊" },
  { id: "learning", label: "Learning", color: "#FF6B9D", icon: "📖" },
  { id: "other", label: "Other", color: "#888", icon: "📌" },
];

const TIME_OPTIONS = [
  { label: "15m", value: 0.25 },
  { label: "30m", value: 0.5 },
  { label: "1h", value: 1 },
  { label: "1.5h", value: 1.5 },
  { label: "2h", value: 2 },
  { label: "3h", value: 3 },
  { label: "4h", value: 4 },
];

// --- State ---
let state = {
  tasks: [],
  history: [],
  capacity: 6,
  activeTab: "today",
  selectedCategory: "code",
  selectedHours: 1,
  insight: null,
  insightLoading: false,
  weeklyInsight: null,
  weeklyLoading: false,
  modalDay: null,
  notifAsked: false,
};

// --- API helpers ---
async function api(path, opts = {}) {
  const res = await fetch(`/api${path}`, {
    headers: { "Content-Type": "application/json" },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  return res.json();
}

// --- Data loading ---
async function loadTasks() {
  state.tasks = await api("/tasks");
  render();
}

async function loadHistory() {
  state.history = await api("/days?limit=30");
  render();
}

async function loadCapacity() {
  const res = await api("/settings/capacity");
  if (res.value) state.capacity = res.value;
  render();
}

// --- Actions ---
async function addTask(title) {
  if (!title.trim()) return;
  await api("/tasks", {
    method: "POST",
    body: {
      title: title.trim(),
      category: state.selectedCategory,
      hours: state.selectedHours,
    },
  });
  await loadTasks();
}

async function toggleTask(id) {
  await api(`/tasks/${id}/toggle`, { method: "PATCH" });
  await loadTasks();
}

async function deleteTask(id) {
  await api(`/tasks/${id}`, { method: "DELETE" });
  await loadTasks();
}

async function archiveDay() {
  state.insightLoading = true;
  state.insight = null;
  render();
  const result = await api("/days/archive", {
    method: "POST",
    body: { capacity: state.capacity },
  });
  state.insight = result.insight || null;
  state.insightLoading = false;
  await loadTasks();
  await loadHistory();
}

async function saveCapacity(val) {
  state.capacity = val;
  await api("/settings/capacity", { method: "PUT", body: { value: val } });
  render();
}

async function getPlanCheck() {
  if (!state.tasks.length) return;
  state.insightLoading = true;
  state.insight = null;
  render();
  const res = await api("/insight/plan", {
    method: "POST",
    body: {
      tasks: state.tasks.map((t) => ({
        title: t.title,
        category: t.category,
        hours: t.hours,
      })),
      capacity: state.capacity,
    },
  });
  state.insight = res.insight;
  state.insightLoading = false;
  render();
}

async function getWeeklyInsight() {
  state.weeklyLoading = true;
  render();
  const res = await api("/insight/weekly");
  state.weeklyInsight = res.insight;
  state.weeklyLoading = false;
  render();
}

// --- Formatting ---
function fmtHours(h) {
  if (h < 1) return `${Math.round(h * 60)}m`;
  const hrs = Math.floor(h);
  const mins = Math.round((h - hrs) * 60);
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

function fmtDate(dateStr) {
  return new Date(dateStr + "T12:00:00").toLocaleDateString("en-US", {
    weekday: "short", month: "short", day: "numeric",
  });
}

function getCat(id) {
  return CATEGORIES.find((c) => c.id === id) || CATEGORIES[4];
}

// --- Render ---
function render() {
  const app = document.getElementById("app");
  const usedHours = state.tasks.reduce((s, t) => s + t.hours, 0);
  const doneTasks = state.tasks.filter((t) => t.done);
  const activeTasks = state.tasks.filter((t) => !t.done);
  const pct = Math.min((usedHours / state.capacity) * 100, 100);
  const overloaded = usedHours > state.capacity;
  const warning = pct > 75 && !overloaded;
  const barColor = overloaded ? "#FF4757" : warning ? "#FFB020" : "#00D4AA";
  const remaining = Math.max(state.capacity - usedHours, 0);

  const todayStr = new Date().toLocaleDateString("en-US", {
    weekday: "long", month: "short", day: "numeric",
  });

  app.innerHTML = `
    <!-- Notification banner -->
    ${!state.notifAsked && "Notification" in window && Notification.permission === "default" ? `
      <div class="notif-banner" id="notif-banner">
        <span>Enable notifications to stay on track</span>
        <div>
          <button onclick="enableNotifs()">Enable</button>
          <button class="dismiss" onclick="dismissNotif()">×</button>
        </div>
      </div>
    ` : ""}

    <!-- Tabs -->
    <div class="tabs">
      <button class="tab ${state.activeTab === "today" ? "active" : ""}" onclick="switchTab('today')">Today</button>
      <button class="tab ${state.activeTab === "history" ? "active" : ""}" onclick="switchTab('history')">History</button>
      <button class="tab ${state.activeTab === "weekly" ? "active" : ""}" onclick="switchTab('weekly')">Weekly</button>
    </div>

    ${state.activeTab === "today" ? renderToday(todayStr, usedHours, barColor, pct, remaining, overloaded, activeTasks, doneTasks) : ""}
    ${state.activeTab === "history" ? renderHistory() : ""}
    ${state.activeTab === "weekly" ? renderWeekly() : ""}

    ${state.modalDay ? renderModal() : ""}

    <p class="footer">6 hours of focused work beats 12 hours of scattered work. Every time.</p>
  `;
}

function renderToday(todayStr, usedHours, barColor, pct, remaining, overloaded, activeTasks, doneTasks) {
  const capacityLeft = Math.max(state.capacity - usedHours, 0);

  return `
    <div class="header">
      <h1>Today's Load</h1>
      <span class="date">${todayStr}</span>
    </div>

    <div class="capacity-control">
      <span>Capacity:</span>
      <input type="number" id="cap-input" value="${state.capacity}" min="1" max="16" step="0.5"
        onchange="saveCapacity(parseFloat(this.value) || 6)" />
      <span>hrs</span>
      <span style="font-style:italic; margin-left:4px">(chart checks baked in)</span>
    </div>

    <!-- Capacity Bar -->
    <div class="capacity-bar">
      <div class="capacity-labels">
        <span style="color:${barColor}; font-weight:700">${fmtHours(usedHours)} / ${fmtHours(state.capacity)}</span>
        <span style="color:${overloaded ? "#FF4757" : "var(--text-muted)"}">
          ${overloaded ? fmtHours(usedHours - state.capacity) + " over!" : fmtHours(remaining) + " left"}
        </span>
      </div>
      <div class="bar-track">
        <div class="bar-fill" style="width:${pct}%; background:${barColor};
          ${overloaded ? "box-shadow: 0 0 12px " + barColor + "55" : ""}"></div>
      </div>
      ${overloaded ? '<p class="overload-msg">You\'ve packed too much in. Drop something or move it to tomorrow.</p>' : ""}
    </div>

    <!-- Stats -->
    ${state.tasks.length ? `
      <div class="stats">
        <span><strong class="done-count">${doneTasks.length}</strong>/${state.tasks.length} tasks</span>
        <span>·</span>
        <span><strong class="done-count">${fmtHours(doneTasks.reduce((s, t) => s + t.hours, 0))}</strong> done</span>
        <span>·</span>
        <span><strong>${fmtHours(usedHours)}</strong> planned</span>
      </div>
    ` : ""}

    <!-- Add Task -->
    <div class="add-form">
      <input type="text" id="task-input" placeholder="What needs to get done?"
        onkeydown="if(event.key==='Enter')addTask(this.value).then(()=>this.value='')" />

      <div class="cat-row">
        ${CATEGORIES.map((c) => `
          <button class="pill ${state.selectedCategory === c.id ? "active" : ""}"
            style="${state.selectedCategory === c.id
              ? `border-color:${c.color}; background:${c.color}22; color:${c.color}`
              : ""}"
            onclick="state.selectedCategory='${c.id}'; render()">
            ${c.icon} ${c.label}
          </button>
        `).join("")}
      </div>

      <div class="time-row">
        <span class="label">Time:</span>
        ${TIME_OPTIONS.map((t) => `
          <button class="pill ${state.selectedHours === t.value ? "active" : ""}"
            style="${state.selectedHours === t.value
              ? "border-color:var(--accent); background:var(--accent-dim); color:var(--accent)"
              : ""}"
            onclick="state.selectedHours=${t.value}; render()">
            ${t.label}
          </button>
        `).join("")}
      </div>

      <button class="add-btn" onclick="const i=document.getElementById('task-input'); addTask(i.value).then(()=>{i.value=''; i.focus()})">
        Add Task
      </button>
    </div>

    <!-- Active Tasks -->
    ${activeTasks.map((t) => renderTask(t)).join("")}

    <!-- Done Tasks -->
    ${doneTasks.length ? `
      <div class="section-header">Done ✓</div>
      ${doneTasks.map((t) => renderTask(t)).join("")}
    ` : ""}

    <!-- Empty -->
    ${!state.tasks.length ? `
      <div class="empty">
        <div class="icon">📋</div>
        <p>No tasks yet. What's the mission today?</p>
        <p class="sub">Be honest with the time estimates.</p>
      </div>
    ` : ""}

    <!-- Actions -->
    ${state.tasks.length ? `
      <div class="action-row">
        <button class="action-btn primary" onclick="getPlanCheck()">
          🤖 AI Plan Check
        </button>
        <button class="action-btn" onclick="archiveDay()">
          📦 End Day & Archive
        </button>
      </div>
    ` : ""}

    <!-- Insight Panel -->
    ${state.insightLoading ? `
      <div class="insight-panel">
        <div class="label">🤖 DeepSeek</div>
        <div class="loading">Analyzing your load...</div>
      </div>
    ` : ""}
    ${state.insight ? `
      <div class="insight-panel">
        <div class="label">🤖 DeepSeek says</div>
        <div class="text">${state.insight}</div>
      </div>
    ` : ""}
  `;
}

function renderTask(t) {
  const cat = getCat(t.category);
  return `
    <div class="task-item ${t.done ? "done" : ""}">
      <button class="check-btn" style="border-color:${t.done ? cat.color : "var(--border)"}; background:${t.done ? cat.color : "transparent"}"
        onclick="toggleTask('${t._id}')">
        ${t.done ? "✓" : ""}
      </button>
      <div style="flex:1; min-width:0">
        <div class="task-title">${esc(t.title)}</div>
        <div class="task-meta">
          <span style="color:${cat.color}">${cat.icon} ${cat.label}</span>
          <span>·</span>
          <span>${fmtHours(t.hours)}</span>
        </div>
      </div>
      <button class="delete-btn" onclick="deleteTask('${t._id}')">×</button>
    </div>
  `;
}

function renderHistory() {
  return `
    <div class="header">
      <h1>History</h1>
    </div>
    ${!state.history.length ? `
      <div class="empty">
        <div class="icon">📅</div>
        <p>No archived days yet.</p>
        <p class="sub">Finish a day and archive it to start tracking.</p>
      </div>
    ` : ""}
    ${state.history.map((day) => {
      const pct = day.tasksPlanned
        ? Math.round((day.tasksCompleted / day.tasksPlanned) * 100)
        : 0;
      const color = pct >= 80 ? "#00D4AA" : pct >= 50 ? "#FFB020" : "#FF4757";
      return `
        <div class="history-item" onclick="showDayModal('${day.date}')">
          <span class="history-date">${fmtDate(day.date)}</span>
          <div class="history-bar">
            <div class="history-fill" style="width:${pct}%; background:${color}"></div>
          </div>
          <span class="history-pct" style="color:${color}">${pct}%</span>
          <span class="history-detail">${day.tasksCompleted}/${day.tasksPlanned} · ${fmtHours(day.hoursCompleted)}</span>
        </div>
      `;
    }).join("")}
  `;
}

function renderWeekly() {
  return `
    <div class="header">
      <h1>Weekly Review</h1>
    </div>
    <p style="font-size:13px; color:var(--text-muted); margin-bottom:16px">
      Get DeepSeek's take on your week — patterns, wins, and what to fix.
    </p>
    <button class="action-btn primary" style="width:100%" onclick="getWeeklyInsight()">
      🤖 Generate Weekly Review
    </button>
    ${state.weeklyLoading ? `
      <div class="insight-panel" style="margin-top:16px">
        <div class="label">🤖 DeepSeek</div>
        <div class="loading">Crunching the week...</div>
      </div>
    ` : ""}
    ${state.weeklyInsight ? `
      <div class="insight-panel" style="margin-top:16px">
        <div class="label">🤖 Weekly Insight</div>
        <div class="text">${state.weeklyInsight}</div>
      </div>
    ` : ""}
  `;
}

function renderModal() {
  const day = state.modalDay;
  if (!day) return "";
  const pct = day.tasksPlanned
    ? Math.round((day.tasksCompleted / day.tasksPlanned) * 100)
    : 0;

  return `
    <div class="modal-overlay" onclick="if(event.target===this){state.modalDay=null; render()}">
      <div class="modal">
        <button class="modal-close" onclick="state.modalDay=null; render()">×</button>
        <h2>${fmtDate(day.date)} — ${pct}%</h2>
        <div class="stats" style="justify-content:flex-start; padding:0 0 12px">
          <span><strong>${day.tasksCompleted}</strong>/${day.tasksPlanned} tasks</span>
          <span>·</span>
          <span><strong class="done-count">${fmtHours(day.hoursCompleted)}</strong>/${fmtHours(day.hoursPlanned)}</span>
        </div>

        ${(day.tasks || []).map((t) => {
          const cat = getCat(t.category);
          return `
            <div class="task-item ${t.done ? "done" : ""}" style="margin-bottom:6px">
              <span style="color:${t.done ? cat.color : "var(--text-muted)"}; font-size:14px">
                ${t.done ? "✓" : "✗"}
              </span>
              <div style="flex:1">
                <div class="task-title">${esc(t.title)}</div>
                <div class="task-meta">
                  <span style="color:${cat.color}">${cat.icon} ${cat.label}</span>
                  <span>·</span>
                  <span>${fmtHours(t.hours)}</span>
                </div>
              </div>
            </div>
          `;
        }).join("")}

        ${day.insight ? `
          <div class="insight-panel" style="margin-top:16px">
            <div class="label">🤖 Day Review</div>
            <div class="text">${day.insight}</div>
          </div>
        ` : ""}
      </div>
    </div>
  `;
}

// --- Modal ---
async function showDayModal(date) {
  const day = state.history.find((d) => d.date === date);
  if (day) {
    state.modalDay = day;
    render();
  }
}

// --- Tabs ---
function switchTab(tab) {
  state.activeTab = tab;
  if (tab === "history" && !state.history.length) loadHistory();
  render();
}

// --- Notifications ---
async function enableNotifs() {
  state.notifAsked = true;
  try {
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      const reg = await navigator.serviceWorker.ready;
      const res = await fetch("/api/vapid-key");
      const { key } = await res.json();
      if (!key) return;

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(key),
      });

      await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: sub }),
      });
    }
  } catch (e) {
    console.error("Push setup failed:", e);
  }
  render();
}

function dismissNotif() {
  state.notifAsked = true;
  render();
}

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)));
}

// --- Escape HTML ---
function esc(str) {
  const d = document.createElement("div");
  d.textContent = str;
  return d.innerHTML;
}

// --- Register SW ---
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}

// --- Init ---
(async function init() {
  await loadCapacity();
  await loadTasks();
  await loadHistory();
})();
