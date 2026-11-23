/* =========================================================
   BA Connects — PRESENTATION LAYER: portal.js
   Shared UI code for: signin.html, signup.html,
   client-dashboard.html, professional-dashboard.html, admin-dashboard.html

   Rules for this file:
     - talks ONLY to BA.services (business layer)
     - no Firebase, no db / auth objects, no BA.data / BA.core
     - owns everything visual: DOM, modals, toasts, theme, tabs, HTML builders

   Load order in every page:
     firebase-app-compat.js, firebase-auth-compat.js, firebase-firestore-compat.js,
     (firebase-storage-compat.js on dashboards),
     Data/firebase.js, Data/repositories.js,
     Business/core.js, auth.js, requests.js, users.js,
     then this file.
   ========================================================= */

const S = BA.services;

/* ---------- 1. Values owned by the business layer (same array/object instances) ---------- */
const SERVICES = S.SERVICES;          // live list, kept in sync by watchServices()
const STAGES = S.STAGES;
const DASHBOARDS = S.DASHBOARDS;
const byNewest = S.byNewest;
const millis = S.millis;
const completion = S.completion;

/* The signed-in user/profile. Pages may still read CURRENT.user / CURRENT.profile. */
const CURRENT = {
  get user() { return S.session.get().user; },
  get profile() { return S.session.get().profile; },
  set profile(p) { S.session.setProfile(p); }
};

/* ---------- 2. Display labels ---------- */
const STATUS = {
  open: ["Open", "ok"],
  in_progress: ["In progress", "info"],
  completed: ["Completed", "done"],
  cancelled: ["Cancelled", "muted"],
  pending: ["Pending", "warn"],
  accepted: ["Accepted", "ok"],
  rejected: ["Declined", "bad"],
  withdrawn: ["Withdrawn", "muted"],
  resolved: ["Resolved", "done"],
  active: ["Active", "ok"],
  suspended: ["Suspended", "bad"],
  delivered: ["Delivered", "warn"],
  disputed: ["Dispute open", "bad"],
  declined: ["Declined", "bad"],
  approved: ["Approved", "ok"],
  review: ["Under review", "warn"],
  report_open: ["Open", "warn"],
  dismissed: ["Dismissed", "muted"],
  available: ["Available", "ok"],
  busy: ["Busy", "warn"]
};

/* ---------- 3. Small helpers ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** Escape text before putting it inside innerHTML (prevents XSS). */
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

const money = (n) =>
  "$" + (Number(n) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const sum = (arr, fn) => arr.reduce((t, x) => t + (Number(fn(x)) || 0), 0);
const toDate = (ts) => (ts && ts.toDate ? ts.toDate() : ts ? new Date(ts) : null);
const fmtDate = (ts) => {
  const d = toDate(ts);
  return d ? d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "Just now";
};
const fmtTime = (ts) => {
  const d = toDate(ts);
  return d ? d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : "";
};
const initials = (name = "") =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || "").join("") || "?";
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function badge(status) {
  const [label, cls] = STATUS[status] || [status, "muted"];
  return `<span class="badge ${cls}">${esc(label)}</span>`;
}

/* ---------- 4. Toast, errors, busy buttons ---------- */
let toastTimer;
function toast(message) {
  let el = $("#toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "toast";
    el.className = "toast";
    el.setAttribute("role", "status");
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 3800);
}

function friendlyError(err) {
  const code = err && err.code;
  if (code === "permission-denied")
    return "Permission denied. Make sure the Firestore rules from firestore.rules are published.";
  if (code === "unavailable" || code === "auth/network-request-failed")
    return "Can't reach the server. Check your internet connection.";
  if (code && code.startsWith("storage/")) {
    if (code === "storage/unauthorized" || code === "storage/unauthenticated")
      return "File upload was blocked by Firebase Storage rules. Publish the rules from storage.rules in the Firebase console (Storage → Rules).";
    if (code === "storage/bucket-not-found" || code === "storage/project-not-found")
      return "Firebase Storage isn't set up for this project yet. Open Storage in the Firebase console and click Get started.";
    if (code === "storage/quota-exceeded") return "Storage quota exceeded for this Firebase project.";
    if (code === "storage/retry-limit-exceeded" || code === "storage/unknown")
      return "The upload failed. Check your connection and that Storage is enabled (and its CORS/rules are set).";
    if (code === "storage/canceled") return "Upload cancelled.";
    return "Upload failed: " + (err.message || code);
  }
  if (code === "failed-precondition") return "Firestore needs an index for this query. Check the browser console for the link.";
  return (err && err.message) || "Something went wrong. Please try again.";
}
function fail(err) {
  console.error(err);
  toast(friendlyError(err));
}

/** Disable a button + show a label while an async job runs. */
async function withBusy(btn, label, job) {
  const original = btn.innerHTML;
  btn.disabled = true;
  btn.textContent = label;
  try {
    return await job();
  } finally {
    btn.disabled = false;
    btn.innerHTML = original;
  }
}

/* ---------- 5. Theme (remembered between pages) ---------- */
const ICON_MOON = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 14.2A8 8 0 0 1 9.8 3.5 8.5 8.5 0 1 0 20.5 14.2Z"/></svg>';
const ICON_SUN = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';

