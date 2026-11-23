/* BUSINESS LAYER — profiles, expert verification, user admin, announcements. */
(function (BA) {
  const D = BA.data, S = BA.services, A = S.audit, N = S.notifications;
  const ts = () => D.stamp();
  const PHONE = /^[+()\d\s-]{7,20}$/;
  const verifStatus = (u) => u.verificationStatus || (u.verified ? "approved" : "pending");

  const profiles = {
    verifStatus,
    isListed: (u) => u.status !== "suspended" && (u.verified === true || u.verificationStatus === "approved"),
    watchProfessionals: (cb, err) => D.users.watchProfessionals((l) => cb(l.filter(profiles.isListed)), err),

    clientFields: (p = {}) => [
      ["Full name", !!p.fullName], ["Phone number", !!p.phone], ["Professional role", !!p.jobRole],
      ["Account type", !!p.accountType], ["Company name", p.accountType !== "company" || !!p.companyName]
    ],
    professionalFields: (p = {}) => [
      ["Display name", !!p.fullName], ["Contact number", !!p.phone], ["Headline", !!p.headline], ["Bio", !!p.bio],
      ["Services", S.listFrom(p.services).length > 0], ["Skills & tools", S.listFrom(p.skills).length > 0],
      ["Experience", p.experience !== undefined && p.experience !== "" && p.experience !== null],
      ["Hourly rate", Number(p.hourlyRate) > 0], ["Certifications", !!p.certifications]
    ],
    completion: (fields) => S.completion(fields),

    /** values: plain strings. Returns { ok, errors:{field:msg} }. */
    validateClient(v) {
      const errors = {};
      if (v.fullName.length < 2) errors.fullName = "Please enter your full name.";
      if (!PHONE.test(v.phone)) errors.phone = "Enter a valid phone number (7–20 digits).";
      if (v.jobRole.length < 2) errors.jobRole = "Tell us your professional role.";
      if (v.accountType === "company" && v.companyName.length < 2) errors.companyName = "Company name is required for company accounts.";
      return { ok: !Object.keys(errors).length, errors };
    },
    validateProfessional(v, services) {
      const errors = {};
      if (v.fullName.length < 2) errors.fullName = "Please enter your display name.";
      if (!PHONE.test(v.phone)) errors.phone = "Enter a valid contact number.";
      if (v.headline.length < 5) errors.headline = "Add a short headline (at least 5 characters).";
      if (v.bio.length < 20) errors.bio = "Write a bio of at least 20 characters.";
      if (!services.length) errors.services = "Select at least one service.";
      if (!S.listFrom(v.skills).length) errors.skills = "List at least one skill or tool.";
      const exp = Number(v.experience);
      if (v.experience === "" || !Number.isFinite(exp) || exp < 0 || exp > 60) errors.experience = "Enter years of experience (0–60).";
      if (!(Number(v.hourlyRate) > 0)) errors.hourlyRate = "Enter an hourly rate above 0.";
      if (v.certifications.length < 2) errors.certifications = "List a certification, or write “None yet”.";
      return { ok: !Object.keys(errors).length, errors };
    },

    async saveClient(uid, v) {
      const type = v.accountType === "company" ? "company" : "personal";
      await D.users.update(uid, { fullName: v.fullName, phone: v.phone, jobRole: v.jobRole, accountType: type,
        companyName: type === "company" ? v.companyName : "", updatedAt: ts() });
      A.log("profile", `${v.fullName} updated their client profile`);
    },
    async saveProfessional(uid, v, services) {
      await D.users.update(uid, { fullName: v.fullName, phone: v.phone, headline: v.headline, bio: v.bio,
        services, skills: S.listFrom(v.skills), experience: Number(v.experience), hourlyRate: Number(v.hourlyRate),
        certifications: v.certifications, updatedAt: ts() });
      A.log("profile", `${v.fullName} updated their expert profile`);
    },
    async setAvailability(uid, available) { await D.users.update(uid, { availability: available ? "available" : "busy" }); },

    /** Directory search / sort rules for the client dashboard. */
    searchExperts(experts, { q = "", tag = "all", sort = "rec" }) {
      q = q.trim().toLowerCase(); tag = tag.toLowerCase();
      const terms = (e) => [...S.listFrom(e.services), ...S.listFrom(e.skills), ...S.listFrom(e.tools)].map((s) => s.toLowerCase());
      const score = (e) => (e.availability !== "busy" ? 1000 : 0) + (Number(e.rating) || 0) * 100 + Math.min(Number(e.experience) || 0, 30);
      const list = experts.filter((e) => (tag === "all" || terms(e).includes(tag)) &&
        (!q || `${e.fullName} ${e.headline || ""} ${terms(e).join(" ")}`.toLowerCase().includes(q)));
      return list.sort((a, b) =>
        sort === "name" ? String(a.fullName).localeCompare(String(b.fullName))
        : sort === "rating" ? (Number(b.rating) || 0) - (Number(a.rating) || 0) || String(a.fullName).localeCompare(String(b.fullName))
        : score(b) - score(a));
    }
  };

  const admin = {
    watchUsers: (cb, err) => D.users.watchAll((l) => cb(l.sort(S.byNewest)), err),
    experts: (users) => users.filter((u) => u.role === "professional"),
    pendingExperts: (users) => admin.experts(users).filter((u) => verifStatus(u) === "pending"),
    filterUsers(users, { q = "", role = "all", status = "all" }) {
      q = q.trim().toLowerCase();
      return users.filter((u) => (role === "all" || u.role === role) &&
        (status === "all" || (u.status === "suspended" ? "suspended" : "active") === status) &&
        (!q || `${u.fullName} ${u.email}`.toLowerCase().includes(q)));
    },
    filterRequests(reqs, { q = "", status = "all", service = "all" }) {
      q = q.trim().toLowerCase();
      return reqs.filter((r) => (status === "all" || r.status === status) && (service === "all" || r.service === service) &&
        (!q || `${r.title} ${r.clientName} ${r.professionalName}`.toLowerCase().includes(q)));
    },
    demandBreakdown(reqs, limit = 8) {
      const counts = {};
      reqs.forEach((r) => { if (r.service) counts[r.service] = (counts[r.service] || 0) + 1; });
      return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, limit);
    },

    async toggleSuspend(user) {
      const suspending = user.status !== "suspended";
      await D.users.update(user.id, { status: suspending ? "suspended" : "active" });
      A.log("user", `Admin ${suspending ? "suspended" : "reactivated"} ${user.fullName} (${user.role})`);
      return suspending;
    },
    async approveExpert(user) {
      await D.users.update(user.id, { verified: true, verificationStatus: "approved", rejectionNote: D.remove(), verifiedAt: ts() });
      N.notify(user.id, "Your expert profile was approved. You're now listed in the Expert Directory.", { tab: "profile", type: "info" });
      A.log("verification", `Admin approved expert ${user.fullName}`);
    },
    async rejectExpert(user, note) {
      note = String(note || "").trim();
      await D.users.update(user.id, { verified: false, verificationStatus: "rejected", rejectionNote: note });
      N.notify(user.id, `Your expert verification was declined.${note ? " Note: " + note : ""}`, { tab: "profile", type: "info" });
      A.log("verification", `Admin rejected expert ${user.fullName}`);
    },

    async announce(target, message, adminProfile) {
      message = String(message || "").trim();
      if (message.length < 5) throw new Error("Write a longer message.");
      await D.announcements.add({ target, message, authorId: S.session.uid(), authorName: adminProfile.fullName, createdAt: ts() });
      A.log("announcement", `Admin broadcast an announcement to ${{ all: "Everyone", client: "Clients", professional: "Experts" }[target]}`);
    },
    async deleteAnnouncement(id) { await D.announcements.delete(id); A.log("announcement", "Admin deleted an announcement"); }
  };

  Object.assign(S, { profiles, admin });
})(window.BA);
