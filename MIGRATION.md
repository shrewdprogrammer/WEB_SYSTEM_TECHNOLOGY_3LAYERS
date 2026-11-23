# 3-layer refactor — status

Stack kept: vanilla JS, Firebase compat v10 (CDN), Express static server (serves client/Clients-server).

```
client/Clients-server/
  Data/            firebase.js, repositories.js        -> BA.data   (only code that touches Firebase)
  Business/        core.js auth.js requests.js users.js -> BA.services (calls BA.data only)
  Presentation/
    js/portal.js   CONVERTED  (calls BA.services only)
    css/, pages/   move your existing css/ and pages/ here; fix the script paths (below)
```

## Script tags for every page (inside Presentation/pages/)
```html
<script src="https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js"></script>
<script src="https://www.gstatic.com/firebasejs/10.7.1/firebase-auth-compat.js"></script>
<script src="https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore-compat.js"></script>
<script src="https://www.gstatic.com/firebasejs/10.7.1/firebase-storage-compat.js"></script> <!-- dashboards -->
<script src="../../Data/firebase.js"></script>
<script src="../../Data/repositories.js"></script>
<script src="../../Business/core.js"></script>
<script src="../../Business/auth.js"></script>
<script src="../../Business/requests.js"></script>
<script src="../../Business/users.js"></script>
<script src="../js/portal.js"></script>
```
`../css/...` links keep working. In server/app.js the redirect becomes `/Presentation/pages/main.html`.

## Progress
- [x] Data layer, Business layer, layer checker
- [x] portal.js  (Presentation/js/portal.js)
- [x] signin.html / signup.html need ONLY the script-tag change above (they just call initAuthPage)
- [x] client-dashboard.html inline script
- [x] professional-dashboard.html inline script
- [x] admin-dashboard.html inline script
- [x] main.html + script.js (public page; duplicates auth code)

IMPORTANT: the converted portal.js no longer exposes `db`, `auth`, `FieldValue`, `snapList`, `notifyUser`, `logAudit`.
The three dashboards still use them, so keep your OLD portal.js for the dashboards until each one is converted.