function applyTheme(dark) {
  document.documentElement.classList.toggle("dark", dark);
  try { localStorage.setItem("ba-theme", dark ? "dark" : "light"); } catch (_) {}
  const btn = $("#theme-toggle");
  if (btn) {
    btn.innerHTML = dark ? ICON_SUN : ICON_MOON;
    btn.setAttribute("aria-label", `Switch to ${dark ? "light" : "dark"} mode`);
  }
}
function initTheme() {
  let dark = false;
  try { dark = localStorage.getItem("ba-theme") === "dark"; } catch (_) {}
  applyTheme(dark);
  $("#theme-toggle")?.addEventListener("click", () =>
    applyTheme(!document.documentElement.classList.contains("dark")));
}

/* ---------- 6. Modal ---------- */
let modalEl = null;
function closeModal() {
  if (modalEl) { modalEl.remove(); modalEl = null; }
  document.removeEventListener("keydown", onModalKey);
}
function onModalKey(e) { if (e.key === "Escape") closeModal(); }

/** Opens a modal and returns its body element so you can attach listeners. */
function openModal({ eyebrow = "", title = "", body = "", wide = false }) {
  closeModal();
  modalEl = document.createElement("div");
  modalEl.className = "modal-backdrop";
  modalEl.innerHTML = `
    <div class="auth-modal ${wide ? "wide" : ""}" role="dialog" aria-modal="true">
      <button class="modal-close" type="button" aria-label="Close">×</button>
      ${eyebrow ? `<p class="eyebrow">${esc(eyebrow)}</p>` : ""}
      <h2>${esc(title)}</h2>
      <div class="modal-body">${body}</div>
    </div>`;
  document.body.appendChild(modalEl);
  $(".modal-close", modalEl).addEventListener("click", closeModal);
  modalEl.addEventListener("mousedown", (e) => { if (e.target === modalEl) closeModal(); });
  document.addEventListener("keydown", onModalKey);
  return $(".modal-body", modalEl);
}

/* ---------- 6b. Styled confirmation dialog (replaces window.confirm) ---------- */
const CONFIRM_ICONS = {
  warn: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 10v4M12 17.2v.1"/></svg>',
  trash: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  info: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.1"/></svg>',
  check: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16 9.5"/></svg>'
};

/**
 * Promise-based confirmation card. Resolves true (confirmed) or false (cancelled / Esc / outside click).
 * danger: true  -> red button, focus starts on Cancel.   danger: false -> green button, focus on Confirm.
 */
function confirmDialog({ title, message, confirmLabel = "Confirm", cancelLabel = "Cancel", icon = "warn", danger = true }) {
  return new Promise((resolve) => {
    const prevFocus = document.activeElement;
    const el = document.createElement("div");
    el.className = "modal-backdrop confirm-backdrop";
    el.innerHTML = `
      <div class="auth-modal confirm-box" role="alertdialog" aria-modal="true" aria-labelledby="cf-title" aria-describedby="cf-msg">
        <span class="confirm-icon ${danger ? "danger" : "info"}">${CONFIRM_ICONS[icon] || CONFIRM_ICONS.warn}</span>
        <h2 id="cf-title">${esc(title)}</h2>
        <p id="cf-msg">${esc(message)}</p>
        <div class="modal-actions">
          <button type="button" class="secondary-btn" data-cf="no">${esc(cancelLabel)}</button>
          <button type="button" class="primary-btn ${danger ? "danger-fill" : ""}" data-cf="yes">${esc(confirmLabel)}</button>
        </div>
      </div>`;
    document.body.appendChild(el);

    const finish = (value) => {
      document.removeEventListener("keydown", onKey, true);
      el.remove();
      if (prevFocus && prevFocus.focus) prevFocus.focus();
      resolve(value);
    };
    const onKey = (e) => {
      if (e.key === "Escape") { e.stopImmediatePropagation(); finish(false); }
    };
    document.addEventListener("keydown", onKey, true);
    el.addEventListener("mousedown", (e) => { if (e.target === el) finish(false); });
    el.addEventListener("click", (e) => {
      const b = e.target.closest("[data-cf]");
      if (b) finish(b.dataset.cf === "yes");
    });
    el.querySelector(danger ? '[data-cf="no"]' : '[data-cf="yes"]').focus();
  });
}

/* ---------- 7. Tabs ---------- */
/** Works for the top tab bar (client/pro) AND the admin sidebar: any [data-tab] button. */
function showTab(name) {
  if (!$(`#tab-${name}`)) return;
  $$("[data-tab]").forEach((t) => {
    const on = t.dataset.tab === name;
    t.classList.toggle("active", on);
    if (t.hasAttribute("role")) t.setAttribute("aria-selected", on);
    on ? t.setAttribute("aria-current", "page") : t.removeAttribute("aria-current");
  });
  $$(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${name}`));
  try { history.replaceState(null, "", "#" + name); } catch (_) {}
  window.scrollTo({ top: 0 });
  document.dispatchEvent(new CustomEvent("tabchange", { detail: name }));
}
function setBadge(tab, count) {
  $$(`[data-tab="${tab}"] .count`).forEach((el) => { el.textContent = count; el.hidden = !count; });
}
/** Any element with data-tab="x" or data-goto="x" switches to that tab. */
function initTabs() {
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-tab],[data-goto]");
    if (t) showTab(t.dataset.tab || t.dataset.goto);
  });
  window.addEventListener("hashchange", () => {
    const h = location.hash.slice(1);
    if ($(`#tab-${h}`)) showTab(h);
  });
  const fromHash = location.hash.slice(1);
  showTab($(`#tab-${fromHash}`) ? fromHash : $("[data-tab]")?.dataset.tab);
}

/* ---------- 8. Portal bootstrap (auth guard) ---------- */

