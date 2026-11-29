const API_BASE = "https://railway-reservation-backend-wzbu.onrender.com";

const state = {
  view: "trains",
  allTrains: [],
  displayedTrains: [],
  lastSearch: null,
  bookings: [],
  adminFilter: "ALL",
  currentPnrBooking: null,
  selectedTrainForBooking: null,
  lastBookedPnr: null,
  user: null,
  token: null,
  recentBookings: [],
};

const STORAGE_USER_KEY = "raildesk_user";
const STORAGE_TOKEN_KEY = "raildesk_token";
const STORAGE_RECENT_KEY = "raildesk_recent_pnrs";

// Conditional progressive-enhancement fallbacks
if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
  import("https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js").catch(() => { });
}

function setupDialogLightDismissFallback() {
  if ("closedBy" in HTMLDialogElement.prototype) return;
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener("pointerdown", (e) => {
      pressedOutside = outside(e, dialog);
    });
    dialog.addEventListener("pointerup", (e) => {
      if (pressedOutside && outside(e, dialog)) dialog.close();
    });
  }
}

// Accessible ARIA validation sync (:user-invalid + fallback)
const ValidationSync = (() => {
  const dirtyState = new WeakMap();
  const flagged = new WeakSet();
  const announced = new WeakSet();
  const supportsUserInvalid = CSS.supports("selector(:user-invalid)");

  const announcer = document.createElement("div");
  announcer.setAttribute("aria-live", "polite");
  announcer.classList.add("visually-hidden");
  document.body.append(announcer);
  let announceTimer;
  let announcedField;

  const linkError = (el, shown) => {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const ids = (el.getAttribute("aria-describedby") || "")
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
    else el.removeAttribute("aria-describedby");
  };

  const spokenText = (node) => {
    const copy = node.cloneNode(true);
    copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
    copy.querySelectorAll('[role="img"][aria-label]').forEach((n) => {
      n.replaceWith(`${n.getAttribute("aria-label")}: `);
    });
    return copy.textContent.replace(/\s+/g, " ").trim();
  };

  const announceError = (el) => {
    const errorEl = document.getElementById(el.dataset.error);
    if (!errorEl) return;
    const label = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : "";
    clearTimeout(announceTimer);
    announcer.textContent = "";
    announcedField = el;
    announceTimer = setTimeout(() => {
      announcer.textContent = label + spokenText(errorEl);
    }, 500);
  };

  const syncControl = (el, announce = false) => {
    if (!el.matches?.("input, select, textarea") || el.type === "hidden") return;
    const invalid = supportsUserInvalid
      ? el.matches(":user-invalid")
      : el.classList.contains("user-invalid-fallback");
    if (invalid) {
      if (announce && !announced.has(el)) {
        announceError(el);
        announced.add(el);
      }
      el.setAttribute("aria-invalid", "true");
      linkError(el, true);
      flagged.add(el);
    } else if (flagged.has(el) || el.getAttribute("aria-invalid") !== "true") {
      el.setAttribute("aria-invalid", "false");
      linkError(el, false);
      flagged.delete(el);
      announced.delete(el);
      if (announcedField === el) {
        clearTimeout(announceTimer);
        announcer.textContent = "";
      }
    }
  };

  const markFallback = (el, isValid) => {
    el.classList.toggle("user-invalid-fallback", !isValid);
    el.classList.toggle("user-valid-fallback", isValid);
  };

  const resetFormState = (form) => {
    for (const control of form.elements) {
      dirtyState.delete(control);
      control.classList.remove("user-invalid-fallback", "user-valid-fallback");
      if (typeof control.setCustomValidity === "function") control.setCustomValidity("");
      if (control.matches?.("input, select, textarea") && control.type !== "hidden") {
        control.setAttribute("aria-invalid", "false");
        linkError(control, false);
      }
      flagged.delete(control);
      announced.delete(control);
    }
  };

  const validateAndFocus = (form) => {
    const controls = [...form.elements].filter((el) => el.matches?.("input, select, textarea") && el.type !== "hidden");
    let firstInvalid = null;
    for (const el of controls) {
      const valid = el.checkValidity();
      if (!supportsUserInvalid) {
        dirtyState.set(el, { hasInteracted: true, hasBlurred: true });
        markFallback(el, valid);
      }
      syncControl(el, false);
      if (!valid && !firstInvalid) firstInvalid = el;
    }
    if (firstInvalid) {
      firstInvalid.focus();
      return false;
    }
    return true;
  };

  const init = () => {
    document.querySelectorAll("input, select, textarea").forEach((el) => {
      if (el.type !== "hidden") syncControl(el, false);
    });

    document.addEventListener(
      "blur",
      (e) => {
        const el = e.target;
        if (!el.matches?.("input, select, textarea") || el.type === "hidden") return;
        if (!supportsUserInvalid) {
          const st = dirtyState.get(el) || { hasInteracted: false, hasBlurred: false };
          st.hasBlurred = true;
          dirtyState.set(el, st);
          if (st.hasInteracted) markFallback(el, el.validity.valid);
        }
        syncControl(el, true);
      },
      true
    );

    document.addEventListener("input", (e) => {
      const el = e.target;
      if (!el.matches?.("input, select, textarea")) return;
      if (typeof el.setCustomValidity === "function") el.setCustomValidity("");
      if (!supportsUserInvalid) {
        const st = dirtyState.get(el) || { hasInteracted: false, hasBlurred: false };
        st.hasInteracted = true;
        dirtyState.set(el, st);
        if (st.hasBlurred) markFallback(el, el.validity.valid);
      }
      if (el.hasAttribute("aria-invalid")) syncControl(el, false);
    });

    document.addEventListener(
      "change",
      (e) => {
        const el = e.target;
        if (!el.matches?.("input, select, textarea")) return;
        if (!supportsUserInvalid) {
          dirtyState.set(el, { hasInteracted: true, hasBlurred: true });
          markFallback(el, el.validity.valid);
        }
        syncControl(el, true);
      },
      true
    );

    document.addEventListener(
      "invalid",
      (e) => {
        e.preventDefault();
        const el = e.target;
        announced.add(el);
        if (!supportsUserInvalid) {
          dirtyState.set(el, { hasInteracted: true, hasBlurred: true });
          markFallback(el, false);
        }
        syncControl(el, false);
      },
      true
    );

    document.addEventListener(
      "reset",
      (e) => {
        setTimeout(() => resetFormState(e.target));
      },
      true
    );
  };

  return { init, validateAndFocus, resetFormState, syncControl };
})();

