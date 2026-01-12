// app.js — Todo App (Vanilla JS + LocalStorage)
// 기능: 추가/완료/삭제/수정 + 검색/필터/정렬 + 통계 + 마감일/우선순위 + 저장/복원

const STORAGE_KEY = "minjun_todos_v1";

const $form = document.querySelector("#todo-form");
const $input = document.querySelector("#todo-input");
const $due = document.querySelector("#todo-due");
const $priority = document.querySelector("#todo-priority");

const $list = document.querySelector("#todo-list");
const $search = document.querySelector("#search-input");
const $sort = document.querySelector("#sort-select");
const $filterButtons = document.querySelectorAll(".filter-btn");

const $statTotal = document.querySelector("#stat-total");
const $statActive = document.querySelector("#stat-active");
const $statDone = document.querySelector("#stat-done");

const state = {
  todos: loadTodos(),
  filter: "all", // all | active | done
  query: "",
  sort: "created-desc", // created-desc | created-asc | due-asc | due-desc
};

// ---------- Storage ----------
function saveTodos() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.todos));
}

function loadTodos() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? [];
  } catch {
    return [];
  }
}

// ---------- Utils ----------
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[m]));
}

function parseDateValue(dateStr) {
  // <input type="date"> 값은 "YYYY-MM-DD"
  // 저장은 timestamp(ms). 값이 없으면 null
  if (!dateStr) return null;
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d).getTime();
}