/* Avatar dropdown (My Profile + Log Out) */
function initUserMenu() {
  const wrap = $("#user-menu"), btn = $("#user-menu-btn"), drop = $("#user-dropdown");
  if (!wrap || !btn || !drop) return;

  const setOpen = (open) => { drop.hidden = !open; btn.setAttribute("aria-expanded", open); };
  setOpen(false);

  btn.addEventListener("click", () => setOpen(drop.hidden));
  drop.addEventListener("click", () => setOpen(false));
  document.addEventListener("click", (e) => { if (!wrap.contains(e.target)) setOpen(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !drop.hidden) { setOpen(false); btn.focus(); }
  });

  // highlight the chip while you're on the Profile tab (it's no longer in the tab bar)
  document.addEventListener("tabchange", (e) => btn.classList.toggle("on-profile", e.detail === "profile"));
}

/** Sign out, then show the public home page. */
function signOutAndLeave() {
  return S.auth.logout().then(() => window.location.replace("main.html"));
}

/** Leave a flash message for the home page, then go there. */
function leaveWithFlash(message) {
  sessionStorage.setItem("ba-flash", message);
  window.location.replace("main.html");
}

/**
 * Call once per dashboard.
 *  - redirects to main.html if signed out
 *  - signs out suspended accounts
 *  - sends users with the wrong role to THEIR dashboard
 *  - calls onReady(user, profile) when everything is fine
 * (the rules live in BA.services.auth.guard; this function only decides what to show)
 */
function initPortal({ role, onReady }) {
  initTheme();
  initUserMenu();
  initTabs();

  $("#logout-btn")?.addEventListener("click", signOutAndLeave);

  S.auth.guard(role, async (res) => {
    switch (res.outcome) {
      case "signed-out":
        window.location.replace("main.html");
        break;
      case "missing":
        leaveWithFlash("Your profile was not found. Please contact the administrator.");
        break;
      case "suspended":
        leaveWithFlash("Your account has been suspended. Please contact support.");
        break;
      case "wrong-role":
        window.location.replace(DASHBOARDS[res.role] || "main.html");
        break;
      case "error":
        fail(res.error);
        break;
      case "ok":
        try {
          $("#user-name") && ($("#user-name").textContent = res.profile.fullName || "");
          $("#user-avatar") && ($("#user-avatar").textContent = initials(res.profile.fullName));
          await onReady(res.user, res.profile);
        } catch (err) { fail(err); }
        break;
    }
  });
}

/* ---------- 8b. Shared view helpers ---------- */
/** Keep SERVICES in sync with the admin-managed list. */
function watchServices(onChange) { return S.catalog.watch(onChange); }

function progressHtml(pct) {
  return `<div class="progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div>`;
}

/** Milestone stepper. stage: 0 accepted · 1 work started · 2 delivered · 3 completed */
function stepperHtml(stage = 0) {
  const last = STAGES.length - 1;
  return `<ol class="stepper" aria-label="Project milestones">${STAGES.map((label, i) => {
    const done = i < stage || stage === last;
    const cls = done ? "done" : i === stage ? "current" : "";
    return `<li class="${cls}"${i === stage && !done ? ' aria-current="step"' : ""}><span class="dot">${done ? "✓" : i + 1}</span><span class="lbl">${esc(label)}</span></li>`;
  }).join("")}</ol>`;
}

const ICON_CLIP = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21 11.5-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l8.6-8.6a3.7 3.7 0 0 1 5.2 5.2l-8.6 8.6a1.8 1.8 0 0 1-2.6-2.6l7.9-7.9"/></svg>';
const ICON_BELL = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg>';
const ICON_CHEV = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

/* ---------- 9. Notification bell (client + professional header) ---------- */
/**
 * Needs in the header:  #bell-btn  #bell-count  #bell-menu  (see dashboards).
 * Shows personal notifications + admin announcements targeted at this role.
 */
