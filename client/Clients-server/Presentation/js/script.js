/* =========================================================
   BA CONNECTS
   Firebase Compat + Frontend Functionality
   ========================================================= */

/* =========================================================
   1. FIREBASE INITIALIZATION
   ========================================================= */

const S = BA.services;


/* =========================================================
   2. ICONS
   ========================================================= */

const svgAttrs =
  'width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
  'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

const icons = {
  clean: `<svg ${svgAttrs}><path d="m14.5 4.5 5 5M12 7l5 5M4 20l4.2-1 8.3-8.3-4.2-4.2L4 14.8 4 20Z"/><path d="m4.5 14.5 5 5"/></svg>`,
  analysis: `<svg ${svgAttrs}><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 4 4M7.5 12.5V10m3 2.5V7.5m3 5V9"/></svg>`,
  chart: `<svg ${svgAttrs}><path d="M4 19V5M4 19h16"/><path d="m7 15 3.5-4 3 2 5-6"/></svg>`,
  intelligence: `<svg ${svgAttrs}><path d="M9 18h6M10 22h4"/><path d="M8.5 15.5C7 14.4 6 12.6 6 10.5a6 6 0 1 1 12 0c0 2.1-1 3.9-2.5 5"/><path d="M9 15.5h6V18H9z"/></svg>`,
  stats: `<svg ${svgAttrs}><path d="M4 20V10h4v10M10 20V4h4v16M16 20v-7h4v7"/></svg>`,
  predict: `<svg ${svgAttrs}><path d="M4 17 9 12l3 3 7-8"/><path d="M14 7h5v5"/></svg>`,
  dashboard: `<svg ${svgAttrs}><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 9v12M13 14h4M13 17h2"/></svg>`,
  strategy: `<svg ${svgAttrs}><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>`,
  forecast: `<svg ${svgAttrs}><path d="M4 18h16M6 15V9m4 6V6m4 9v-4m4 4V4"/></svg>`,
  research: `<svg ${svgAttrs}><path d="M4 5h16v14H4zM8 9h8M8 13h5"/><path d="M7 3v4M17 3v4"/></svg>`,
  optimize: `<svg ${svgAttrs}><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>`,
  kpi: `<svg ${svgAttrs}><path d="M4 19V5h16v14H4Z"/><path d="m7 15 3-3 2 2 5-6M15 8h2v2"/></svg>`,
  arrow: `<svg ${svgAttrs.replace('width="22" height="22"', 'width="18" height="18"')}><path d="M5 12h14M14 7l5 5-5 5"/></svg>`,
  sun: `<svg ${svgAttrs}><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>`,
  moon: `<svg ${svgAttrs}><path d="M20.5 14.2A8 8 0 0 1 9.8 3.5 8.5 8.5 0 1 0 20.5 14.2Z"/></svg>`
};


/* =========================================================
   3. SERVICES DATA
   ========================================================= */

