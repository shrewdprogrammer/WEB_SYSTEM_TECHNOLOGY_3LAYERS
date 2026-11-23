/* BUSINESS LAYER — request workflow, dissolve flow, disputes, flags, chat. */
(function (BA) {
  const D = BA.data, S = BA.services, N = S.notifications, A = S.audit;
  const ts = () => D.stamp();

  /* ============ request workflow: pending -> accepted (stage 0..2) -> completed (3) | declined | withdrawn ============ */
  const STEP_RULES = [
    { field: "startedAt",   note: "Work started" },
    { field: "deliveredAt", note: "Work delivered · awaiting client review" },
    { field: "completedAt", note: "Project completed" }
  ];
  const stageOf = (r) => (r.status === "completed" ? 3 : Number(r.stage) || 0);

  const requests = {
    stageOf,
    pending: (list) => list.filter((r) => r.status === "pending"),
    watchForClient: (uid, cb, err) => D.requests.watchForClient(uid, (l) => cb(l.sort(S.byNewest)), err),
    watchForProfessional: (uid, cb, err) => D.requests.watchForProfessional(uid, (l) => cb(l.sort(S.byNewest)), err),
    watchAll: (cb, err) => D.requests.watchAll((l) => cb(l.sort(S.byNewest)), err),

    async create({ client, clientUid, expert, title, service, message }) {
      title = String(title || "").trim(); message = String(message || "").trim();
      if (!title) throw new Error("Please enter a project title.");
      if (message.length < 10) throw new Error("Please write a longer message.");
      const id = await D.requests.add({
        title, service, message, status: "pending", stage: 0,
        clientId: clientUid, clientName: client.fullName, clientEmail: client.email || "",
        clientPhone: client.phone || "", clientRole: client.jobRole || "",
        clientType: client.accountType || "personal",
        clientCompany: client.accountType === "company" ? client.companyName || "" : "",
        professionalId: expert.id, professionalName: expert.fullName, professionalHeadline: expert.headline || "",
        createdAt: ts()
      });
      N.notify(expert.id, `New request from ${client.fullName}: ${title}`, { tab: "requests", requestId: id, type: "request" });
      A.log("request", `${client.fullName} sent a request to ${expert.fullName} (“${title}”)`);
      return id;
    },

    async accept(req, pro) {
      const t = ts();
      await D.requests.update(req.id, { status: "accepted", stage: 0, acceptedAt: t, decidedAt: t });
      N.notify(req.clientId, `${pro.fullName} accepted your request “${req.title}”`, { tab: "workspace", requestId: req.id, type: "request" });
      A.log("request", `${pro.fullName} accepted a request from ${req.clientName} (“${req.title}”)`);
    },

    async decline(req, note, pro) {
      await D.requests.update(req.id, { status: "declined", declineNote: String(note || "").trim(), decidedAt: ts() });
      N.notify(req.clientId, `${pro.fullName} declined your request “${req.title}”`, { tab: "requests", requestId: req.id, type: "request" });
      A.log("request", `${pro.fullName} declined a request from ${req.clientName} (“${req.title}”)`);
    },

    async withdraw(req, client) {
      await D.requests.update(req.id, { status: "withdrawn", decidedAt: ts() });
      N.notify(req.professionalId, `${client.fullName} withdrew the request “${req.title}”`, { tab: "requests", requestId: req.id, type: "request" });
      A.log("request", `${client.fullName} withdrew “${req.title}”`);
    },

    /** Move an accepted project to its next milestone. Returns the new stage label. */
    async advance(req, pro) {
      const s = stageOf(req), rule = STEP_RULES[s];
      if (!rule || req.status !== "accepted") return null;
      const t = ts();
      await D.requests.updateWithMessage(
        req.id,
        { stage: s + 1, [rule.field]: t, ...(s === 2 ? { status: "completed" } : {}) },
        { senderId: S.session.uid(), senderName: pro.fullName, senderRole: "professional", type: "system", text: rule.note, createdAt: t });
      const label = S.STAGES[s + 1];
      N.notify(req.clientId, `${pro.fullName} updated “${req.title}”: ${label}`, { tab: "workspace", requestId: req.id, type: "status" });
      A.log("project", `${pro.fullName} moved “${req.title}” to ${label}`);
      return label;
    }
  };

  /* ============ dissolve by mutual agreement ============ */
  const DISSOLVE_TAB = { client: "workspace", professional: "projects" };
  const party = (req, profile) => {
    const isClient = profile.role === "client";
    return {
      uid: profile.id || S.session.uid(),
      otherId: isClient ? req.professionalId : req.clientId,
      otherName: (isClient ? req.professionalName : req.clientName) || "the other party",
      otherRole: isClient ? "professional" : "client"
    };
  };
  const cancelledBy = (req) => (req.dissolve && req.dissolve.status === "admin_decided" ? "admin" : "mutual");

  const dissolve = {
    TAB: DISSOLVE_TAB, party, cancelledBy,
    /** Requests where the OTHER side is waiting on me. */
    awaitingMe(list, profile) {
      const uid = profile.id || S.session.uid();
      return list.filter((r) => r.status === "accepted" && r.dissolve && r.dissolve.status === "pending" && !r.dissolve.reported && r.dissolve.byId !== uid);
    },
    async request(req, profile, reason) {
      const { uid, otherId, otherRole, otherName } = party(req, profile);
      await D.requests.update(req.id, { dissolve: { status: "pending", byId: uid, byRole: profile.role, byName: profile.fullName, reason: String(reason).trim(), at: ts() } });
      N.notify(otherId, `${profile.fullName} asked to dissolve “${req.title}”. Please approve or decline.`, { tab: DISSOLVE_TAB[otherRole], requestId: req.id, type: "request" });
      A.log("request", `${profile.fullName} asked to dissolve “${req.title}”`);
      return otherName;
    },
    async withdraw(req, profile) {
      const { otherId, otherRole } = party(req, profile);
      await D.requests.update(req.id, { dissolve: D.remove() });
      N.notify(otherId, `${profile.fullName} cancelled their request to dissolve “${req.title}”`, { tab: DISSOLVE_TAB[otherRole], requestId: req.id, type: "request" });
    },
    async decline(req, profile) {
      const { uid, otherId, otherRole } = party(req, profile);
      await D.requests.update(req.id, { "dissolve.status": "declined", "dissolve.respondedBy": uid, "dissolve.respondedAt": ts() });
      N.notify(otherId, `${profile.fullName} declined to dissolve “${req.title}”. You can ask again or report it to an admin.`, { tab: DISSOLVE_TAB[otherRole], requestId: req.id, type: "request" });
    },
    async approve(req, profile) {
      const { uid, otherId, otherRole } = party(req, profile);
      await D.requests.update(req.id, { status: "cancelled", cancelledAt: ts(), "dissolve.status": "agreed", "dissolve.respondedBy": uid, "dissolve.respondedAt": ts() });
      N.notify(otherId, `${profile.fullName} approved dissolving “${req.title}”. The project is closed.`, { tab: DISSOLVE_TAB[otherRole], requestId: req.id, type: "request" });
      A.log("request", `“${req.title}” was dissolved by mutual agreement`);
    },
    /** Rules for a click on a data-dissolve button. Returns null when the action is not allowed. */
    guard(act, req) {
      if (req.status !== "accepted") return "This project is no longer active.";
      if (!["request", "report"].includes(act) && req.dissolve && req.dissolve.reported) return "This is already with an admin.";
      return null;
    },
    async load(id) { return D.requests.get(id); }
  };

  /* ============ disputes ============ */
  const disputes = {
    watchMine: (uid, cb, err) => D.disputes.watchRaisedBy(uid, (l) => cb(l.sort(S.byNewest)), err || (() => cb([]))),
    watchAll: (cb, err) => D.disputes.watchAll((l) => cb(l.sort(S.byNewest)), err),
    reportable: (list) => list.filter((r) => ["accepted", "completed"].includes(r.status)),

    async open(req, profile, { kind = "issue", reason }) {
      const isDissolve = kind === "dissolve", d = req.dissolve || {};
      await D.disputes.add({
        requestId: req.id, projectTitle: req.title, type: isDissolve ? "dissolve" : "issue",
        clientId: req.clientId, clientName: req.clientName,
        professionalId: req.professionalId || null, professionalName: req.professionalName || null,
        raisedBy: profile.id, raisedByName: profile.fullName, raisedByRole: profile.role,
        reason: String(reason).trim(),
        ...(isDissolve ? { dissolveRequestedBy: d.byName || null, dissolveReason: d.reason || null, dissolveStatus: d.status || null } : {}),
        status: "open", createdAt: ts()
      });
      if (isDissolve) {
        await D.requests.update(req.id, { "dissolve.reported": true, "dissolve.reportedBy": profile.id, "dissolve.reportedByName": profile.fullName });
        const p = party(req, profile);
        N.notify(p.otherId, `${profile.fullName} reported the dissolve disagreement on “${req.title}” to an admin`, { tab: DISSOLVE_TAB[p.otherRole], requestId: req.id, type: "info" });
      }
      A.log("report", `${profile.fullName} reported ${isDissolve ? "a dissolve disagreement" : "an issue"} on “${req.title}”`);
    },

    /** Admin resolves a dispute; optionally dissolves the project. */
    async resolve(dispute, { resolution, cancelProject }, admin) {
      resolution = String(resolution).trim();
      const t = ts(), uid = S.session.uid();
      let request = null;
      if (dispute.requestId && cancelProject) request = { id: dispute.requestId, patch: { status: "cancelled", cancelledAt: t, "dissolve.status": "admin_decided", "dissolve.reported": false } };
      else if (dispute.requestId && dispute.type === "dissolve") request = { id: dispute.requestId, patch: { dissolve: D.remove() } };
      const message = dispute.requestId ? {
        senderId: uid, senderName: admin.fullName, senderRole: "admin",
        text: `Dispute resolved by admin: ${resolution}${cancelProject ? " The project has been dissolved." : ""}`, createdAt: t
      } : null;
      await D.disputes.resolve({ id: dispute.id, patch: { status: "resolved", resolution, resolvedAt: t, resolvedBy: uid }, request, message });
      [dispute.clientId, dispute.professionalId].forEach((u) =>
        N.notify(u, `An admin resolved the dispute on “${dispute.projectTitle}”${cancelProject ? " and dissolved the project" : ""}`,
          { tab: u === dispute.clientId ? "workspace" : "projects", requestId: dispute.requestId || "", type: "info" }));
      A.log("dispute", `Admin resolved a dispute on “${dispute.projectTitle}”`);
    },

    /** Admin dissolves the project of an already-resolved report. */
    async dissolveProject(dispute, admin) {
      if (!dispute.requestId) throw new Error("This report isn't linked to a project.");
      const t = ts();
      await D.requests.updateWithMessage(dispute.requestId,
        { status: "cancelled", cancelledAt: t, "dissolve.status": "admin_decided", "dissolve.reported": false },
        { senderId: S.session.uid(), senderName: admin.fullName, senderRole: "admin", text: "This project has been dissolved by an admin.", createdAt: t });
      [dispute.clientId, dispute.professionalId].forEach((u) =>
        N.notify(u, `An admin dissolved the project “${dispute.projectTitle}”`, { tab: u === dispute.clientId ? "workspace" : "projects", requestId: dispute.requestId, type: "info" }));
      A.log("dispute", `Admin dissolved “${dispute.projectTitle}”`);
    },
    canDissolve(dispute, linkedRequest) { return !!(dispute.requestId && (!linkedRequest || linkedRequest.status === "accepted")); }
  };

  /* ============ flagged chat messages ============ */
  const flags = {
    watchAll: (cb, err) => D.flags.watchAll((l) => cb(l.sort(S.byNewest)), err),
    async report(req, msg, profile, reason) {
      await D.flags.add({
        requestId: req.id, requestTitle: req.title, messageId: msg.id, messageText: msg.text || "(attachment)",
        senderId: msg.senderId, senderName: msg.senderName, flaggedBy: profile.id, flaggedByName: profile.fullName,
        reason: String(reason).trim(), status: "open", createdAt: ts()
      });
      A.log("flag", `${profile.fullName} reported a message in “${req.title}”`);
    },
    async setStatus(flag, status) {
      await D.flags.update(flag.id, { status, reviewedBy: S.session.uid(), reviewedAt: ts() });
      A.log("flag", `Admin ${status === "dismissed" ? "dismissed" : "reviewed"} a flagged message in “${flag.requestTitle}”`);
    },
    async suspendSender(flag, sender) {
      if (!sender) throw new Error("Sender account not found.");
      if (sender.role === "admin") throw new Error("Admin accounts can't be suspended.");
      await D.flags.suspendSenderAndResolve(sender.id, flag.id, { status: "resolved", reviewedBy: S.session.uid(), reviewedAt: ts() });
      A.log("user", `Admin suspended ${sender.fullName} after a flagged message in “${flag.requestTitle}”`);
    }
  };

  /* ============ workspace chat ============ */
  const MAX_UPLOAD = 10 * 1024 * 1024, MAX_VIDEO_UPLOAD = 100 * 1024 * 1024, MAX_INLINE = 600 * 1024;
  const isVideo = (f) => (f.type || "").startsWith("video/") || /\.(mp4|mov|avi|mkv|webm|m4v)$/i.test(f.name || "");
  const limitFor = (f) => (isVideo(f) ? MAX_VIDEO_UPLOAD : MAX_UPLOAD);

  const chat = {
    isVideo, limitFor,
    /** Returns null if OK, else { mb, limitMb, video } describing why the file is rejected. */
    checkFile(f) {
      if (f.size <= limitFor(f)) return null;
      return { mb: (f.size / 1048576).toFixed(1), limitMb: Math.round(limitFor(f) / 1048576), video: isVideo(f) };
    },
    watch: (reqId, cb, err) => D.messages.watch(reqId, cb, err),
    list: (reqId) => D.messages.list(reqId),

    /** Cloudinary or Firebase Storage first; small files fall back to inline storage. */
    async upload(requestId, file, onProgress) {
      const useCloud = D.attachments.cloudinaryEnabled();
      try {
        return useCloud ? await D.attachments.cloudinaryUpload(requestId, file, onProgress)
                        : await D.attachments.storageUpload(requestId, file, onProgress);
      } catch (err) {
        console.warn("Upload failed, trying inline storage:", err);
        if (file.size <= MAX_INLINE) return D.attachments.inline(file);
        throw new Error(useCloud ? `Upload failed: ${err.message || "unknown error"}`
          : `File hosting isn't set up, so files are limited to ${Math.round(MAX_INLINE / 1024)} KB right now.`);
      }
    },

    async send(req, profile, uid, text, file, onProgress) {
      text = String(text || "").trim();
      if (!text && !file) return;
      const attachment = file ? await chat.upload(req.id, file, onProgress) : null;
      await D.messages.add(req.id, {
        senderId: uid, senderName: profile.fullName, senderRole: profile.role,
        text, ...(attachment ? { attachment } : {}), createdAt: ts()
      });
      const to = profile.role === "client" ? req.professionalId : req.clientId;
      N.notify(to, `${profile.fullName}: ${text ? text.slice(0, 70) : "sent a file"} · ${req.title}`, {
        tab: profile.role === "client" ? "projects" : "workspace", requestId: req.id, type: "message", key: `msg_${req.id}_${to}`
      });
    }
  };

  Object.assign(S, { requests, dissolve, disputes, flags, chat });
})(window.BA);