function initBell(user, profile) {
  const btn = $("#bell-btn"), menu = $("#bell-menu");
  if (!btn || !menu) return;
  const list = $("#bell-list");
  btn.innerHTML = ICON_BELL + '<span class="bell-count" id="bell-count" hidden>0</span>';
  const badgeEl = $("#bell-count");

  // "last time announcements were looked at" is a per-browser UI preference
  const seenKey = `ba-ann-seen-${user.uid}`;
  const getSeen = () => { try { return Number(localStorage.getItem(seenKey)) || 0; } catch (_) { return 0; } };
  const setSeen = (t) => { try { localStorage.setItem(seenKey, String(t)); } catch (_) {} };
  if (!getSeen()) setSeen(Date.now()); // announcements older than your first visit don't count as unread

  let notes = [], anns = [];

  const items = () => [
    ...notes.map((n) => ({ kind: "n", id: n.id, text: n.text, tab: n.tab, time: millis(n.createdAt), unread: !n.read, label: "" })),
    ...S.announcements.visibleTo(anns, profile.role)
      .map((a) => ({ kind: "a", id: a.id, text: a.message, tab: "", time: millis(a.createdAt), unread: millis(a.createdAt) > getSeen(), label: "Announcement" }))
  ].sort((a, b) => b.time - a.time).slice(0, 30);

  function timeAgo(t) {
    const m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return "Just now";
    if (m < 60) return `${m}m ago`;
    if (m < 1440) return `${Math.round(m / 60)}h ago`;
    return new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }

  function render() {
    const all = items();
    const unread = all.filter((i) => i.unread).length;
    badgeEl.textContent = unread > 9 ? "9+" : unread;
    badgeEl.hidden = !unread;
    btn.setAttribute("aria-label", unread ? `Notifications, ${unread} unread` : "Notifications");
    list.innerHTML = all.length
      ? all.map((i) => `
          <button class="note ${i.unread ? "unread" : ""}" data-kind="${i.kind}" data-id="${esc(i.id)}" data-tab-target="${esc(i.tab)}">
            <span class="note-dot" aria-hidden="true"></span>
            <span class="note-text">${i.label ? `<b>${i.label}</b> ` : ""}${esc(i.text)}<small>${timeAgo(i.time)}</small></span>
          </button>`).join("")
      : `<div class="note-empty">You're all caught up.</div>`;
  }

  async function markAllRead() {
    setSeen(Date.now());
    await S.notifications.markAllRead(notes);
    render();
  }

  const setOpen = (open) => { menu.hidden = !open; btn.setAttribute("aria-expanded", open); };
  btn.setAttribute("aria-haspopup", "true");
  setOpen(false);
  btn.addEventListener("click", (e) => { e.stopPropagation(); setOpen(menu.hidden); });
  document.addEventListener("click", (e) => { if (!menu.hidden && !e.target.closest("#bell-wrap")) setOpen(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
  $("#bell-readall")?.addEventListener("click", markAllRead);

  list.addEventListener("click", (e) => {
    const b = e.target.closest(".note");
    if (!b) return;
    if (b.dataset.kind === "n") S.notifications.markRead(b.dataset.id);
    else setSeen(Date.now());
    if (b.dataset.tabTarget) showTab(b.dataset.tabTarget);
    setOpen(false);
    render();
  });

  S.notifications.watchMine(user.uid, (list) => { notes = list; render(); }, (e) => console.warn("notifications", e));
  S.announcements.watchAll((list) => { anns = list; render(); }, (e) => console.warn("announcements", e));
  render();
}

/** Shared markup for the bell, dropped into each header. */
const BELL_HTML = `
  <div class="bell-wrap" id="bell-wrap">
    <button class="bell-btn" id="bell-btn" type="button" aria-expanded="false"></button>
    <div class="bell-menu" id="bell-menu" hidden>
      <div class="bell-head"><strong>Notifications</strong><button type="button" id="bell-readall">Mark all read</button></div>
      <div class="bell-list" id="bell-list"></div>
    </div>
  </div>`;

/* ---------- 10. Workspace chat (collapsible, per request) ---------- */
/** Turns http(s) links in already-escaped text into clickable links. */
function linkify(escaped) {
  return escaped.replace(/https?:\/\/[^\s<]+/g, (url) => {
    const m = url.match(/[.,;:!?)]+$/);
    const trail = m ? m[0] : "";
    const clean = trail ? url.slice(0, -trail.length) : url;
    return `<a class="attach-link" href="${clean}" target="_blank" rel="noopener noreferrer">${clean}</a>${trail}`;
  });
}
function bubbleHtml(m, myUid, { flaggable = false } = {}) {
  if (m.type === "system") {
    return `<div class="chat-event"><span>${esc(m.text)}</span><small>${fmtTime(m.createdAt)}</small></div>`;
  }
  const mine = m.senderId === myUid;
  const cls = m.senderRole === "admin" ? "admin" : mine ? "me" : "";
  const who = m.senderRole === "admin" ? "Admin" : mine ? "You" : esc(m.senderName);
  const file = m.attachment
    ? (m.attachment.inline
        ? `<a class="attach-link" href="${esc(m.attachment.url)}" download="${esc(m.attachment.name)}">${ICON_CLIP}<span>${esc(m.attachment.name)}</span></a>`
        : `<a class="attach-link" href="${esc(m.attachment.url)}" target="_blank" rel="noopener noreferrer">${ICON_CLIP}<span>${esc(m.attachment.name)}</span></a>`) : "";
  const flag = flaggable && !mine && m.senderRole !== "admin"
    ? `<button class="flag-btn" type="button" data-flag="${esc(m.id)}" title="Report this message">Report</button>` : "";
  return `<div class="bubble ${cls}"><small>${who} · ${fmtTime(m.createdAt)}${flag}</small>${m.text ? linkify(esc(m.text)) : ""}${file}</div>`;
}
function bubblesHtml(msgs, myUid, opts) {
  return msgs.map((m) => bubbleHtml(m, myUid, opts)).join("");
}

/**
 * Inline 1-on-1 chat for one request. Returns { el, update(req), destroy() }.
 * Messages live in the business layer (S.chat). It only listens while expanded.
 * Keep the returned `el` around and re-append it after you re-render a list
 * (see chatStore) so open state, drafts and attachments survive live updates.
 */
function createWorkspaceChat(req, user, profile, { open = false } = {}) {
  const el = document.createElement("section");
  el.className = "wchat";
  el.innerHTML = `
    <button class="wchat-toggle" type="button" aria-expanded="false">
      <span>Workspace chat</span><span class="wchat-sub"></span>${ICON_CHEV}
    </button>
    <div class="wchat-panel" hidden>
      <div class="chat-body"><div class="chat-empty">Loading…</div></div>
      <div class="attach-warn" role="alert" hidden><span></span><button type="button" aria-label="Dismiss">×</button></div>
      <div class="attach-chip" hidden><span></span><button type="button" aria-label="Remove attachment">×</button></div>
      <form class="chat-form">
        <label class="clip" title="Attach a file" aria-label="Attach a file">${ICON_CLIP}<input type="file" hidden /></label>
        <input class="chat-input" type="text" placeholder="Type a message…" maxlength="2000" autocomplete="off" aria-label="Message" />
        <button class="primary-btn compact" type="submit">Send</button>
      </form>
    </div>`;

  const toggle = $(".wchat-toggle", el), panel = $(".wchat-panel", el), body = $(".chat-body", el);
  const form = $(".chat-form", el), input = $(".chat-input", el), fileInput = $("input[type=file]", el);
  const chip = $(".attach-chip", el), chipName = $("span", chip);
  const warn = $(".attach-warn", el), warnText = $("span", warn);
  const showWarn = (html) => { warnText.innerHTML = html; warn.hidden = false; };
  const hideWarn = () => { warn.hidden = true; };
  $("button", warn).addEventListener("click", hideWarn);
  let unsub = null, file = null, isOpen = false;

  const otherName = () => (profile.role === "client" ? req.professionalName : req.clientName);
  $(".wchat-sub", el).textContent = `with ${otherName() || "—"}`;

  function setOpen(next) {
    isOpen = next;
    panel.hidden = !next;
    toggle.setAttribute("aria-expanded", next);
    el.classList.toggle("open", next);
    if (next && !unsub) {
      unsub = S.chat.watch(req.id, (msgs) => {
        const nearBottom = body.scrollHeight - body.scrollTop - body.clientHeight < 80;
        body.innerHTML = msgs.length
          ? bubblesHtml(msgs, user.uid, { flaggable: true })
          : `<div class="chat-empty">No messages yet — say hello!</div>`;
        if (nearBottom || msgs.length < 2) body.scrollTop = body.scrollHeight;
        el._msgs = msgs;
      }, (err) => { console.error(err); body.innerHTML = `<div class="chat-empty">Couldn't load messages.</div>`; });
    }
    if (!next && unsub) { unsub(); unsub = null; }
  }

  toggle.addEventListener("click", () => setOpen(!isOpen));

  function clearFile() { file = null; fileInput.value = ""; chip.hidden = true; }
  fileInput.addEventListener("change", () => {
    const f = fileInput.files[0];
    if (!f) return;
    const tooBig = S.chat.checkFile(f); // rule lives in the business layer
    if (tooBig) {
      showWarn(`<b>${esc(f.name)}</b> is ${tooBig.mb} MB. The upload limit is ${tooBig.limitMb} MB for ${tooBig.video ? "videos" : "images and files"}. For large files, upload it to <b>Google Drive</b> (Share → “Anyone with the link”) and paste the link in this chat.`);
      clearFile();
      return;
    }
    hideWarn();
    file = f; chipName.textContent = f.name; chip.hidden = false;
  });
  $("button", chip).addEventListener("click", clearFile);

  body.addEventListener("click", (e) => {
    const b = e.target.closest("[data-flag]");
    if (!b) return;
    const msg = (el._msgs || []).find((m) => m.id === b.dataset.flag);
    if (msg) openFlagModal(req, msg, profile);
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text && !file) return;
    const btn = $("button[type=submit]", form);
    const pending = file;
    const sendLabel = btn.textContent;
    btn.disabled = true;
    try {
      if (pending) btn.textContent = "0%";
      await S.chat.send(req, profile, user.uid, text, pending, (pct) => { btn.textContent = pct + "%"; });
      input.value = ""; clearFile();
    } catch (err) {
      fail(err);
      if (pending) showWarn(`Couldn't upload <b>${esc(pending.name)}</b>. You can upload it to <b>Google Drive</b> (Share → “Anyone with the link”) and paste the link in this chat instead.`);
    }
    finally { btn.disabled = false; btn.textContent = sendLabel; }
  });

  if (open) setOpen(true);

  return {
    el,
    update(next) { req = next; $(".wchat-sub", el).textContent = `with ${otherName() || "—"}`; },
    destroy() { if (unsub) unsub(); el.remove(); }
  };
}

/**
 * Keeps one chat instance per request id and drops it into any
 * <div data-chat="REQUEST_ID"> found inside `container`. Call after every render.
 */
function chatStore(user, profile, defaultOpen = false) {
  const chats = new Map();
  return {
    mount(container, requests) {
      const ids = new Set(requests.map((r) => r.id));
      for (const [id, c] of chats) if (!ids.has(id)) { c.destroy(); chats.delete(id); }
      $$("[data-chat]", container).forEach((slot) => {
        const req = requests.find((r) => r.id === slot.dataset.chat);
        if (!req) return;
        let c = chats.get(req.id);
        if (!c) { c = createWorkspaceChat(req, user, profile, { open: defaultOpen }); chats.set(req.id, c); }
        else c.update(req);
        slot.appendChild(c.el);
      });
    },
    open(id) { chats.get(id)?.el.querySelector(".wchat-toggle[aria-expanded=false]")?.click(); }
  };
}

/** Read-only transcript, used by admin (modal) */
function openTranscript(req, { highlight = "" } = {}) {
  const body = openModal({
    eyebrow: "Conversation",
    title: req ? req.title : "Workspace chat",
    wide: true,
    body: `<p class="modal-sub">${req ? `${esc(req.clientName)} ↔ ${esc(req.professionalName || "—")}` : ""}</p>
           <div class="bubble-stack"><div class="chat-empty">Loading…</div></div>`
  });
  const stack = $(".bubble-stack", body);
  S.chat.list(req.id)
    .then((msgs) => {
      stack.innerHTML = msgs.length ? bubblesHtml(msgs, CURRENT.user?.uid) : `<div class="chat-empty">No messages in this workspace yet.</div>`;
      if (highlight) $$(".bubble", stack).forEach((b, i) => { if (msgs[i]?.id === highlight) { b.classList.add("flagged"); b.scrollIntoView({ block: "center" }); } });
      else stack.scrollTop = stack.scrollHeight;
    })
    .catch((err) => { stack.innerHTML = `<div class="chat-empty">Couldn't load messages.</div>`; fail(err); });
}

/* ---------- 10b. Report a message / open a dispute ---------- */
function openFlagModal(req, msg, profile) {
  const body = openModal({
    eyebrow: "Report message",
    title: "Flag for admin review",
    body: `
      <p class="modal-sub">Messages reported here are reviewed by an administrator for policy violations.</p>
      <div class="notice warn">${esc((msg.text || "(attachment)").slice(0, 300))}</div>
      <form id="flag-form">
        <label>Why are you reporting this?
          <textarea name="reason" rows="3" required minlength="5" maxlength="500" placeholder="e.g., Asked to pay outside the platform"></textarea>
        </label>
        <button class="primary-btn" type="submit">Send report</button>
      </form>`
  });
  $("#flag-form", body).addEventListener("submit", async (e) => {
    e.preventDefault();
    const reason = new FormData(e.target).get("reason").toString().trim();
    try {
      await withBusy($("button[type=submit]", e.target), "Sending…", () => S.flags.report(req, msg, profile, reason));
      closeModal();
      toast("Thanks — an administrator will review this message.");
    } catch (err) { fail(err); }
  });
}

function openDisputeModal(req, profile, opts = {}) {
  const isDissolve = opts.kind === "dissolve";
  const d = req.dissolve || {};
  const body = openModal({
    eyebrow: isDissolve ? "Report to admin" : "Report an issue",
    title: isDissolve ? "Disagreement about dissolving" : "Open a dispute",
    wide: true,
    body: `
      <p class="modal-sub">Request: <b>${esc(req.title)}</b>. ${isDissolve
        ? "You and the other party couldn't agree on dissolving this project. An administrator will investigate and decide. The project stays as it is until then."
        : "An administrator will review your report and may contact both parties through the workspace chat."}</p>
      ${isDissolve && d.reason ? `<div class="notice warn"><b>${esc(d.byName || "A party")}</b> asked to dissolve: “${esc(d.reason)}”</div>` : ""}
      <form id="dispute-form">
        <label>${isDissolve ? "Tell the admin your side" : "What went wrong?"}
          <textarea name="reason" rows="5" required minlength="10" maxlength="2000" placeholder="${isDissolve ? "Explain why you want to dissolve, or why you want to continue…" : "Describe the issue clearly…"}"></textarea>
        </label>
        <button class="primary-btn" type="submit">Submit report</button>
      </form>`
  });

  $("#dispute-form", body).addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector("button[type=submit]");
    const reason = new FormData(e.target).get("reason").toString().trim();
    try {
      await withBusy(btn, "Submitting…", () =>
        S.disputes.open(req, profile, { kind: isDissolve ? "dissolve" : "issue", reason }));
      closeModal();
      toast("Report submitted. An admin will review it.");
    } catch (err) { fail(err); }
  });
}

