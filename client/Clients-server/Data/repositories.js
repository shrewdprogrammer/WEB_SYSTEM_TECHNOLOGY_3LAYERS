/* DATA LAYER — repositories. Only place that touches Firestore / Auth / Storage / Cloudinary.
   No business rules here: just reads, writes, subscriptions and atomic batches. */
(function (BA) {
  const { db, auth, ready, FieldValue } = BA.core;
  const col = (n) => db.collection(n);
  const snapList = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) }));
  const one = (snap) => (snap.exists ? { id: snap.id, ...snap.data() } : null);

  const stamp = () => FieldValue.serverTimestamp();   // server time marker
  const remove = () => FieldValue.delete();           // "delete this field" marker

  /* ---------- auth ---------- */
  const authRepo = {
    ready: () => ready,
    signIn: (email, pw) => auth.signInWithEmailAndPassword(email, pw).then((c) => c.user),
    signUp: (email, pw) => auth.createUserWithEmailAndPassword(email, pw).then((c) => c.user),
    signOut: () => auth.signOut(),
    deleteCurrentUser: (user) => user.delete(),
    onChange: (cb) => auth.onAuthStateChanged(cb)
  };

  /* ---------- users ---------- */
  const users = {
    get: async (uid) => one(await col("users").doc(uid).get()),
    create: (uid, data) => col("users").doc(uid).set(data),
    update: (uid, patch) => col("users").doc(uid).update(patch),
    watch: (uid, cb, err) => col("users").doc(uid).onSnapshot((s) => cb(one(s)), err),
    watchAll: (cb, err) => col("users").onSnapshot((s) => cb(snapList(s)), err),
    watchProfessionals: (cb, err) =>
      col("users").where("role", "==", "professional").onSnapshot((s) => cb(snapList(s)), err)
  };

  /* ---------- requests (+ chat messages sub-collection) ---------- */
  const requests = {
    get: async (id) => one(await col("requests").doc(id).get()),
    add: async (data) => (await col("requests").add(data)).id,
    update: (id, patch) => col("requests").doc(id).update(patch),
    /** Atomic: patch the request AND post a chat message. */
    updateWithMessage(id, patch, message) {
      const ref = col("requests").doc(id), batch = db.batch();
      batch.update(ref, patch);
      batch.set(ref.collection("messages").doc(), message);
      return batch.commit();
    },
    watchForClient: (uid, cb, err) => col("requests").where("clientId", "==", uid).onSnapshot((s) => cb(snapList(s)), err),
    watchForProfessional: (uid, cb, err) => col("requests").where("professionalId", "==", uid).onSnapshot((s) => cb(snapList(s)), err),
    watchAll: (cb, err) => col("requests").onSnapshot((s) => cb(snapList(s)), err)
  };

  const messages = {
    watch: (reqId, cb, err) =>
      col("requests").doc(reqId).collection("messages").orderBy("createdAt").onSnapshot((s) => cb(snapList(s)), err),
    list: async (reqId) => snapList(await col("requests").doc(reqId).collection("messages").orderBy("createdAt").get()),
    add: (reqId, data) => col("requests").doc(reqId).collection("messages").add(data)
  };

  /* ---------- disputes ---------- */
  const disputes = {
    add: (data) => col("disputes").add(data),
    watchRaisedBy: (uid, cb, err) => col("disputes").where("raisedBy", "==", uid).onSnapshot((s) => cb(snapList(s)), err),
    watchAll: (cb, err) => col("disputes").onSnapshot((s) => cb(snapList(s)), err),
    /** Atomic: update dispute, optionally patch the request, optionally post a chat message. */
    resolve({ id, patch, request = null, message = null }) {
      const batch = db.batch();
      batch.update(col("disputes").doc(id), patch);
      if (request) batch.update(col("requests").doc(request.id), request.patch);
      if (request && message) batch.set(col("requests").doc(request.id).collection("messages").doc(), message);
      return batch.commit();
    }
  };

  /* ---------- flags ---------- */
  const flags = {
    add: (data) => col("flags").add(data),
    update: (id, patch) => col("flags").doc(id).update(patch),
    watchAll: (cb, err) => col("flags").onSnapshot((s) => cb(snapList(s)), err),
    suspendSenderAndResolve(userId, flagId, flagPatch) {
      const batch = db.batch();
      batch.update(col("users").doc(userId), { status: "suspended" });
      batch.update(col("flags").doc(flagId), flagPatch);
      return batch.commit();
    }
  };

  /* ---------- notifications / announcements / audit / settings ---------- */
  const notifications = {
    add: (data) => col("notifications").add(data),
    setByKey: (key, data) => col("notifications").doc(key).set(data),
    markRead: (id) => col("notifications").doc(id).update({ read: true }),
    markManyRead(ids) {
      const batch = db.batch();
      ids.forEach((id) => batch.update(col("notifications").doc(id), { read: true }));
      return batch.commit();
    },
    watchFor: (uid, cb, err) => col("notifications").where("userId", "==", uid).onSnapshot((s) => cb(snapList(s)), err)
  };

  const announcements = {
    add: (data) => col("announcements").add(data),
    delete: (id) => col("announcements").doc(id).delete(),
    watchAll: (cb, err) => col("announcements").onSnapshot((s) => cb(snapList(s)), err)
  };

  const audit = {
    add: (data) => col("auditLogs").add(data),
    watchAll: (cb, err) => col("auditLogs").onSnapshot((s) => cb(snapList(s)), err)
  };

  const settings = {
    watchServices: (cb, err) =>
      col("settings").doc("services").onSnapshot((s) => cb(s.exists ? s.data().list : null), err),
    saveServices: (list) => col("settings").doc("services").set({ list, updatedAt: stamp() })
  };

  /* ---------- attachments (Cloudinary / Firebase Storage / inline base64) ---------- */
  const CLOUDINARY_CLOUD_NAME = "";    // fill in to enable Cloudinary
  const CLOUDINARY_UPLOAD_PRESET = ""; // must be an UNSIGNED preset

  const attachments = {
    cloudinaryEnabled: () => !!(CLOUDINARY_CLOUD_NAME && CLOUDINARY_UPLOAD_PRESET),

    storageUpload(requestId, file, onProgress) {
      return new Promise((resolve, reject) => {
        if (!firebase.storage) return reject({ code: "storage/unavailable" });
        let ref, task, moved = false, done = false;
        try {
          const safe = file.name.replace(/[^\w.\-]+/g, "_");
          ref = firebase.storage().ref(`attachments/${requestId}/${Date.now()}_${safe}`);
          task = ref.put(file, { contentType: file.type || "application/octet-stream" });
        } catch (err) { return reject({ code: "storage/unavailable", message: err.message }); }
        const stall = setTimeout(() => { if (!moved && !done) { task.cancel(); reject({ code: "storage/unavailable" }); } }, 12000);
        task.on("state_changed",
          (s) => { if (s.bytesTransferred > 0) moved = true; onProgress && onProgress(Math.round((s.bytesTransferred / s.totalBytes) * 100)); },
          (err) => { done = true; clearTimeout(stall); reject(err); },
          async () => {
            done = true; clearTimeout(stall);
            try { resolve({ name: file.name, size: file.size, url: await ref.getDownloadURL() }); }
            catch (err) { reject(err); }
          });
      });
    },

    cloudinaryUpload(requestId, file, onProgress) {
      return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest(), form = new FormData();
        form.append("file", file);
        form.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
        form.append("folder", `attachments/${requestId}`);
        xhr.open("POST", `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/auto/upload`);
        xhr.upload.onprogress = (e) => { if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100)); };
        xhr.timeout = 600000;
        xhr.onload = () => {
          let data = {};
          try { data = JSON.parse(xhr.responseText); } catch (_) {}
          if (xhr.status >= 200 && xhr.status < 300 && data.secure_url) resolve({ name: file.name, size: file.size, url: data.secure_url });
          else reject(new Error((data.error && data.error.message) || `Cloudinary upload failed (${xhr.status}).`));
        };
        xhr.onerror = () => reject(new Error("Couldn't reach Cloudinary. Check your internet connection."));
        xhr.ontimeout = () => reject(new Error("The upload timed out."));
        xhr.send(form);
      });
    },

    inline(file) {
      return new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve({ name: file.name, size: file.size, url: r.result, inline: true });
        r.onerror = () => reject(new Error("Couldn't read that file."));
        r.readAsDataURL(file);
      });
    }
  };

  BA.data = { stamp, remove, auth: authRepo, users, requests, messages, disputes, flags, notifications, announcements, audit, settings, attachments };
})(window.BA);
