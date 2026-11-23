/* BUSINESS LAYER — authentication & account rules. */
(function (BA) {
  const D = BA.data, S = BA.services;

  const withTimeout = (p, ms, msg) => {
    let t;
    return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(new Error(msg)), ms); })]).finally(() => clearTimeout(t));
  };

  S.auth = {
    /** Create account + profile. Rolls the auth account back if the profile can't be saved. Returns the role. */
    async register(fullName, email, password, role) {
      if (!["client", "professional"].includes(role)) throw new Error("Please choose Client or Professional.");
      await D.auth.ready();
      const user = await D.auth.signUp(email, password);
      try {
        await withTimeout(D.users.create(user.uid, {
          fullName: fullName.trim(), email: user.email, role, status: "active", verified: false,
          ...(role === "professional" ? { verificationStatus: "pending", availability: "available" } : {}),
          createdAt: D.stamp()
        }), 10000, "Timed out while saving your profile.");
        D.audit.add({
          type: "signup", text: `${fullName.trim()} registered as a ${role}`,
          actorId: user.uid, actorName: fullName.trim(), actorRole: role, createdAt: D.stamp()
        }).catch(() => {});
      } catch (err) {
        console.error("Profile creation failed:", err);
        await D.auth.deleteCurrentUser(user).catch(() => D.auth.signOut());
        const reason = err.code === "permission-denied"
          ? "Permission denied: publish firestore.rules in the Firebase console."
          : err.code === "unavailable" || /timed out/i.test(err.message)
            ? "Could not reach Firestore: check the database exists and try again."
            : (err.code || err.message);
        throw new Error("We couldn't save your profile. " + reason);
      }
      return role;
    },

    /** Sign in and validate the account. Returns the role. */
    async login(email, password) {
      await D.auth.ready();
      const user = await D.auth.signIn(email, password);
      let profile;
      try { profile = await D.users.get(user.uid); }
      catch (err) { await D.auth.signOut(); throw err; }
      if (!profile) { await D.auth.signOut(); throw new Error("User profile not found. Please contact the administrator."); }
      if (profile.status === "suspended") { await D.auth.signOut(); throw new Error("Your account has been suspended. Please contact support."); }
      if (!S.DASHBOARDS[profile.role]) { await D.auth.signOut(); throw new Error("Invalid account role."); }
      return profile.role;
    },

    async logout() {
      S.audit.log("logout", `${(S.session.get().profile || {}).fullName || "User"} signed out`);
      await D.auth.signOut();
    },

    /** For public pages: resolves the role of an already-signed-in, non-suspended user (or null). */
    async resolveVisitor(user) {
      if (!user) return null;
      const p = await D.users.get(user.uid);
      return p && p.status !== "suspended" ? p.role : null;
    },

    /** For public/auth pages: calls back ONCE with the visitor's role (or null if signed out / suspended). */
    onceVisitorRole(cb) {
      let unsub = null, done = false;
      unsub = D.auth.onChange(async (user) => {
        if (done) return;
        done = true;
        if (unsub) unsub();
        try { cb(await S.auth.resolveVisitor(user)); } catch (_) { cb(null); }
      });
    },

    /**
     * Route guard for dashboards. Calls back with a decision; presentation decides how to redirect.
     * outcome: "signed-out" | "missing" | "suspended" | "wrong-role" | "ok"
     */
    guard(role, cb) {
      return D.auth.onChange(async (user) => {
        if (!user) return cb({ outcome: "signed-out" });
        try {
          const profile = await D.users.get(user.uid);
          if (!profile) { await D.auth.signOut(); return cb({ outcome: "missing" }); }
          if (profile.status === "suspended") { await D.auth.signOut(); return cb({ outcome: "suspended" }); }
          if (profile.role !== role) return cb({ outcome: "wrong-role", role: profile.role });
          S.session.set(user, profile);
          cb({ outcome: "ok", user, profile });
        } catch (err) { cb({ outcome: "error", error: err }); }
      });
    },

    /** Live own profile (keeps session in sync). */
    watchProfile(uid, cb, err) {
      return D.users.watch(uid, (p) => { if (!p) return; S.session.setProfile(p); cb(p); }, err);
    }
  };
})(window.BA);