function formatDue(ts) {
  if (!ts) return "";
  const dt = new Date(ts);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function startOfToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

function getDueBadge(ts) {
  if (!ts) return null;

  const today = startOfToday();
  const diffDays = Math.floor((ts - today) / (24 * 60 * 60 * 1000));

  if (diffDays < 0) {
    return { text: "지남", className: "badge-due-over" };
  }
  if (diffDays <= 1) {
    return { text: diffDays === 0 ? "오늘" : "내일", className: "badge-due-soon" };
  }
  return { text: `D-${diffDays}`, className: "badge-due-later" };
}

function priorityLabel(p) {
  if (p === "high") return { text: "중요", className: "badge-priority-high" };
  if (p === "low") return { text: "여유", className: "badge-priority-low" };
  return { text: "보통", className: "badge-priority-mid" };
}

// ---------- Core CRUD ----------
function addTodo(title, dueAt, priority) {
  const trimmed = title.trim();
  if (!trimmed) return;

  const todo = {
    id: crypto.randomUUID(),
    title: trimmed,
    done: false,
    createdAt: Date.now(),
    dueAt: dueAt ?? null,
    priority: priority ?? "mid",
  };

  state.todos.unshift(todo);
  saveTodos();
  render();
}

function toggleTodo(id) {
  state.todos = state.todos.map((t) =>
    t.id === id ? { ...t, done: !t.done } : t
  );
  saveTodos();
  render();
}

function deleteTodo(id) {
  state.todos = state.todos.filter((t) => t.id !== id);
  saveTodos();
  render();
}

function updateTodoTitle(id, newTitle) {
  const trimmed = String(newTitle).trim();
  if (!trimmed) return;

  state.todos = state.todos.map((t) =>
    t.id === id ? { ...t, title: trimmed } : t
  );
  saveTodos();
  render();
}

// ---------- Query / Filter / Sort ----------
function applyFilter(list) {
  if (state.filter === "active") return list.filter((t) => !t.done);
  if (state.filter === "done") return list.filter((t) => t.done);
  return list;
}

function applySearch(list) {
  const q = state.query.trim().toLowerCase();
  if (!q) return list;
  return list.filter((t) => t.title.toLowerCase().includes(q));
}

function applySort(list) {
  const arr = [...list];
  const s = state.sort;

  if (s === "created-desc") {
    arr.sort((a, b) => b.createdAt - a.createdAt);
  } else if (s === "created-asc") {
    arr.sort((a, b) => a.createdAt - b.createdAt);
  } else if (s === "due-asc") {
    // due 없는 애는 뒤로
    arr.sort((a, b) =>  {
      const ad = a.dueAt ?? Infinity;
      const bd = b.dueAt ?? Infinity;
      if (ad !== bd) return ad - bd;
      return b.createdAt - a.createdAt;
    });
  } else if (s === "due-desc") {
    // due 없는 애는 뒤로
    arr.sort((a, b) => {
      const ad = a.dueAt ?? Infinity;
      const bd = b.dueAt ?? Infinity;
      if (ad !== bd) return bd - ad;
      return b.createdAt - a.createdAt;
    });
  }
  return arr;
}

function getVisibleTodos() {
  let list = state.todos;
  list = applyFilter(list);
  list = applySearch(list);
  list = applySort(list);
  return list;
}

// ---------- Render ----------
function renderStats() {
  const total = state.todos.length;
  const done = state.todos.filter((t) => t.done).length;
  const active = total - done;

  $statTotal.textContent = `전체: ${total}`;
  $statActive.textContent = `진행중: ${active}`;
  $statDone.textContent = `완료: ${done}`;
}

function renderList() {
  const visible = getVisibleTodos();

  if (visible.length === 0) {
    $list.innerHTML = `
      <li class="todo" style="justify-content:center;">
        <span style="color: var(--text-sub); font-size: 0.9rem;">표시할 할 일이 없어요</span>
      </li>
    `;
    return;
  }

  $list.innerHTML = visible
    .map((t) => {
      const p = priorityLabel(t.priority);
      const dueBadge = getDueBadge(t.dueAt);

      const dueText = t.dueAt ? formatDue(t.dueAt) : "";
      const dueBadgeHtml = dueBadge
        ? `<span class="badge ${dueBadge.className}">${dueBadge.text}</span>`
        : "";

      return `
        <li class="todo ${t.done ? "done" : ""}" data-id="${t.id}">
          <div class="todo-main">
            <input class="todo-checkbox" type="checkbox" data-action="toggle" data-id="${t.id}" ${
              t.done ? "checked" : ""
            }/>
            <div class="todo-content">
              <div class="todo-title" data-action="edit" data-id="${t.id}" title="더블클릭해서 수정">
                ${escapeHtml(t.title)}
              </div>
              <div class="todo-meta">
                <span class="badge ${p.className}">${p.text}</span>
                ${
                  dueText
                    ? `<span class="badge">마감: ${dueText}</span>${dueBadgeHtml}`
                    : `<span class="badge">마감 없음</span>`
                }
              </div>
            </div>
          </div>

          <div class="todo-actions">
            <button class="btn-complete" data-action="toggle" data-id="${t.id}">
              ${t.done ? "되돌리기" : "완료"}
            </button>
            <button class="btn-delete" data-action="delete" data-id="${t.id}">
              삭제
            </button>
          </div>
        </li>
      `;
    })
    .join("");
}

function render() {
  renderStats();
  renderList();
  syncFilterUI();
}

function syncFilterUI() {
  $filterButtons.forEach((btn) => {
    const isActive = btn.dataset.filter === state.filter;
    btn.classList.toggle("active", isActive);
  });
}

// ---------- Events ----------

// 추가
$form.addEventListener("submit", (e) => {
  e.preventDefault();
  addTodo($input.value, parseDateValue($due.value), $priority.value);
  $input.value = "";
  $due.value = "";
  $priority.value = "mid";
  $input.focus();
});

// 필터
$filterButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    state.filter = btn.dataset.filter;
    render();
  });
});

// 검색
$search.addEventListener("input", () => {
  state.query = $search.value;
  renderList(); // 리스트만 다시 그려도 충분
});

// 정렬
$sort.addEventListener("change", () => {
  state.sort = $sort.value;
  renderList();
});

// 리스트 클릭(버튼/체크박스) — 이벤트 위임
$list.addEventListener("click", (e) => {
  const actionEl = e.target.closest("[data-action]");
  if (!actionEl) return;

  const action = actionEl.dataset.action;
  const id = actionEl.dataset.id;

  if (action === "toggle") toggleTodo(id);
  if (action === "delete") deleteTodo(id);
});

// 제목 수정 — 더블클릭 시 prompt로 수정(간단하지만 확실하게 동작)
$list.addEventListener("dblclick", (e) => {
  const el = e.target.closest('[data-action="edit"]');
  if (!el) return;

  const id = el.dataset.id;
  const current = state.todos.find((t) => t.id === id);
  if (!current) return;

  const next = prompt("할 일을 수정하세요", current.title);
  if (next === null) return; // 취소
  updateTodoTitle(id, next);
});

// 초기 렌더
// 정렬/검색 UI 초기값 동기화
$sort.value = state.sort;
$search.value = state.query;
render();
