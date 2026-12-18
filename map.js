/* =====================================================================
   map.js : Leaflet map for contact.html (12 marked locations)
   ---------------------------------------------------------------------
   How it works:
     1. LOCATIONS is a plain array of objects (name, category, coordinates).
     2. We create the map with L.map() and add OpenStreetMap tiles.
     3. For each location we create a marker (L.marker) with a popup.
     4. We build the clickable list next to the map. Clicking a name calls
        map.flyTo(...) and marker.openPopup().
     5. Category buttons show/hide both the markers and the list items.

   COORDINATES
   Markers 1, 2 and 5 (Home, NBSC, Police Station) use real coordinates,
   converted from Google Maps Plus Codes:
     Home            8RM8+84W, Laturan   ->  8.333363, 124.815328
     NBSC            9V59+X6X, Kihare    ->  8.359988, 124.868109
     Police Station  9V99+Q6W            ->  8.369487, 124.868078
   The other markers are still APPROXIMATE placeholders. To fix one, open
   Google Maps, right-click the real place and click the numbers shown
   (lat, lng) to copy them. Format: [latitude, longitude]
   ===================================================================== */

const LOCATIONS = [
  { id: 1,  name: "Home",                      category: "Home",     coords: [8.333363, 124.815328], desc: "My home in Laturan, Manolo Fortich, Bukidnon." },
  { id: 2,  name: "NBSC – Northern Bukidnon State College", category: "School", coords: [8.359988, 124.868109], desc: "Where I study BSIT (Kihare, Manolo Fortich)." },
  { id: 3,  name: "Jollibee",                  category: "Food",     coords: [8.3705, 124.8650], desc: "Favorite fast-food stop with friends." },
  { id: 4,  name: "Church",                    category: "Community",coords: [8.3698, 124.8642], desc: "Parish church in the town center." },
  { id: 5,  name: "Police Station",            category: "Safety",   coords: [8.369487, 124.868078], desc: "Local police station in Manolo Fortich." },
  { id: 6,  name: "Fire Station",              category: "Safety",   coords: [8.3680, 124.8660], desc: "Bureau of Fire Protection station." },
  { id: 7,  name: "Public Market / Town Plaza",category: "Community",coords: [8.3700, 124.8648], desc: "Where people shop and gather." },
  { id: 8,  name: "Hospital / Clinic",         category: "Health",   coords: [8.3725, 124.8610], desc: "Nearest hospital or clinic." },
  { id: 9,  name: "School / Terminal",         category: "School",   coords: [8.3668, 124.8625], desc: "School or van/bus terminal I pass through." },
  { id: 10, name: "Café / Convenience Store",  category: "Food",     coords: [8.3715, 124.8665], desc: "Café or convenience store for study breaks." },
  { id: 11, name: "Municipal Hall",            category: "Community",coords: [8.3702, 124.8638], desc: "Extra marker: local government office." },
  { id: 12, name: "Basketball Court",          category: "Hobby",    coords: [8.3688, 124.8652], desc: "Extra marker: where I play basketball." },
];

/* ---------- 1. Create the map ---------- */
const map = L.map("map", { scrollWheelZoom: false }) // false = page scroll isn't hijacked
  .setView(LOCATIONS[0].coords, 15);

L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
}).addTo(map);

// Allow zooming with the wheel only after the visitor clicks the map
map.on("click", () => map.scrollWheelZoom.enable());
map.on("mouseout", () => map.scrollWheelZoom.disable());

/* ---------- 2. Create markers + list items ---------- */
const markers = {};                      // id -> Leaflet marker
const listEl = document.getElementById("locationList");

LOCATIONS.forEach((loc) => {
  // A custom numbered pin (styled in map.css) instead of the default image icon
  const icon = L.divIcon({
    className: "",
    html: `<div class="pin ${loc.id === 1 ? "is-home" : ""}"><span>${loc.id}</span></div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -30],
  });

  const marker = L.marker(loc.coords, { icon, title: loc.name }).addTo(map);
  marker.bindPopup(
    `<span class="tag">${loc.category}</span>
     <h4>${loc.id}. ${loc.name}</h4>
     <p>${loc.desc}</p>`
  );
  markers[loc.id] = marker;

  // Clicking a marker also highlights it in the list
  marker.on("click", () => setActive(loc.id));

  // List item
  const li = document.createElement("li");
  li.className = "location-item";
  li.dataset.category = loc.category;
  li.innerHTML = `
    <button type="button" class="location-btn" data-id="${loc.id}">
      <span class="num">${loc.id}</span>
      <span>${loc.name}<small>${loc.category}</small></span>
    </button>`;
  listEl.appendChild(li);
});

/* ---------- 3. Click a list item => fly to marker + open popup ---------- */
listEl.addEventListener("click", (e) => {
  const btn = e.target.closest(".location-btn");
  if (!btn) return;
  focusLocation(Number(btn.dataset.id));
});

function focusLocation(id) {
  const loc = LOCATIONS.find((l) => l.id === id);
  map.flyTo(loc.coords, 17, { duration: 1 });          // smooth pan + zoom
  map.once("moveend", () => markers[id].openPopup());   // open popup when the move finishes
  setActive(id);
  // On phones the map is above the list, so scroll up to see it
  if (window.innerWidth <= 900) document.getElementById("map").scrollIntoView({ behavior: "smooth", block: "center" });
}

function setActive(id) {
  document.querySelectorAll(".location-btn").forEach((b) =>
    b.classList.toggle("is-active", Number(b.dataset.id) === id)
  );
}

/* ---------- 4. Category filter buttons ---------- */
const filterBar = document.getElementById("mapFilters");
const categories = ["All", ...new Set(LOCATIONS.map((l) => l.category))];

categories.forEach((cat, i) => {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "filter-btn" + (i === 0 ? " is-active" : "");
  b.textContent = cat;
  b.addEventListener("click", () => applyFilter(cat, b));
  filterBar.appendChild(b);
});

function applyFilter(cat, activeBtn) {
  filterBar.querySelectorAll(".filter-btn").forEach((b) => b.classList.toggle("is-active", b === activeBtn));
  const visible = [];

  LOCATIONS.forEach((loc) => {
    const show = cat === "All" || loc.category === cat;
    if (show) { markers[loc.id].addTo(map); visible.push(loc.coords); }
    else { map.removeLayer(markers[loc.id]); }
  });
  document.querySelectorAll(".location-item").forEach((li) =>
    li.classList.toggle("is-hidden", !(cat === "All" || li.dataset.category === cat))
  );

  // Zoom the map so every visible marker fits on screen
  if (visible.length) map.fitBounds(L.latLngBounds(visible), { padding: [40, 40], maxZoom: 17 });
}

// Start by showing all 12 markers
map.fitBounds(L.latLngBounds(LOCATIONS.map((l) => l.coords)), { padding: [40, 40] });
