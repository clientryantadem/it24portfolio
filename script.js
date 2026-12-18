/* =====================================================================
   script.js : shared JavaScript for ALL pages
   ---------------------------------------------------------------------
   Sections:
     1. Dark / Light theme toggle  (saved in localStorage)
     2. Mobile sidebar menu
     3. Mouse-tracking portrait    (3D tilt + optional gaze sprites)
     4. Portfolio filter buttons
     5. Skill bars + scroll "reveal" animation
     6. Contact form helper
   Everything runs after the page finishes loading (DOMContentLoaded).
   ===================================================================== */

document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  initMenu();
  initPortrait();
  initFilters();
  initReveal();
  initContactForm();

  // Put the current year in any <span id="year"></span>
  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
});

/* ---------------------------------------------------------------------
   1. THEME TOGGLE
   - The tiny inline script in each page's <head> already applied the saved
     theme BEFORE the page painted (so there is no white flash).
   - Here we wire up the buttons. Clicking flips dark <-> light, updates
     <html data-theme="...">, and saves the choice with localStorage.
   - localStorage is shared by every page on the same site, which is why
     the choice persists across index / home / portfolio / contact.
   --------------------------------------------------------------------- */
function initTheme() {
  const root = document.documentElement;
  const buttons = document.querySelectorAll("[data-theme-toggle]");

  // Update the text/icon on every toggle button to match the current theme
  function paint() {
    const isLight = root.getAttribute("data-theme") === "light";
    buttons.forEach((btn) => {
      btn.querySelector(".theme-icon").textContent = isLight ? "☀️" : "🌙";
      btn.querySelector(".theme-label").textContent = isLight ? "Light mode" : "Dark mode";
      btn.setAttribute("aria-pressed", String(isLight));
    });
  }

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("theme", next); } catch (e) { /* storage blocked: ignore */ }
      paint();
    });
  });

  paint();
}

/* ---------------------------------------------------------------------
   2. MOBILE MENU
   On small screens the sidebar is hidden; the ☰ button adds/removes the
   class "is-open" which slides it in (see .sidebar.is-open in styles.css).
   --------------------------------------------------------------------- */
function initMenu() {
  const sidebar = document.getElementById("sidebar");
  const menuBtn = document.getElementById("menuBtn");
  if (!sidebar || !menuBtn) return;

  menuBtn.addEventListener("click", () => {
    const open = sidebar.classList.toggle("is-open");
    menuBtn.setAttribute("aria-expanded", String(open));
  });

  // Close the menu after picking a link, or when pressing Escape
  sidebar.querySelectorAll("a").forEach((a) =>
    a.addEventListener("click", () => sidebar.classList.remove("is-open"))
  );
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") sidebar.classList.remove("is-open");
  });
}

/* ---------------------------------------------------------------------
   3. MOUSE-TRACKING PORTRAIT
   How it works (step by step):
     a) "mousemove" fires many times per second. We ONLY store the cursor
        position (targetX / targetY, each from -1 to +1 relative to the
        center of the portrait). That is cheap.
     b) requestAnimationFrame runs once per screen refresh. Each frame we
        move currentX / currentY a small step toward the target ("easing").
        This is what makes the motion smooth instead of jumpy.
     c) We apply CSS transforms: rotateX/rotateY (3D tilt) on the card and a
        small translate on the image (the "gaze" feel).
     d) Disabled on touch-only devices and for users who prefer reduced motion.
   --------------------------------------------------------------------- */

/* ===== OPTIONAL: DIRECTIONAL GAZE FRAMES (sprite mode) =====================
   If you take extra photos where you look in different directions, put them
   in  and set USE_GAZE_FRAMES = true. The portrait will then
   swap to the frame that matches where the cursor is, so you literally
   look at it.

   Suggested file names (same crop & size for every photo):
     profile-center.jpg   profile-left.jpg    profile-right.jpg
     profile-up.jpg       profile-down.jpg
     profile-up-left.jpg  profile-up-right.jpg
     profile-down-left.jpg profile-down-right.jpg
   Tip: "left" means YOU look toward the left side of the SCREEN.
   =========================================================================== */
const USE_GAZE_FRAMES = true;

// Where your photos are, and what kind of files they are
const FRAME_DIR = "image/";   // use "" if the photos are next to index.html
const FRAME_EXT = ".png";     // .png, .jpg, .jpeg or .webp, whichever you use

// List ONLY the photos you actually have
const GAZE_NAMES = ["center", "left", "right", "up", "down",
                    "up-left", "up-right", "down-left", "down-right"];

const GAZE_FRAMES = {};
GAZE_NAMES.forEach((name) => {
  GAZE_FRAMES[name] = `${FRAME_DIR}profile-${name}${FRAME_EXT}`;
});

// Preload every photo so there is no flicker when the picture swaps
Object.values(GAZE_FRAMES).forEach((src) => { new Image().src = src; });

