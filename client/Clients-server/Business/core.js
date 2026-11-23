/* BUSINESS LAYER — shared rules: constants, session, audit, notifications, catalog.
   Calls ONLY BA.data. Never touches the DOM, toasts, modals or page navigation. */
(function (BA) {
  const D = BA.data;
  const S = (BA.services = BA.services || {});

  /* ---------- constants (rules) ---------- */
  const DEFAULT_SERVICES = [
    "Data Cleaning", "Data Analysis", "Data Visualization", "Business Intelligence",
    "Statistical Analysis", "Predictive Modeling", "Dashboard Development",
    "Business Strategy Analytics", "Sales & Demand Forecasting",
    "Market & Customer Research", "Process Optimization", "KPI & Performance Reporting"
  ];
  const SERVICES = [...DEFAULT_SERVICES];             // live list, mutated by watch()
  const STAGES = ["Accepted", "Work started", "Delivered", "Completed"];
  const PLATFORM_FEE_RATE = 0.10;
  const DASHBOARDS = { client: "client-dashboard.html", professional: "professional-dashboard.html", admin: "admin-dashboard.html" };

  /* ---------- session (who is acting) ---------- */
  let current = { user: null, profile: null };
  const session = {
    get: () => current,
    set: (user, profile) => { current = { user, profile }; },
    setProfile: (profile) => { current.profile = profile; },
    uid: () => current.user && current.user.uid
  };

  /* ---------- audit log (never throws) ---------- */
  const audit = {
    log(type, text) {
      const p = current.profile;
      return D.audit.add({
        type, text,
        actorId: (current.user && current.user.uid) || null,
        actorName: (p && p.fullName) || "System",
        actorRole: (p && p.role) || "system",
        createdAt: D.stamp()
      }).catch(() => {});
    },
    watchAll: (cb, err) => D.audit.watchAll((l) => cb(l.sort(S.byNewest)), err),
    /** Pure rule: filter by type + text. */
    filter(logs, { q = "", type = "all" } = {}) {
      q = q.trim().toLowerCase();
      return logs.filter((l) => (type === "all" || l.type === type) &&
        (!q || `${l.text} ${l.actorName} ${l.type}`.toLowerCase().includes(q)));
    },
    /** Pure rule: CSV text for an export. `fmt` formats timestamps. */
    toCsv(list, fmt) {
      const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const rows = [["Date", "Type", "Actor", "Role", "Event"],
        ...list.map((l) => [fmt(l.createdAt), l.type, l.actorName, l.actorRole, l.text])];
      return "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
    }
  };

  /* ---------- notifications ---------- */
  const notifications = {
    /** `key` makes it a rolling notification (one per thread). Never throws. */
    notify(userId, text, { tab = "", requestId = "", type = "info", key = "" } = {}) {
      if (!userId) return Promise.resolve();
      const data = { userId, text, tab, requestId, type, read: false, createdAt: D.stamp() };
      return (key ? D.notifications.setByKey(key, data) : D.notifications.add(data))
        .catch((e) => console.warn("notify failed", e));
    },
    watchMine: (uid, cb, err) => D.notifications.watchFor(uid, cb, err),
    markRead: (id) => D.notifications.markRead(id).catch(() => {}),
    markAllRead(notes) {
      const ids = notes.filter((n) => !n.read).map((n) => n.id);
      return ids.length ? D.notifications.markManyRead(ids).catch(() => {}) : Promise.resolve();
    }
  };

  const announcements = {
    watchAll: (cb, err) => D.announcements.watchAll(cb, err),
    /** Rule: which announcements a role can see. */
    visibleTo: (list, role) => list.filter((a) => a.target === "all" || a.target === role)
  };

  /* ---------- service catalog ---------- */
  const catalog = {
    watch(onChange) {
      return D.settings.watchServices((list) => {
        const next = Array.isArray(list) && list.length ? list : DEFAULT_SERVICES;
        SERVICES.length = 0; SERVICES.push(...next);
        if (onChange) onChange(SERVICES);
      }, () => { if (onChange) onChange(SERVICES); });
    },
    async add(name) {
      name = String(name || "").trim().replace(/\s+/g, " ");
      if (name.length < 2) throw new Error("Enter a service name.");
      if (SERVICES.some((s) => s.toLowerCase() === name.toLowerCase())) throw new Error("That service already exists.");
      await D.settings.saveServices([...SERVICES, name]);
      audit.log("settings", `Admin added the service “${name}”`);
      return name;
    },
    async remove(name) {
      if (SERVICES.length <= 1) throw new Error("At least one service must remain.");
      await D.settings.saveServices(SERVICES.filter((s) => s !== name));
      audit.log("settings", `Admin removed the service “${name}”`);
    }
  };

  /* ---------- tiny pure helpers shared by services ---------- */
  const millis = (ts) => { const d = ts && ts.toDate ? ts.toDate() : ts ? new Date(ts) : null; return d ? d.getTime() : Date.now(); };
  const byNewest = (a, b) => millis(b.createdAt) - millis(a.createdAt);
  const listFrom = (v) => Array.isArray(v) ? v : String(v || "").split(",").map((s) => s.trim()).filter(Boolean);
  const completion = (fields) => {
    const missing = fields.filter(([, ok]) => !ok).map(([label]) => label);
    return { pct: Math.round(((fields.length - missing.length) / fields.length) * 100), missing };
  };

  Object.assign(S, { DEFAULT_SERVICES, SERVICES, STAGES, PLATFORM_FEE_RATE, DASHBOARDS, session, audit, notifications, announcements, catalog, millis, byNewest, listFrom, completion });
})(window.BA);