/* ---------- 10b-2. Dissolve a project by mutual agreement (UI only) ----------
   Rules (who may do what, what gets written, who is notified) live in S.dissolve. */
const DISSOLVE_TAB = S.dissolve.TAB;
const dissolveParty = (req, profile) => S.dissolve.party(req, profile);
const cancelledBy = (req) => S.dissolve.cancelledBy(req);

/** Status banner shown inside a project card / workspace. */
function dissolveNoticeHtml(req, profile) {
  const d = req.dissolve;
  if (req.status !== "accepted" || !d) return "";
  const { uid, otherName } = dissolveParty(req, profile);
  const mine = d.byId === uid;
  const quote = d.reason ? `<br><i>“${esc(d.reason)}”</i>` : "";
  if (d.reported) return `<div class="notice warn"><b>Reported to admin.</b> An administrator is investigating the dissolve disagreement. The project stays active until they decide.${quote}</div>`;
  if (d.status === "pending") return mine
    ? `<div class="notice warn"><b>Waiting for ${esc(otherName)}.</b> You asked to dissolve this project. It closes only if they approve.${quote}</div>`
    : `<div class="notice warn"><b>${esc(d.byName || otherName)} wants to dissolve this project.</b> Both sides must agree to close it.${quote}</div>`;
  if (d.status === "declined") return mine
    ? `<div class="notice bad"><b>${esc(otherName)}</b> declined to dissolve this project. You can ask again, or report it to an admin to investigate.</div>`
    : `<div class="notice">You declined to dissolve this project. It continues as normal.</div>`;
  return "";
}