const services = [
  { name: "Data Cleaning", icon: icons.clean, keywords: "quality preparation spreadsheet excel", description: "Prepare accurate, consistent datasets by resolving duplicates, missing values, and formatting issues." },
  { name: "Data Analysis", icon: icons.analysis, keywords: "insights trends exploratory diagnostic", description: "Uncover patterns and meaningful insights that answer your most important business questions." },
  { name: "Data Visualization", icon: icons.chart, keywords: "charts reports storytelling tableau", description: "Turn complex metrics into clear, compelling charts and executive-ready data stories." },
  { name: "Business Intelligence", icon: icons.intelligence, keywords: "bi reporting power bi decision support", description: "Build a reliable reporting ecosystem that gives teams one clear view of performance." },
  { name: "Statistical Analysis", icon: icons.stats, keywords: "statistics hypothesis regression testing", description: "Validate assumptions and quantify relationships with rigorous statistical methods." },
  { name: "Predictive Modeling", icon: icons.predict, keywords: "machine learning prediction regression ai", description: "Use historical data to anticipate customer behavior, risk, demand, and outcomes." },
  { name: "Dashboard Development", icon: icons.dashboard, keywords: "power bi tableau looker reporting kpi", description: "Create interactive Power BI, Tableau, or Looker dashboards tailored to each role." },
  { name: "Business Strategy Analytics", icon: icons.strategy, keywords: "consulting planning growth decision", description: "Translate evidence into practical recommendations, priorities, and growth plans." },
  { name: "Sales & Demand Forecasting", icon: icons.forecast, keywords: "sales demand revenue inventory time series", description: "Plan confidently with forecasts for revenue, inventory, staffing, and demand." },
  { name: "Market & Customer Research", icon: icons.research, keywords: "customer segmentation survey market competitor", description: "Understand segments, customer needs, competitors, and market opportunities." },
  { name: "Process Optimization", icon: icons.optimize, keywords: "operations efficiency workflow lean", description: "Identify bottlenecks, reduce waste, and improve how work moves across your business." },
  { name: "KPI & Performance Reporting", icon: icons.kpi, keywords: "metrics scorecard performance objectives", description: "Define the right metrics and automate reporting that keeps teams aligned." }
];


/* =========================================================
   4. HOW IT WORKS DATA
   ========================================================= */

const steps = [
  { number: "01", title: "Tell us what you need", text: "Choose a service or describe your business challenge, desired outcome, timeline, and available data. We help shape it into a clear project brief." },
  { number: "02", title: "Meet matched experts", text: "Review vetted Business Analytics professionals matched to your industry, tools, budget, and project requirements." },
  { number: "03", title: "Choose with confidence", text: "Compare expertise, proposals, and availability. Select the professional who best understands your goals before work begins." },
  { number: "04", title: "Collaborate & deliver", text: "Keep files, messages, milestones, and feedback together in one secure workspace until your project is successfully completed." }
];


/* =========================================================
   5. DOM REFERENCES
   ========================================================= */

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);

const searchInput = $("#service-search");
const clearBtn = $("#clear-search");
const quickResults = $("#quick-results");
const serviceGrid = $("#service-grid");
const stepsWrap = $("#steps");
const themeToggle = $("#theme-toggle");
const menuButton = $("#menu-button");
const mobileNav = $("#mobile-nav");
const backdrop = $("#modal-backdrop");
const toast = $("#toast");


/* =========================================================
   6. RENDERING FUNCTIONS
   ========================================================= */

function renderQuickResults(query = "") {
  const q = query.trim().toLowerCase();

  const list = q
    ? services.filter((s) => `${s.name} ${s.description} ${s.keywords}`.toLowerCase().includes(q))
    : services;

  if (!list.length) {
    quickResults.innerHTML = `
      <div class="empty-state">
        <strong>No exact match found</strong>
        <span>Try “dashboard,” “forecasting,” or “customer research.”</span>
      </div>`;
    return;
  }

  quickResults.innerHTML = list
    .map(
      (s) => `
      <button data-service="${s.name}">
        <span class="result-icon">${s.icon}</span>
        <span>${s.name}</span>
        ${icons.arrow}
      </button>`
    )
    .join("");
}

function renderServiceGrid() {
  serviceGrid.innerHTML = services
    .map(
      (s) => `
      <button class="service-card" data-service="${s.name}">
        <span class="service-icon">${s.icon}</span>
        <h3>${s.name}</h3>
        <p>${s.description}</p>
        <span class="card-link">Find an expert ${icons.arrow}</span>
      </button>`
    )
    .join("");
}

function renderSteps() {
  stepsWrap.innerHTML = steps
    .map(
      (step, i) => `
      <article class="step-card">
        <div class="step-top">
          <span class="step-number">${step.number}</span>
          ${i < steps.length - 1 ? '<span class="step-line"></span>' : ""}
        </div>
        <h3>${step.title}</h3>
        <p>${step.text}</p>
      </article>`
    )
    .join("");
}