// Helpers
function formatCurrency(amount) {
  const num = Number(amount);
  if (Number.isNaN(num)) return `₹${amount}`;
  return `₹${num.toLocaleString("en-IN")}`;
}

function formatDateTime(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

async function apiFetch(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    payload = { success: false, message: `Server returned status ${res.status}` };
  }
  if (!res.ok || payload?.success === false) {
    throw new Error(payload?.message || `Request failed (${res.status})`);
  }
  return payload;
}

function setBanner(el, message, type = "info") {
  if (!el) return;
  el.textContent = message;
  el.className = `inline-banner is-${type}`;
  el.hidden = false;
}

function clearBanner(el) {
  if (!el) return;
  el.textContent = "";
  el.hidden = true;
}

function showToast(message, type = "info") {
  // Suppress toasts while a modal dialog is open
  if (document.querySelector("dialog[open]")) return;

  const region = document.getElementById("toast-region");
  const toast = document.createElement("div");
  toast.className = `toast-card is-${type}`;
  toast.setAttribute("popover", "manual");

  const text = document.createElement("span");
  text.textContent = message;

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "toast-close";
  closeBtn.setAttribute("aria-label", "Dismiss notification");
  closeBtn.textContent = "×";

  toast.append(text, closeBtn);
  region.append(toast);

  if (typeof toast.showPopover === "function") {
    toast.showPopover();
  } else {
    toast.classList.add(":popover-open");
  }

  if (typeof navigator !== "undefined" && typeof document.ariaNotify === "function") {
    document.ariaNotify(message);
  }

  let timer = setTimeout(dismiss, 4500);

  function dismiss() {
    clearTimeout(timer);
    if (typeof toast.hidePopover === "function" && toast.matches(":popover-open")) {
      toast.hidePopover();
    } else {
      toast.classList.remove(":popover-open");
    }
    setTimeout(() => toast.remove(), 220);
  }

  toast.addEventListener("focusin", () => clearTimeout(timer));
  toast.addEventListener("focusout", () => {
    timer = setTimeout(dismiss, 2500);
  });
  closeBtn.addEventListener("click", () => dismiss());
}

function isPopoverOpen(el) {
  try {
    return el.matches(":popover-open");
  } catch {
    return el.classList.contains(":popover-open");
  }
}

// Responsive Navbar measurement (following navbar guide)
function initResponsiveNav() {
  const header = document.getElementById("site-header");
  const inner = header.querySelector(".header-inner");
  const menu = document.getElementById("site-menu");
  let lastCollapsedWidth = 0;
  let rafId = 0;

  const updateNavLayout = () => {
    const isWide = header.classList.contains("is-wide");
    const currentWidth = header.clientWidth;

    if (!isWide && currentWidth <= lastCollapsedWidth) return;

    const wasOpen = !isWide && isPopoverOpen(menu);

    header.classList.add("is-measuring", "is-wide");
    menu.removeAttribute("popover");

    const fits = inner.scrollWidth <= inner.clientWidth;

    if (fits) {
      lastCollapsedWidth = 0;
    } else {
      header.classList.remove("is-wide");
      menu.setAttribute("popover", "auto");
      lastCollapsedWidth = currentWidth;
      if (wasOpen && typeof menu.showPopover === "function") {
        menu.showPopover();
      }
    }

    requestAnimationFrame(() => {
      header.classList.remove("is-measuring");
    });
  };

  const scheduleUpdate = () => {
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(updateNavLayout);
  };

  const ro = new ResizeObserver(scheduleUpdate);
  ro.observe(header);
  ro.observe(menu);
  updateNavLayout();
}

