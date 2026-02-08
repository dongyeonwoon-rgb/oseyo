(function () {
  "use strict";

  // --- Storage ---
  const STORAGE_KEY = "memo_app_data";

  function loadMemos() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveMemos(memos) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(memos));
  }

  // --- State ---
  let memos = loadMemos();
  let editingId = null;

  // --- DOM refs ---
  const memoList = document.getElementById("memo-list");
  const btnNew = document.getElementById("btn-new");
  const searchInput = document.getElementById("search-input");
  const modalOverlay = document.getElementById("modal-overlay");
  const modalTitle = document.getElementById("modal-title");
  const modalBody = document.getElementById("modal-body");
  const modalDate = document.getElementById("modal-date");
  const btnDelete = document.getElementById("btn-delete");
  const btnSave = document.getElementById("btn-save");

  // --- Helpers ---
  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function formatDate(ts) {
    const d = new Date(ts);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const min = String(d.getMinutes()).padStart(2, "0");
    return `${yyyy}.${mm}.${dd} ${hh}:${min}`;
  }

  function truncate(text, max) {
    if (text.length <= max) return text;
    return text.slice(0, max) + "...";
  }

  // --- Render ---
  function render(filter) {
    const query = (filter ?? searchInput.value).toLowerCase().trim();
    const filtered = memos.filter(
      (m) =>
        m.title.toLowerCase().includes(query) ||
        m.body.toLowerCase().includes(query)
    );

    // Sort by updatedAt descending
    filtered.sort((a, b) => b.updatedAt - a.updatedAt);

    if (filtered.length === 0) {
      memoList.innerHTML = `<p class="empty">${
        query ? "검색 결과가 없습니다." : "메모가 없습니다. 새 메모를 추가하세요!"
      }</p>`;
      return;
    }

    memoList.innerHTML = filtered
      .map(
        (m) => `
      <article class="memo-card" data-id="${m.id}">
        <h2 class="memo-card-title">${escapeHtml(m.title || "제목 없음")}</h2>
        <p class="memo-card-body">${escapeHtml(truncate(m.body, 120))}</p>
        <time class="memo-card-date">${formatDate(m.updatedAt)}</time>
      </article>`
      )
      .join("");
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  // --- Modal ---
  function openModal(memo) {
    editingId = memo ? memo.id : null;
    modalTitle.value = memo ? memo.title : "";
    modalBody.value = memo ? memo.body : "";
    modalDate.textContent = memo ? formatDate(memo.updatedAt) : "";
    btnDelete.style.display = memo ? "inline-block" : "none";
    modalOverlay.classList.remove("hidden");
    modalTitle.focus();
  }

  function closeModal() {
    modalOverlay.classList.add("hidden");
    editingId = null;
  }

  // --- Event handlers ---
  btnNew.addEventListener("click", () => openModal(null));

  memoList.addEventListener("click", (e) => {
    const card = e.target.closest(".memo-card");
    if (!card) return;
    const memo = memos.find((m) => m.id === card.dataset.id);
    if (memo) openModal(memo);
  });

  btnSave.addEventListener("click", () => {
    const title = modalTitle.value.trim();
    const body = modalBody.value.trim();
    if (!title && !body) {
      closeModal();
      return;
    }

    if (editingId) {
      const memo = memos.find((m) => m.id === editingId);
      if (memo) {
        memo.title = title;
        memo.body = body;
        memo.updatedAt = Date.now();
      }
    } else {
      memos.push({
        id: generateId(),
        title: title || "제목 없음",
        body,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    }

    saveMemos(memos);
    render();
    closeModal();
  });

  btnDelete.addEventListener("click", () => {
    if (!editingId) return;
    if (!confirm("이 메모를 삭제하시겠습니까?")) return;
    memos = memos.filter((m) => m.id !== editingId);
    saveMemos(memos);
    render();
    closeModal();
  });

  modalOverlay.addEventListener("click", (e) => {
    if (e.target === modalOverlay) closeModal();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modalOverlay.classList.contains("hidden")) {
      closeModal();
    }
  });

  searchInput.addEventListener("input", () => render());

  // --- Init ---
  render();
})();