/* =========================================================
   7. GENERAL BEHAVIOUR
   ========================================================= */

function scrollToSection(id) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  closeMobileMenu();
}

function setSearch(value) {
  searchInput.value = value;
  clearBtn.hidden = !value;
  renderQuickResults(value);
}

function selectService(name) {
  setSearch(name);
  searchInput.scrollIntoView({ behavior: "smooth", block: "center" });
}

function closeMobileMenu() {
  mobileNav.classList.remove("open");
  menuButton.setAttribute("aria-expanded", "false");
}


/* =========================================================
   8. THEME
   ========================================================= */

function applyTheme(isDark) {
  document.documentElement.classList.toggle("dark", isDark);
  themeToggle.innerHTML = isDark ? icons.sun : icons.moon;
  themeToggle.setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} mode`);
  try { localStorage.setItem("ba-theme", isDark ? "dark" : "light"); } catch (_) {}
}


/* =========================================================
   9. AUTHENTICATION MODAL
   ========================================================= */

let authMode = null;

function openModal(mode) {
  authMode = mode;
  const signup = mode === "signup";

  $("#modal-eyebrow").textContent = signup ? "Join BA Connects" : "Welcome back";
  $("#modal-title").textContent = signup ? "Create your account" : "Sign in to your account";
  $("#modal-subtitle").textContent = signup
    ? "Start connecting with Business Analytics expertise."
    : "Continue managing your analytics projects.";

  $("#role-field").hidden = !signup;
  $("#name-field").hidden = !signup;
  $("#full-name").required = signup;
  $("#submit-label").textContent = signup ? "Create account" : "Sign in";
  $("#switch-auth").textContent = signup ? "Already have an account? Sign in" : "New to BA Connects? Create an account";

  if (signup) {
    const clientRadio = $('input[name="role"][value="client"]');
    if (clientRadio) clientRadio.checked = true;
  }

  backdrop.hidden = false;
  closeMobileMenu();
}

function closeModal() {
  backdrop.hidden = true;
  authMode = null;
}


/* =========================================================
   10. TOAST NOTIFICATIONS
   ========================================================= */

let toastTimer;

function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 3500);
}


/* =========================================================
   11. ROLE-BASED REDIRECTION
   ========================================================= */

function redirectByRole(role) {
  const destination = S.DASHBOARDS[role];

  if (!destination) {
    showToast("Invalid account role. Please contact the administrator.");
    return;
  }

  window.location.replace(destination);
}


/* =========================================================
   14. AUTH FORM SUBMISSION
   ========================================================= */

$("#auth-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!authMode) return;

  const form = e.target;
  const formData = new FormData(form);
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  const fullName = String(formData.get("fullName") || "").trim();
  const role = String(formData.get("role") || "");
  const wasSignup = authMode === "signup";
  const submitBtn = form.querySelector("button[type='submit']");
  const originalLabel = $("#submit-label").textContent;

  try {
    submitBtn.disabled = true;
    $("#submit-label").textContent = "Please wait...";

    if (wasSignup) {
      await S.auth.register(fullName, email, password, role);
      showToast("Account created successfully!");
      setTimeout(() => redirectByRole(role), 1000);
    } else {
      const userRole = await S.auth.login(email, password);
      showToast("Welcome back!");
      setTimeout(() => redirectByRole(userRole), 1000);
    }
  } catch (error) {
    console.error("Authentication error:", error);
    let message = error.message;
    switch (error.code) {
      case "auth/email-already-in-use": message = "This email address is already registered."; break;
      case "auth/invalid-email": message = "Please enter a valid email address."; break;
      case "auth/weak-password": message = "Your password is too weak."; break;
      case "auth/invalid-credential":
      case "auth/invalid-login-credentials":
      case "auth/wrong-password": message = "Incorrect email or password."; break;
      case "auth/network-request-failed": message = "Network error. Check your internet connection."; break;
      case "auth/operation-not-allowed": message = "Email/password sign-in is not enabled in the Firebase console."; break;
      case "auth/user-not-found": message = "Account not found."; break;
      case "auth/too-many-requests": message = "Too many attempts. Please try again later."; break;
    }
    showToast(message);
  } finally {
    submitBtn.disabled = false;
    $("#submit-label").textContent = originalLabel;
  }
});


/* =========================================================
   15. SEARCH EVENTS
   ========================================================= */

searchInput.addEventListener("input", (e) => setSearch(e.target.value));
clearBtn.addEventListener("click", () => setSearch(""));


/* =========================================================
   16. GLOBAL CLICK EVENTS
   ========================================================= */

document.addEventListener("click", (e) => {
  const serviceBtn = e.target.closest("[data-service]");
  if (serviceBtn) selectService(serviceBtn.dataset.service);

  const scrollBtn = e.target.closest("[data-scroll]");
  if (scrollBtn) scrollToSection(scrollBtn.dataset.scroll);

  const authBtn = e.target.closest("[data-auth]");
  if (authBtn) openModal(authBtn.dataset.auth);
});


/* =========================================================
   17. HEADER EVENTS
   ========================================================= */

$("#brand-home").addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
themeToggle.addEventListener("click", () => applyTheme(!document.documentElement.classList.contains("dark")));
menuButton.addEventListener("click", () => {
  const open = mobileNav.classList.toggle("open");
  menuButton.setAttribute("aria-expanded", String(open));
});


/* =========================================================
   18. MODAL EVENTS
   ========================================================= */

$("#modal-close").addEventListener("click", closeModal);
backdrop.addEventListener("mousedown", (e) => { if (e.target === backdrop) closeModal(); });
$("#switch-auth").addEventListener("click", () => openModal(authMode === "signup" ? "signin" : "signup"));
window.addEventListener("keydown", (e) => { if (e.key === "Escape" && authMode) closeModal(); });


/* =========================================================
   19. INITIALIZATION
   ========================================================= */

document.querySelectorAll(".arrow-slot").forEach((el) => { el.innerHTML = icons.arrow; });
$("#service-count").textContent = `${services.length} services`;

let savedDark = false;
try { savedDark = localStorage.getItem("ba-theme") === "dark"; } catch (_) {}
applyTheme(savedDark);
renderQuickResults();
renderServiceGrid();
renderSteps();

/* =========================================================
   20. SIGNED-IN STATE + FLASH MESSAGES
   ========================================================= */

// Message left by a dashboard (e.g. "Your account has been suspended")
const flash = sessionStorage.getItem("ba-flash");
if (flash) {
  sessionStorage.removeItem("ba-flash");
  showToast(flash);
}

// If the visitor is already signed in, swap Sign In / Sign Up for a Dashboard button
S.auth.onceVisitorRole((role) => {
  if (!role || authMode === "signup") return;

  // Header buttons: Sign In -> Dashboard, Sign Up -> Log out
  $$(".site-header [data-auth]").forEach((el) => {
    if (el.dataset.auth === "signin") {
      el.textContent = "Dashboard";
      el.dataset.dashboard = role;
    } else {
      el.textContent = "Log out";
      el.dataset.logout = "1";
    }
    delete el.dataset.auth;
  });

  // Every other call-to-action (Get Started, Start your project) -> Dashboard
  $$("[data-auth]").forEach((el) => {
    el.dataset.dashboard = role;
    delete el.dataset.auth;
  });
});

document.addEventListener("click", (e) => {
  const dash = e.target.closest("[data-dashboard]");
  if (dash) redirectByRole(dash.dataset.dashboard);

  if (e.target.closest("[data-logout]")) {
    S.auth.logout().then(() => window.location.reload());
  }
});

console.log("BA Connects initialized successfully.");