/** Buttons for the dissolve flow (empty string when none apply). */
function dissolveActionsHtml(req, profile) {
  if (req.status !== "accepted") return "";
  const d = req.dissolve;
  if (d && d.reported) return "";
  const { uid } = dissolveParty(req, profile);
  const b = (act, label, cls = "secondary-btn sm") => `<button class="${cls}" data-dissolve="${act}" data-id="${esc(req.id)}">${label}</button>`;
  if (!d) return b("request", "Dissolve project");
  const mine = d.byId === uid;
  if (d.status === "pending") return mine
    ? b("withdraw", "Cancel my request")
    : b("report", "Report to admin", "secondary-btn sm danger") + b("decline", "Decline") + b("approve", "Approve dissolve", "primary-btn sm");
  if (d.status === "declined") return (mine ? b("report", "Report to admin", "secondary-btn sm danger") : "") + b("request", mine ? "Ask again" : "Dissolve project");
  return "";
}

/** Small tag shown next to the Cancelled badge. */
function cancelTagHtml(req) {
  if (req.status !== "cancelled") return "";
  return `<span class="tag">${cancelledBy(req) === "admin" ? "Dissolved by admin" : "Mutual agreement"}</span>`;
}

/** Explanation shown on a cancelled project card. */
function cancelledNoticeHtml(req, profile) {
  if (req.status !== "cancelled") return "";
  const d = req.dissolve || {};
  const when = req.cancelledAt ? ` on <b>${fmtDate(req.cancelledAt)}</b>` : "";
  if (cancelledBy(req) === "admin")
    return `<div class="notice warn"><b>Dissolved by an admin</b>${when}. An administrator reviewed a report on this project and decided to close it.</div>`;
  const uid = profile && (profile.id || (CURRENT.user && CURRENT.user.uid));
  const who = d.byId ? (d.byId === uid ? "You" : esc(d.byName || "The other party")) : "";
  return `<div class="notice"><b>Dissolved by mutual agreement</b>${when}.${who ? ` ${who} asked to dissolve it and the other side approved.` : " Both sides agreed to close it."}${d.reason ? `<br><i>“${esc(d.reason)}”</i>` : ""}</div>`;
}