function initPortrait() {
  const stage = document.querySelector("[data-portrait]");
  if (!stage) return; // this page has no portrait

  const card = stage.querySelector(".portrait-card");
  const img = card.querySelector("img");

  // Skip on touch-only devices (no hover/mouse) and for reduced-motion users
  const hasMouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!hasMouse || reduceMotion) return;

  const MAX_TILT = 9;   // degrees of 3D tilt
  const MAX_SHIFT = 10; // pixels the photo slides inside the frame
  const EASE = 0.12;    // 0 - 1: higher = snappier, lower = smoother

  let targetX = 0, targetY = 0;   // where the cursor is (-1 .. 1)
  let currentX = 0, currentY = 0; // where the portrait currently is
  let running = false;

  // (a) Remember the cursor position relative to the portrait's center
  window.addEventListener("mousemove", (e) => {
    const r = card.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    // Divide by half the screen size so far-away cursors still give -1..1
    targetX = clamp((e.clientX - cx) / (window.innerWidth / 2), -1, 1);
    targetY = clamp((e.clientY - cy) / (window.innerHeight / 2), -1, 1);
    if (!running) { running = true; requestAnimationFrame(tick); }
  });

  // When the cursor leaves the window, glide back to the center
  document.addEventListener("mouseleave", () => {
    targetX = 0; targetY = 0;
    if (!running) { running = true; requestAnimationFrame(tick); }
  });

  // (b) + (c) Animation loop
  function tick() {
    currentX += (targetX - currentX) * EASE;
    currentY += (targetY - currentY) * EASE;

    // Cursor on the right => rotateY positive; cursor lower => rotateX negative
    card.style.transform =
      `rotateX(${(-currentY * MAX_TILT).toFixed(2)}deg) rotateY(${(currentX * MAX_TILT).toFixed(2)}deg)`;
    img.style.transform =
      `scale(1.06) translate(${(currentX * MAX_SHIFT).toFixed(2)}px, ${(currentY * MAX_SHIFT).toFixed(2)}px)`;

    if (USE_GAZE_FRAMES) setGazeFrame(currentX, currentY);

    // Stop looping once we've basically arrived (saves battery/CPU)
    const settled = Math.abs(targetX - currentX) < 0.001 && Math.abs(targetY - currentY) < 0.001;
    if (settled) { running = false; return; }
    requestAnimationFrame(tick);
  }

  // Pick one of the 9 frames based on cursor direction
  let lastFrame = "";
  function setGazeFrame(x, y) {
    const T = 0.25; // dead zone: smaller than this counts as "center"
    const horiz = x < -T ? "left" : x > T ? "right" : "";
    const vert = y < -T ? "up" : y > T ? "down" : "";
    const key = [vert, horiz].filter(Boolean).join("-") || "center";

    // Use the exact photo if it exists, otherwise the closest one you have
    const frame = GAZE_FRAMES[key] || GAZE_FRAMES[horiz] || GAZE_FRAMES[vert] || GAZE_FRAMES.center;
    if (frame && frame !== lastFrame) {
      img.src = frame;
      lastFrame = frame;
    }
  }
}

function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }

/* ---------------------------------------------------------------------
   4. PORTFOLIO FILTER BUTTONS (portfolio.html)
   Each card has data-category="class" or "personal". Clicking a button
   hides the cards that do not match.
   --------------------------------------------------------------------- */
function initFilters() {
  const buttons = document.querySelectorAll(".filter-btn[data-filter]");
  const cards = document.querySelectorAll(".project-card[data-category]");
  if (!buttons.length) return;

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const filter = btn.dataset.filter;
      buttons.forEach((b) => b.classList.toggle("is-active", b === btn));
      cards.forEach((card) => {
        const show = filter === "all" || card.dataset.category === filter;
        card.classList.toggle("is-hidden", !show);
      });
    });
  });
}

/* ---------------------------------------------------------------------
   5. SCROLL REVEAL + SKILL BARS
   IntersectionObserver tells us when an element enters the screen.
   Then we add the class "is-visible" (fade-in) and fill skill bars.
   --------------------------------------------------------------------- */
function initReveal() {
  const items = document.querySelectorAll(".reveal");
  const bars = document.querySelectorAll(".skill-bar span[data-level]");

  if (!("IntersectionObserver" in window)) { // very old browsers: just show everything
    items.forEach((el) => el.classList.add("is-visible"));
    bars.forEach((b) => (b.style.width = b.dataset.level + "%"));
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      entry.target.querySelectorAll(".skill-bar span[data-level]").forEach((b) => {
        b.style.width = b.dataset.level + "%";
      });
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.15 });

  items.forEach((el) => observer.observe(el));
}

/* ---------------------------------------------------------------------
   6. CONTACT FORM (contact.html)
   There is no backend on a static Vercel site, so on "submit" we:
     - stop the normal page reload (preventDefault)
     - check the fields
     - open the visitor's email app with the message filled in (mailto:)
   >>> Change CONTACT_EMAIL to your real email address. <<<
   --------------------------------------------------------------------- */
const CONTACT_EMAIL = "clientryantadem194@gmail.com";

function initContactForm() {
  const form = document.getElementById("contactForm");
  if (!form) return;
  const status = document.getElementById("formStatus");

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = form.name.value.trim();
    const email = form.email.value.trim();
    const message = form.message.value.trim();

    if (!name || !email || !message) {
      status.textContent = "Please fill in all fields.";
      status.classList.add("error");
      return;
    }
    status.classList.remove("error");
    status.textContent = "Opening your email app…";

    const subject = encodeURIComponent("Portfolio message from " + name);
    const body = encodeURIComponent(message + "\n\n— " + name + " (" + email + ")");
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
    form.reset();
  });
}