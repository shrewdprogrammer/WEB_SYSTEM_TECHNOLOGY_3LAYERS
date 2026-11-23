# BA Connects — 3-layer structure

```
ba-connects/
├─ server/app.js                    Express static server
├─ scripts/check-layers.js          npm run check
├─ package.json
└─ client/Clients-server/
   ├─ Data/          firebase.js, repositories.js            -> BA.data
   ├─ Business/      core.js, auth.js, requests.js, users.js -> BA.services
   └─ Presentation/
      ├─ js/         portal.js, script.js
      ├─ css/        styles.css, portal.css
      └─ pages/      main, signin, signup, client-/professional-/admin-dashboard .html
```

## Run
```
npm install
npm start          # http://localhost:3000
npm run check      # layer rules: Data / Business / Presentation (js + inline page scripts)
```

Firebase rules (firestore.rules / storage.rules) are not part of this folder; publish them in the Firebase console.