/** Overview banner: other side is waiting on you. */
function attentionHtml(requests, profile) {
  const waiting = S.dissolve.awaitingMe(requests, profile);
  const tab = DISSOLVE_TAB[profile.role];
  return waiting.map((r) => `
    <div class="banner"><div style="flex:1"><b>Action needed:</b> ${esc(r.dissolve.byName || "The other party")} asked to dissolve “${esc(r.title)}”. Approve, decline, or report it to admin.</div>
      <button class="primary-btn sm" data-goto="${tab}">Review</button></div>`).join("");
}

function openDissolveModal(req, profile) {
  const { otherName } = dissolveParty(req, profile);
  const body = openModal({
    eyebrow: "Dissolve project",
    title: req.title,
    body: `
      <p class="modal-sub">Ask <b>${esc(otherName)}</b> to end this project by mutual agreement. It only closes when they approve. If they disagree, either of you can report it to an admin who will investigate.</p>
      <form id="dissolve-form">
        <label>Why do you want to dissolve this project?
          <textarea name="reason" rows="4" required minlength="5" maxlength="1000" placeholder="e.g., The scope changed and I can't take this offer on."></textarea>
        </label>
        <button class="primary-btn" type="submit">Send request</button>
      </form>`
  });
  $("#dissolve-form", body).addEventListener("submit", async (e) => {
    e.preventDefault();
    const reason = new FormData(e.target).get("reason").toString().trim();
    try {
      await withBusy($("button[type=submit]", e.target), "Sending…", () => S.dissolve.request(req, profile, reason));
      closeModal();
      toast(`Request sent. ${otherName} must approve before the project closes.`);
    } catch (err) { fail(err); }
  });
}

async function handleDissolve(act, req, profile, btn) {
  const { uid, otherName } = dissolveParty(req, profile);
  const d = req.dissolve;

  const blocked = S.dissolve.guard(act, req);
  if (blocked) return toast(blocked);
  if (act === "request") return openDissolveModal(req, profile);
  if (act === "report") return openDisputeModal(req, profile, { kind: "dissolve" });

  try {
    if (act === "withdraw") {
      await withBusy(btn, "…", () => S.dissolve.withdraw(req, profile));
      toast("Request cancelled. The project continues.");
    }
    if (act === "decline" && d && d.status === "pending" && d.byId !== uid) {
      if (!(await confirmDialog({
        title: "Decline to dissolve?", message: `${otherName} will be told the project continues. They can ask again or report it to an admin.`,
        confirmLabel: "Decline", icon: "warn"
      }))) return;
      await withBusy(btn, "…", () => S.dissolve.decline(req, profile));
      toast("You declined. The project continues.");
    }
    if (act === "approve" && d && d.status === "pending" && d.byId !== uid) {
      if (!(await confirmDialog({
        title: "Dissolve this project?", message: "Both of you agree to end it. The project closes and moves out of your active projects. This can't be undone.",
        confirmLabel: "Approve & dissolve", icon: "warn"
      }))) return;
      await withBusy(btn, "…", () => S.dissolve.approve(req, profile));
      toast("Project dissolved by mutual agreement.");
    }
  } catch (err) { fail(err); }
}

/** One global listener so both dashboards share the flow. Buttons: <button data-dissolve="request|withdraw|approve|decline|report" data-id="REQUEST_ID"> */
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-dissolve]");
  if (!b || !CURRENT.user || !CURRENT.profile) return;
  const profile = { ...CURRENT.profile, id: CURRENT.user.uid };
  try {
    const req = await S.dissolve.load(b.dataset.id);
    if (!req) return;
    handleDissolve(b.dataset.dissolve, req, profile, b);
  } catch (err) { fail(err); }
});

/* ---------- 10b-3. My reports + report picker (shared by client & professional) ---------- */
function watchMyReports(uid, cb) { return S.disputes.watchMine(uid, cb); }