// Navigation / View Routing
function switchView(viewName, { pushHash = true } = {}) {
  const validViews = ["trains", "pnr", "admin"];
  const next = validViews.includes(viewName) ? viewName : "trains";
  state.view = next;

  for (const section of document.querySelectorAll(".app-view")) {
    section.hidden = section.id !== `view-${next}`;
  }

  for (const btn of document.querySelectorAll(".nav-link[data-view]")) {
    if (btn.dataset.view === next) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  }

  const menu = document.getElementById("site-menu");
  if (menu.hasAttribute("popover") && isPopoverOpen(menu) && typeof menu.hidePopover === "function") {
    menu.hidePopover();
  }

  if (pushHash && window.location.hash !== `#${next}`) {
    history.replaceState(null, "", `#${next}`);
  }

  if (next === "admin") {
    loadAdminBookings();
  }
}

// Health Check
async function checkBackendHealth() {
  const pill = document.getElementById("api-status");
  const label = pill.querySelector(".api-label");
  try {
    await apiFetch("/api/health");
    pill.className = "api-pill is-online";
    label.textContent = "API Online";
  } catch {
    pill.className = "api-pill is-offline";
    label.textContent = "API Offline";
  }
}

// Auth State
function loadStoredSession() {
  try {
    const rawUser = localStorage.getItem(STORAGE_USER_KEY);
    const rawToken = localStorage.getItem(STORAGE_TOKEN_KEY);
    const rawRecent = localStorage.getItem(STORAGE_RECENT_KEY);
    if (rawUser && rawToken) {
      state.user = JSON.parse(rawUser);
      state.token = rawToken;
    }
    if (rawRecent) {
      state.recentBookings = JSON.parse(rawRecent);
    }
  } catch {
    // Ignore storage parse errors
  }
  renderAuthHeader();
  renderRecentPnrs();
}