function myReportsHtml(list) {
  if (!list.length) return `<p class="modal-sub">Nothing reported. Use “Report an issue” if something goes wrong on a project.</p>`;
  return list.slice(0, 5).map((d) => `
    <div class="item" style="padding:14px;margin-bottom:10px">
      <div class="item-tags">${badge(d.status === "open" ? "review" : d.status)}${d.type === "dissolve" ? `<span class="tag">Dissolve disagreement</span>` : ""}</div>
      <h3 style="font-size:15px">${esc(d.projectTitle)}</h3>
      <div class="meta" style="margin-top:4px"><span>${fmtDate(d.createdAt)}</span></div>
      ${d.status === "resolved" && d.resolution ? `<div class="notice"><b>Admin:</b> ${esc(d.resolution)}</div>` : ""}
    </div>`).join("");
}
function openReportPickerFor(requests, profile) {
  const reportable = S.disputes.reportable(requests);
  if (!reportable.length) { toast("You need an accepted request before you can report an issue."); return; }
  const body = openModal({
    eyebrow: "Report an issue",
    title: "Which project is this about?",
    body: `<form id="report-pick">
      <label>Project
        <select name="req">${reportable.map((r) => `<option value="${esc(r.id)}">${esc(r.title)} — ${esc(profile.role === "client" ? r.professionalName : r.clientName)}</option>`).join("")}</select>
      </label>
      <button class="primary-btn" type="submit">Continue</button></form>`
  });
  $("#report-pick", body).addEventListener("submit", (e) => {
    e.preventDefault();
    const req = requests.find((r) => r.id === new FormData(e.target).get("req"));
    closeModal();
    if (req) openDisputeModal(req, profile);
  });
}

/* ---------- 10c. Activity feed (built from request timestamps) ---------- */
function requestEvents(requests, role) {
  const ev = [];
  const mine = role === "client";
  requests.forEach((r) => {
    const who = mine ? r.professionalName : r.clientName;
    if (r.createdAt) ev.push({ t: millis(r.createdAt), text: mine ? `Request sent to ${who}` : `New request from ${who}`, sub: r.title });
    if (r.status === "declined" && r.decidedAt) ev.push({ t: millis(r.decidedAt), text: mine ? `${who} declined your request` : `You declined ${who}'s request`, sub: r.title });
    if (r.acceptedAt) ev.push({ t: millis(r.acceptedAt), text: mine ? `${who} accepted your request` : `You accepted ${who}'s request`, sub: r.title });
    if (r.startedAt) ev.push({ t: millis(r.startedAt), text: "Work started", sub: r.title });
    if (r.deliveredAt) ev.push({ t: millis(r.deliveredAt), text: "Work delivered", sub: r.title });
    if (r.completedAt) ev.push({ t: millis(r.completedAt), text: "Project completed", sub: r.title });
  });
  return ev;
}
function feedHtml(events, emptyText) {
  const list = events.sort((a, b) => b.t - a.t).slice(0, 7);
  return list.length
    ? `<ul class="feed">${list.map((e) => `<li><span class="feed-dot"></span><div><b>${esc(e.text)}</b><span>${esc(e.sub || "")}</span></div><time>${fmtDate(new Date(e.t))}</time></li>`).join("")}</ul>`
    : `<p class="modal-sub">${emptyText}</p>`;
}


/* ---------- 11. Sign in / Sign up (used by signin.html & signup.html) ---------- */
function redirectByRole(role) {
  const dest = DASHBOARDS[role];
  if (!dest) { toast("Invalid account role. Please contact the administrator."); return; }
  window.location.replace(dest);
}

function authErrorMessage(error) {
  switch (error.code) {
    case "auth/email-already-in-use": return "This email address is already registered.";
    case "auth/invalid-email": return "Please enter a valid email address.";
    case "auth/weak-password": return "Your password is too weak (use at least 8 characters).";
    case "auth/invalid-credential":
    case "auth/invalid-login-credentials":
    case "auth/wrong-password":
    case "auth/user-not-found": return "Incorrect email or password.";
    case "auth/too-many-requests": return "Too many attempts. Please try again later.";
    case "auth/network-request-failed": return "Network error. Check your internet connection.";
    case "auth/operation-not-allowed": return "Email/password sign-in is not enabled in the Firebase console.";
    default: return friendlyError(error);
  }
}

/** mode = "signin" | "signup" */
function initAuthPage(mode) {
  initTheme();
  const form = $("#auth-form");
  const label = $("#submit-label");
  const errorBox = $("#form-error");
  let busy = false;

  // Already signed in? Skip straight to the right dashboard.
  S.auth.onceVisitorRole((role) => { if (role && !busy) redirectByRole(role); });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorBox.classList.remove("show");
    const fd = new FormData(form);
    const email = String(fd.get("email") || "").trim();
    const password = String(fd.get("password") || "");
    const original = label.textContent;
    const btn = form.querySelector("button[type=submit]");

    busy = true;
    btn.disabled = true;
    label.textContent = "Please wait…";
    try {
      let role;
      if (mode === "signup") {
        role = await S.auth.register(String(fd.get("fullName") || ""), email, password, String(fd.get("role") || ""));
        toast("Account created successfully!");
      } else {
        role = await S.auth.login(email, password);
        toast("Welcome back!");
      }
      setTimeout(() => redirectByRole(role), 700);
    } catch (err) {
      console.error(err);
      errorBox.textContent = authErrorMessage(err);
      errorBox.classList.add("show");
      busy = false;
      btn.disabled = false;
      label.textContent = original;
    }
  });
}