function saveSession(user, token) {
  state.user = user;
  state.token = token;
  try {
    if (user && token) {
      localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(user));
      localStorage.setItem(STORAGE_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(STORAGE_USER_KEY);
      localStorage.removeItem(STORAGE_TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors
  }
  renderAuthHeader();
}

function recordRecentPnr(booking) {
  const entry = {
    pnr: booking.pnr,
    passenger_name: booking.passenger_name,
    train_number: booking.train_number,
  };
  state.recentBookings = [
    entry,
    ...state.recentBookings.filter((item) => item.pnr !== entry.pnr),
  ].slice(0, 6);
  try {
    localStorage.setItem(STORAGE_RECENT_KEY, JSON.stringify(state.recentBookings));
  } catch {
    // Ignore storage errors
  }
  renderRecentPnrs();
}

function renderAuthHeader() {
  const slot = document.getElementById("auth-header-slot");
  slot.replaceChildren();
  if (state.user) {
    const chip = document.createElement("span");
    chip.className = "user-chip";
    chip.textContent = state.user.name;

    const signOutBtn = document.createElement("button");
    signOutBtn.type = "button";
    signOutBtn.className = "btn btn-ghost btn-sm";
    signOutBtn.textContent = "Sign Out";
    signOutBtn.addEventListener("click", () => {
      saveSession(null, null);
      showToast("Signed out.", "info");
    });

    slot.append(chip, signOutBtn);
  } else {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "open-auth-btn";
    btn.className = "btn btn-secondary btn-sm";
    btn.textContent = "Sign In";
    btn.addEventListener("click", () => openAuthDialog("login"));
    slot.append(btn);
  }
}

// Trains & Search
async function loadAllTrains({ showBanner = false } = {}) {
  const feedback = document.getElementById("search-feedback");
  if (!showBanner) clearBanner(feedback);
  try {
    const data = await apiFetch("/api/trains/all");
    state.allTrains = data.trains || [];
    state.displayedTrains = state.allTrains;
    state.lastSearch = null;
    populateStationHints(state.allTrains);
    renderQuickRoutes(state.allTrains);
    renderTrainsTable(state.displayedTrains);
    if (showBanner) {
      setBanner(feedback, `Showing all ${state.displayedTrains.length} trains in the timetable.`, "info");
    }
  } catch (err) {
    renderTrainsError(err.message);
  }
}

function populateStationHints(trains) {
  const datalist = document.getElementById("station-options");
  const stations = new Set();
  for (const t of trains) {
    stations.add(t.source);
    stations.add(t.destination);
  }
  datalist.replaceChildren(
    ...[...stations].sort().map((st) => {
      const opt = document.createElement("option");
      opt.value = st;
      return opt;
    })
  );
}

function renderQuickRoutes(trains) {
  const container = document.getElementById("quick-route-chips");
  container.replaceChildren();
  const seen = new Set();
  for (const t of trains) {
    const key = `${t.source}|${t.destination}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (seen.size > 4) break;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip-btn";
    btn.textContent = `${t.source} → ${t.destination}`;
    btn.addEventListener("click", () => {
      document.getElementById("search-source").value = t.source;
      document.getElementById("search-dest").value = t.destination;
      ValidationSync.resetFormState(document.getElementById("train-search-form"));
      runTrainSearch();
    });
    container.append(btn);
  }
}

function renderTrainsError(message) {
  const tbody = document.getElementById("trains-tbody");
  const countBadge = document.getElementById("trains-count-badge");
  countBadge.textContent = "Unavailable";
  const tr = document.createElement("tr");
  const td = document.createElement("td");
  td.colSpan = 6;
  td.className = "empty-cell";
  td.textContent = `Could not load trains: ${message}`;
  tr.append(td);
  tbody.replaceChildren(tr);
}

function renderTrainsTable(trains) {
  const tbody = document.getElementById("trains-tbody");
  const countBadge = document.getElementById("trains-count-badge");
  countBadge.textContent = `${trains.length} ${trains.length === 1 ? "train" : "trains"}`;

  if (!trains.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 6;
    td.className = "empty-cell";
    td.textContent = "No trains matched that route. Try partial names like “Mumbai” or click Show All.";
    tr.append(td);
    tbody.replaceChildren(tr);
    return;
  }

  const rows = trains.map((train) => {
    const tr = document.createElement("tr");

    const th = document.createElement("th");
    th.scope = "row";
    const titleWrap = document.createElement("div");
    titleWrap.className = "train-title-cell";
    const numSpan = document.createElement("span");
    numSpan.className = "train-num";
    numSpan.textContent = `#${train.number}`;
    const nameSpan = document.createElement("span");
    nameSpan.className = "train-name";
    nameSpan.textContent = train.name;
    titleWrap.append(numSpan, nameSpan);
    th.append(titleWrap);

    const routeTd = document.createElement("td");
    routeTd.dataset.label = "Route";
    const routeWrap = document.createElement("div");
    routeWrap.className = "route-cell";
    const srcSpan = document.createElement("span");
    srcSpan.textContent = train.source;
    const arrow = document.createElement("span");
    arrow.className = "route-arrow-inline";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "→";
    const dstSpan = document.createElement("span");
    dstSpan.textContent = train.destination;
    routeWrap.append(srcSpan, arrow, dstSpan);
    routeTd.append(routeWrap);

    const timeTd = document.createElement("td");
    timeTd.dataset.label = "Timing";
    timeTd.className = "time-cell";
    timeTd.textContent = `${train.departure} – ${train.arrival}`;

    const fareTd = document.createElement("td");
    fareTd.dataset.label = "Fare";
    fareTd.className = "num";
    fareTd.textContent = formatCurrency(train.fare);

    const seatsTd = document.createElement("td");
    seatsTd.dataset.label = "Availability";
    const seatBadge = document.createElement("span");
    if (train.seats <= 0) {
      seatBadge.className = "seat-badge is-full";
      seatBadge.textContent = "No seats";
    } else if (train.seats <= 10) {
      seatBadge.className = "seat-badge is-low";
      seatBadge.textContent = `${train.seats} left`;
    } else {
      seatBadge.className = "seat-badge is-available";
      seatBadge.textContent = `${train.seats} seats`;
    }
    seatsTd.append(seatBadge);

    const actionTd = document.createElement("td");
    actionTd.className = "action-col";
    const bookBtn = document.createElement("button");
    bookBtn.type = "button";
    if (train.seats > 0) {
      bookBtn.className = "btn btn-primary btn-sm";
      bookBtn.textContent = "Book Ticket";
      bookBtn.addEventListener("click", () => openBookingDialog(train));
    } else {
      bookBtn.className = "btn btn-ghost btn-sm";
      bookBtn.textContent = "Sold Out";
      bookBtn.disabled = true;
    }
    actionTd.append(bookBtn);

    tr.append(th, routeTd, timeTd, fareTd, seatsTd, actionTd);
    return tr;
  });

  tbody.replaceChildren(...rows);
}

async function runTrainSearch() {
  const form = document.getElementById("train-search-form");
  const sourceInput = document.getElementById("search-source");
  const destInput = document.getElementById("search-dest");
  const dateInput = document.getElementById("search-date");
  const feedback = document.getElementById("search-feedback");
  const submitBtn = document.getElementById("search-submit-btn");

  const src = sourceInput.value.trim();
  const dst = destInput.value.trim();
  if (src && dst && src.toLowerCase() === dst.toLowerCase()) {
    destInput.setCustomValidity("Destination must be different from departure.");
  } else {
    destInput.setCustomValidity("");
  }

  if (!ValidationSync.validateAndFocus(form)) return;

  submitBtn.disabled = true;
  clearBanner(feedback);

  try {
    const params = new URLSearchParams({
      source: src,
      destination: dst,
    });
    if (dateInput.value) params.set("date", dateInput.value);

    const data = await apiFetch(`/api/trains?${params.toString()}`);
    state.displayedTrains = data.trains || [];
    state.lastSearch = {
      source: src,
      destination: dst,
      date: dateInput.value || "",
    };
    renderTrainsTable(state.displayedTrains);

    const dateNote = data.journey_date ? ` on ${data.journey_date}` : "";
    setBanner(
      feedback,
      `Found ${data.count} ${data.count === 1 ? "train" : "trains"} for ${src} → ${dst}${dateNote}.`,
      data.count > 0 ? "info" : "error"
    );
  } catch (err) {
    setBanner(feedback, err.message, "error");
  } finally {
    submitBtn.disabled = false;
  }
}

// Booking Modal
function openBookingDialog(train) {
  const dialog = document.getElementById("booking-dialog");
  const form = document.getElementById("booking-form");
  const receipt = document.getElementById("booking-receipt");
  const statusBanner = document.getElementById("booking-modal-status");
  const summary = document.getElementById("booking-train-summary");
  const submitBtn = document.getElementById("book-submit-btn");

  state.selectedTrainForBooking = train;
  state.lastBookedPnr = null;

  form.reset();
  ValidationSync.resetFormState(form);
  clearBanner(statusBanner);

  form.hidden = false;
  receipt.hidden = true;

  document.getElementById("book-train-id").value = String(train.id);
  const searchedDate = document.getElementById("search-date").value;
  if (searchedDate) {
    document.getElementById("book-date").value = searchedDate;
  }
  if (state.user) {
    document.getElementById("book-name").value = state.user.name || "";
    document.getElementById("book-mobile").value = state.user.mobile || "";
  }

  summary.replaceChildren();
  const line1 = document.createElement("div");
  line1.innerHTML = "";
  const strongTrain = document.createElement("strong");
  strongTrain.textContent = `${train.number} · ${train.name}`;
  line1.append(strongTrain);

  const line2 = document.createElement("div");
  line2.style.color = "var(--ink-muted)";
  line2.style.marginTop = "0.2rem";
  line2.textContent = `${train.source} → ${train.destination} · ${train.departure}–${train.arrival} · ${formatCurrency(train.fare)} · ${train.seats} seats available`;
  summary.append(line1, line2);

  submitBtn.textContent = `Confirm Booking · ${formatCurrency(train.fare)}`;
  submitBtn.disabled = false;

  dialog.showModal();
}

async function handleBookingSubmit(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const statusBanner = document.getElementById("booking-modal-status");
  const submitBtn = document.getElementById("book-submit-btn");

  if (!ValidationSync.validateAndFocus(form)) return;

  const formData = new FormData(form);
  const payload = {
    train_id: Number(formData.get("train_id")),
    passenger_name: String(formData.get("passenger_name") || "").trim(),
    age: Number(formData.get("age")),
    gender: String(formData.get("gender") || ""),
    mobile: String(formData.get("mobile") || "").trim(),
    journey_date: String(formData.get("journey_date") || ""),
  };

  submitBtn.disabled = true;
  submitBtn.textContent = "Booking…";
  clearBanner(statusBanner);

  try {
    const res = await apiFetch("/api/bookings", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    const booking = res.booking;
    state.lastBookedPnr = booking.pnr;
    recordRecentPnr(booking);
    showBookingReceipt(booking);

    // Refresh timetable counts in background
    if (state.lastSearch) {
      const params = new URLSearchParams({
        source: state.lastSearch.source,
        destination: state.lastSearch.destination,
      });
      if (state.lastSearch.date) params.set("date", state.lastSearch.date);
      apiFetch(`/api/trains?${params.toString()}`)
        .then((d) => {
          state.displayedTrains = d.trains || [];
          renderTrainsTable(state.displayedTrains);
        })
        .catch(() => { });
    } else {
      loadAllTrains();
    }
  } catch (err) {
    setBanner(statusBanner, err.message, "error");
    submitBtn.disabled = false;
    submitBtn.textContent = `Confirm Booking · ${formatCurrency(state.selectedTrainForBooking?.fare ?? "")}`;
  }
}

function showBookingReceipt(booking) {
  const form = document.getElementById("booking-form");
  const receipt = document.getElementById("booking-receipt");
  const summaryDl = document.getElementById("receipt-summary");
  document.getElementById("receipt-pnr").textContent = booking.pnr;

  const entries = [
    ["Passenger", `${booking.passenger_name} (${booking.age}, ${booking.gender})`],
    ["Mobile", booking.mobile],
    ["Train", `${booking.train_number} · ${booking.train_name}`],
    ["Route", `${booking.source} → ${booking.destination}`],
    ["Journey Date", booking.journey_date || "Flexible / Not set"],
    ["Mock Fare", formatCurrency(booking.fare)],
  ];

  summaryDl.replaceChildren(
    ...entries.flatMap(([label, val]) => {
      const div = document.createElement("div");
      const dt = document.createElement("dt");
      dt.textContent = label;
      const dd = document.createElement("dd");
      dd.textContent = val;
      div.append(dt, dd);
      return div;
    })
  );

  form.hidden = true;
  receipt.hidden = false;
  document.getElementById("receipt-view-pnr-btn").focus();
}

// PNR Lookup & Cancellation
function renderRecentPnrs() {
  const box = document.getElementById("recent-pnrs-box");
  const list = document.getElementById("recent-pnrs-list");
  list.replaceChildren();

  if (!state.recentBookings.length) {
    box.hidden = true;
    return;
  }

  box.hidden = false;
  for (const item of state.recentBookings) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip-btn mono";
    btn.textContent = `${item.pnr} · ${item.passenger_name}`;
    btn.addEventListener("click", () => {
      document.getElementById("pnr-input").value = item.pnr;
      lookupPnr(item.pnr);
    });
    list.append(btn);
  }
}

async function lookupPnr(pnrValue) {
  const feedback = document.getElementById("pnr-feedback");
  const resultCard = document.getElementById("pnr-result");
  const submitBtn = document.getElementById("pnr-submit-btn");

  clearBanner(feedback);
  submitBtn.disabled = true;

  try {
    const data = await apiFetch(`/api/bookings/${encodeURIComponent(pnrValue)}`);
    state.currentPnrBooking = data.booking;
    renderPnrSlip(data.booking);
  } catch (err) {
    state.currentPnrBooking = null;
    resultCard.hidden = true;
    setBanner(feedback, err.message, "error");
  } finally {
    submitBtn.disabled = false;
  }
}

function renderPnrSlip(b) {
  const card = document.getElementById("pnr-result");
  document.getElementById("ticket-pnr").textContent = b.pnr;

  const badge = document.getElementById("ticket-status-badge");
  badge.textContent = b.status;
  badge.className = `status-badge ${b.status === "CONFIRMED" ? "is-confirmed" : "is-cancelled"}`;

  document.getElementById("ticket-source").textContent = b.source;
  document.getElementById("ticket-dest").textContent = b.destination;
  document.getElementById("ticket-train").textContent = `${b.train_number} · ${b.train_name}`;
  document.getElementById("ticket-date").textContent = b.journey_date || "Not specified";
  document.getElementById("ticket-passenger").textContent = `${b.passenger_name} (${b.age} yrs, ${b.gender})`;
  document.getElementById("ticket-mobile").textContent = b.mobile;
  document.getElementById("ticket-fare").textContent = formatCurrency(b.fare);
  document.getElementById("ticket-booked-at").textContent = formatDateTime(b.booking_time);
  document.getElementById("ticket-refund").textContent = b.refund_status.replaceAll("_", " ");

  const cancelWrap = document.getElementById("ticket-cancelled-wrap");
  if (b.cancelled_at) {
    cancelWrap.hidden = false;
    document.getElementById("ticket-cancelled-at").textContent = formatDateTime(b.cancelled_at);
  } else {
    cancelWrap.hidden = true;
  }

  document.getElementById("open-cancel-btn").hidden = b.status !== "CONFIRMED";
  card.hidden = false;
}

function openCancelDialog() {
  const booking = state.currentPnrBooking;
  if (!booking) return;
  const dialog = document.getElementById("cancel-dialog");
  const desc = document.getElementById("cancel-dialog-desc");
  const statusBanner = document.getElementById("cancel-modal-status");
  const confirmBtn = document.getElementById("cancel-confirm-btn");

  clearBanner(statusBanner);
  confirmBtn.disabled = false;
  confirmBtn.textContent = "Confirm Cancellation";
  desc.textContent = `Cancel ticket for PNR ${booking.pnr} (${booking.passenger_name} on ${booking.train_number} ${booking.train_name})?`;
  dialog.showModal();
}

async function confirmTicketCancellation() {
  const booking = state.currentPnrBooking;
  if (!booking) return;
  const dialog = document.getElementById("cancel-dialog");
  const statusBanner = document.getElementById("cancel-modal-status");
  const confirmBtn = document.getElementById("cancel-confirm-btn");

  confirmBtn.disabled = true;
  confirmBtn.textContent = "Cancelling…";
  clearBanner(statusBanner);

  try {
    const res = await apiFetch(`/api/bookings/${encodeURIComponent(booking.pnr)}/cancel`, {
      method: "POST",
    });
    state.currentPnrBooking = res.booking;
    renderPnrSlip(res.booking);
    dialog.close("confirmed");
    showToast(`PNR ${booking.pnr} cancelled. Mock refund initiated.`, "success");
    // Refresh seat availability
    loadAllTrains();
  } catch (err) {
    setBanner(statusBanner, err.message, "error");
    confirmBtn.disabled = false;
    confirmBtn.textContent = "Confirm Cancellation";
  }
}

// Auth Modal
function openAuthDialog(mode = "login") {
  const dialog = document.getElementById("auth-dialog");
  setAuthTab(mode);
  clearBanner(document.getElementById("auth-modal-status"));
  dialog.showModal();
}

function setAuthTab(mode) {
  const loginTab = document.getElementById("tab-login");
  const regTab = document.getElementById("tab-register");
  const loginForm = document.getElementById("login-form");
  const regForm = document.getElementById("register-form");
  const isLogin = mode === "login";

  loginTab.setAttribute("aria-selected", String(isLogin));
  regTab.setAttribute("aria-selected", String(!isLogin));
  loginForm.hidden = !isLogin;
  regForm.hidden = isLogin;
  clearBanner(document.getElementById("auth-modal-status"));
}

async function handleLoginSubmit(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const statusBanner = document.getElementById("auth-modal-status");
  const btn = document.getElementById("login-submit-btn");

  if (!ValidationSync.validateAndFocus(form)) return;

  const formData = new FormData(form);
  btn.disabled = true;
  btn.textContent = "Signing in…";
  clearBanner(statusBanner);

  try {
    const res = await apiFetch("/api/login", {
      method: "POST",
      body: JSON.stringify({
        email: String(formData.get("email") || "").trim(),
        password: String(formData.get("password") || ""),
      }),
    });
    saveSession(res.user, res.token);
    document.getElementById("auth-dialog").close("signed-in");
    form.reset();
    ValidationSync.resetFormState(form);
    showToast(`Signed in as ${res.user.name}.`, "success");
  } catch (err) {
    setBanner(statusBanner, err.message, "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "Sign In";
  }
}

async function handleRegisterSubmit(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const statusBanner = document.getElementById("auth-modal-status");
  const btn = document.getElementById("register-submit-btn");

  if (!ValidationSync.validateAndFocus(form)) return;

  const formData = new FormData(form);
  btn.disabled = true;
  btn.textContent = "Creating account…";
  clearBanner(statusBanner);

  try {
    const res = await apiFetch("/api/register", {
      method: "POST",
      body: JSON.stringify({
        name: String(formData.get("name") || "").trim(),
        email: String(formData.get("email") || "").trim(),
        mobile: String(formData.get("mobile") || "").trim(),
        password: String(formData.get("password") || ""),
      }),
    });
    const loginEmail = document.getElementById("login-email");
    loginEmail.value = res.user.email;
    form.reset();
    ValidationSync.resetFormState(form);
    setAuthTab("login");
    setBanner(statusBanner, "Account created. Sign in with your email and password.", "success");
    document.getElementById("login-password").focus();
  } catch (err) {
    setBanner(statusBanner, err.message, "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "Create Account";
  }
}

// Admin Desk
async function loadAdminBookings() {
  const countEl = document.getElementById("admin-bookings-count");
  try {
    const data = await apiFetch("/api/admin/bookings");
    state.bookings = (data.bookings || []).slice().reverse();
    renderAdminBookings();
  } catch (err) {
    countEl.textContent = "Failed to load";
    const tbody = document.getElementById("admin-bookings-tbody");
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 7;
    td.className = "empty-cell";
    td.textContent = `Could not load bookings: ${err.message}`;
    tr.append(td);
    tbody.replaceChildren(tr);
  }
}

function renderAdminBookings() {
  const tbody = document.getElementById("admin-bookings-tbody");
  const countEl = document.getElementById("admin-bookings-count");

  const filtered = state.bookings.filter((b) =>
    state.adminFilter === "ALL" ? true : b.status === state.adminFilter
  );

  countEl.textContent = `${filtered.length} of ${state.bookings.length} records`;

  if (!filtered.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 7;
    td.className = "empty-cell";
    td.textContent = state.bookings.length
      ? "No bookings match the selected filter."
      : "No bookings recorded yet.";
    tr.append(td);
    tbody.replaceChildren(tr);
    return;
  }

  const rows = filtered.map((b) => {
    const tr = document.createElement("tr");

    const th = document.createElement("th");
    th.scope = "row";
    th.className = "mono";
    th.textContent = b.pnr;

    const passTd = document.createElement("td");
    passTd.dataset.label = "Passenger";
    passTd.textContent = `${b.passenger_name} (${b.age}, ${b.gender})`;

    const trainTd = document.createElement("td");
    trainTd.dataset.label = "Train";
    trainTd.textContent = `${b.train_number} · ${b.source} → ${b.destination}`;

    const dateTd = document.createElement("td");
    dateTd.dataset.label = "Date";
    dateTd.textContent = b.journey_date || "—";

    const fareTd = document.createElement("td");
    fareTd.dataset.label = "Fare";
    fareTd.className = "num";
    fareTd.textContent = formatCurrency(b.fare);

    const statusTd = document.createElement("td");
    statusTd.dataset.label = "Status";
    const badge = document.createElement("span");
    badge.className = `status-badge ${b.status === "CONFIRMED" ? "is-confirmed" : "is-cancelled"}`;
    badge.textContent = b.status;
    statusTd.append(badge);

    const actionTd = document.createElement("td");
    actionTd.className = "action-col";
    const inspectBtn = document.createElement("button");
    inspectBtn.type = "button";
    inspectBtn.className = "btn btn-ghost btn-xs";
    inspectBtn.textContent = "Inspect";
    inspectBtn.addEventListener("click", () => {
      switchView("pnr");
      document.getElementById("pnr-input").value = b.pnr;
      lookupPnr(b.pnr);
    });
    actionTd.append(inspectBtn);

    tr.append(th, passTd, trainTd, dateTd, fareTd, statusTd, actionTd);
    return tr;
  });

  tbody.replaceChildren(...rows);
}

async function handleAddTrainSubmit(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const feedback = document.getElementById("admin-train-feedback");
  const btn = document.getElementById("add-train-submit-btn");

  if (!ValidationSync.validateAndFocus(form)) return;

  const formData = new FormData(form);
  const payload = {
    number: String(formData.get("number") || "").trim(),
    name: String(formData.get("name") || "").trim(),
    source: String(formData.get("source") || "").trim(),
    destination: String(formData.get("destination") || "").trim(),
    departure: String(formData.get("departure") || "").trim(),
    arrival: String(formData.get("arrival") || "").trim(),
    fare: Number(formData.get("fare")),
    seats: Number(formData.get("seats")),
  };

  btn.disabled = true;
  btn.textContent = "Adding train…";
  clearBanner(feedback);

  try {
    const res = await apiFetch("/api/admin/trains", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    setBanner(feedback, `Added train #${res.train.number} (${res.train.name}) to timetable.`, "success");
    form.reset();
    ValidationSync.resetFormState(form);
    loadAllTrains();
  } catch (err) {
    setBanner(feedback, err.message, "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "Add Train to Timetable";
  }
}

async function copyText(text, successMsg) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMsg, "success");
  } catch {
    showToast(`PNR: ${text}`, "info");
  }
}

// Event Wiring
function bindEvents() {
  // Navigation
  for (const el of document.querySelectorAll("[data-view]")) {
    el.addEventListener("click", () => switchView(el.dataset.view));
  }
  document.querySelector(".site-logo").addEventListener("click", (e) => {
    e.preventDefault();
    switchView("trains");
  });

  // Dialog close buttons & returnValue reset
  for (const btn of document.querySelectorAll("[data-close-dialog]")) {
    btn.addEventListener("click", () => {
      const dialog = document.getElementById(btn.dataset.closeDialog);
      dialog?.close("dismissed");
    });
  }
  for (const dialog of document.querySelectorAll("dialog")) {
    dialog.addEventListener("close", () => {
      dialog.returnValue = "";
    });
  }

  // Search
  document.getElementById("train-search-form").addEventListener("submit", (e) => {
    e.preventDefault();
    runTrainSearch();
  });
  document.getElementById("swap-stations-btn").addEventListener("click", () => {
    const src = document.getElementById("search-source");
    const dst = document.getElementById("search-dest");
    [src.value, dst.value] = [dst.value, src.value];
  });
  document.getElementById("show-all-trains-btn").addEventListener("click", () => {
    const form = document.getElementById("train-search-form");
    form.reset();
    ValidationSync.resetFormState(form);
    loadAllTrains({ showBanner: true });
  });

  // Booking
  document.getElementById("booking-form").addEventListener("submit", handleBookingSubmit);
  document.getElementById("receipt-copy-btn").addEventListener("click", () => {
    if (state.lastBookedPnr) copyText(state.lastBookedPnr, `Copied PNR ${state.lastBookedPnr}`);
  });
  document.getElementById("receipt-view-pnr-btn").addEventListener("click", () => {
    const pnr = state.lastBookedPnr;
    document.getElementById("booking-dialog").close("view-pnr");
    if (pnr) {
      switchView("pnr");
      document.getElementById("pnr-input").value = pnr;
      lookupPnr(pnr);
    }
  });

  // PNR
  document.getElementById("pnr-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!ValidationSync.validateAndFocus(form)) return;
    lookupPnr(document.getElementById("pnr-input").value.trim());
  });
  document.getElementById("copy-pnr-btn").addEventListener("click", () => {
    if (state.currentPnrBooking) {
      copyText(state.currentPnrBooking.pnr, `Copied PNR ${state.currentPnrBooking.pnr}`);
    }
  });
  document.getElementById("open-cancel-btn").addEventListener("click", openCancelDialog);
  document.getElementById("cancel-confirm-btn").addEventListener("click", confirmTicketCancellation);

  // Auth
  document.getElementById("tab-login").addEventListener("click", () => setAuthTab("login"));
  document.getElementById("tab-register").addEventListener("click", () => setAuthTab("register"));
  document.querySelector(".auth-tabs").addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      const nextMode = e.target.id === "tab-login" ? "register" : "login";
      setAuthTab(nextMode);
      document.getElementById(nextMode === "login" ? "tab-login" : "tab-register").focus();
    }
  });
  document.getElementById("login-form").addEventListener("submit", handleLoginSubmit);
  document.getElementById("register-form").addEventListener("submit", handleRegisterSubmit);
  document.getElementById("fill-demo-btn").addEventListener("click", () => {
    document.getElementById("login-email").value = "demo@example.com";
    document.getElementById("login-password").value = "demo123";
    ValidationSync.syncControl(document.getElementById("login-email"), false);
    ValidationSync.syncControl(document.getElementById("login-password"), false);
  });

  // Password visibility toggles
  for (const btn of document.querySelectorAll("[data-toggle-password]")) {
    btn.addEventListener("click", () => {
      const input = document.getElementById(btn.dataset.togglePassword);
      const isHidden = input.type === "password";
      input.type = isHidden ? "text" : "password";
      btn.setAttribute("aria-pressed", String(isHidden));
      btn.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
      btn.textContent = isHidden ? "Hide" : "Show";
    });
  }

  // Admin
  for (const seg of document.querySelectorAll(".seg-btn[data-filter]")) {
    seg.addEventListener("click", () => {
      state.adminFilter = seg.dataset.filter;
      for (const b of document.querySelectorAll(".seg-btn[data-filter]")) {
        const active = b === seg;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      }
      renderAdminBookings();
    });
  }
  document.getElementById("admin-refresh-btn").addEventListener("click", loadAdminBookings);
  document.getElementById("add-train-form").addEventListener("submit", handleAddTrainSubmit);
}

// Init
document.addEventListener("DOMContentLoaded", () => {
  setupDialogLightDismissFallback();
  ValidationSync.init();
  initResponsiveNav();
  loadStoredSession();
  bindEvents();

  const initialHash = window.location.hash.replace(/^#/, "");
  if (["trains", "pnr", "admin"].includes(initialHash)) {
    switchView(initialHash, { pushHash: false });
  }

  checkBackendHealth();
  loadAllTrains();
});
