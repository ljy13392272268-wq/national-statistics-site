// America in Numbers — the states tile-grid map (states page only).
//
// Fifty tiles in a roughly geographic 11 x 8 layout, one per state, shaded
// in five teal steps by the ranking metric the page's buttons choose
// (GDP, population or GDP per person). Hover or tap a tile to read its
// value; click it to jump to that state in the table below. The map uses
// only the site's own state data — no new numbers, no external images.
//
// The grid follows the usual tile-grid arrangement: Alaska top left,
// Maine top right, Hawaii bottom left, Florida bottom right. The District
// of Columbia is left out because it is not in the table.
(function () {
  var D = window.USA, S = window.SITE;
  if (!D || !S) return;

  // [column, row] for each state abbreviation, 0-based, 11 columns x 8 rows.
  var POS = {
    AK: [0, 0], ME: [10, 0],
    WI: [5, 1], VT: [9, 1], NH: [10, 1],
    WA: [0, 2], ID: [1, 2], MT: [2, 2], ND: [3, 2], MN: [4, 2], IL: [5, 2], MI: [6, 2], NY: [8, 2], MA: [9, 2],
    OR: [0, 3], NV: [1, 3], WY: [2, 3], SD: [3, 3], IA: [4, 3], IN: [5, 3], OH: [6, 3], PA: [7, 3], NJ: [8, 3], CT: [9, 3], RI: [10, 3],
    CA: [0, 4], UT: [1, 4], CO: [2, 4], NE: [3, 4], MO: [4, 4], KY: [5, 4], WV: [6, 4], VA: [7, 4], MD: [8, 4], DE: [9, 4],
    AZ: [1, 5], NM: [2, 5], KS: [3, 5], AR: [4, 5], TN: [5, 5], NC: [6, 5], SC: [7, 5],
    OK: [3, 6], LA: [4, 6], MS: [5, 6], AL: [6, 6], GA: [7, 6],
    HI: [0, 7], TX: [3, 7], FL: [7, 7]
  };
  var ABBR = {
    Alabama: "AL", Alaska: "AK", Arizona: "AZ", Arkansas: "AR", California: "CA",
    Colorado: "CO", Connecticut: "CT", Delaware: "DE", Florida: "FL", Georgia: "GA",
    Hawaii: "HI", Idaho: "ID", Illinois: "IL", Indiana: "IN", Iowa: "IA",
    Kansas: "KS", Kentucky: "KY", Louisiana: "LA", Maine: "ME", Maryland: "MD",
    Massachusetts: "MA", Michigan: "MI", Minnesota: "MN", Mississippi: "MS", Missouri: "MO",
    Montana: "MT", Nebraska: "NE", Nevada: "NV", "New Hampshire": "NH", "New Jersey": "NJ",
    "New Mexico": "NM", "New York": "NY", "North Carolina": "NC", "North Dakota": "ND",
    Ohio: "OH", Oklahoma: "OK", Oregon: "OR", Pennsylvania: "PA", "Rhode Island": "RI",
    "South Carolina": "SC", "South Dakota": "SD", Tennessee: "TN", Texas: "TX",
    Utah: "UT", Vermont: "VT", Virginia: "VA", Washington: "WA",
    "West Virginia": "WV", Wisconsin: "WI", Wyoming: "WY"
  };
  // Five teal steps, lightest (lowest fifth) to the site teal (highest).
  var SHADES = ["#dcebe8", "#b2d4cf", "#7db8b1", "#3f938a", "#1f6f6b"];
  var INK_ON = ["#1c2b33", "#1c2b33", "#1c2b33", "#ffffff", "#ffffff"];

  var METRICS = {
    gdp: {
      label: "GDP 2024",
      fmt: function (v) { return S.fmtUsdBillion(v); },
      short: function (v) { return S.fmtUsdBillion(v); }
    },
    pop: {
      label: "Population 2020",
      fmt: function (v) { return S.fmtInt(v); },
      short: function (v) { return (v / 1000000).toFixed(1) + "M"; }
    },
    gdppc: {
      label: "GDP per person",
      fmt: function (v) { return "$" + S.fmtInt(v); },
      short: function (v) { return "$" + S.fmtInt(v); }
    }
  };

  // Same values the table uses: GDP in million USD, 2020 census
  // population, GDP per person from the two.
  var rows = D.STATES.map(function (s) {
    return {
      name: s.name, abbr: ABBR[s.name],
      gdp: s.gdp2024, pop: s.pop2020,
      gdppc: Math.round((s.gdp2024 * 1000000) / s.pop2020)
    };
  });
  var byAbbr = {};
  rows.forEach(function (r) { byAbbr[r.abbr] = r; });

  var grid = document.getElementById("tile-grid");
  var readout = document.getElementById("tile-readout");
  var legend = document.getElementById("tile-legend");
  var sub = document.getElementById("map-sub");
  if (!grid || !readout || !legend) return;

  // Build the grid once; only the colours change with the metric.
  var cells = {};
  Object.keys(POS).forEach(function (abbr) {
    var r = byAbbr[abbr];
    if (!r) return;
    var tile = document.createElement("button");
    tile.type = "button";
    tile.className = "tile";
    tile.textContent = abbr;
    tile.style.gridColumn = String(POS[abbr][0] + 1);
    tile.style.gridRow = String(POS[abbr][1] + 1);
    tile.setAttribute("aria-label", r.name);
    tile.addEventListener("mouseenter", function () { showValue(r); });
    tile.addEventListener("mouseleave", function () { if (selected) showValue(selected); });
    tile.addEventListener("focus", function () { showValue(r); });
    tile.addEventListener("click", function () { select(r, true); });
    grid.appendChild(tile);
    cells[abbr] = tile;
  });
  // Fill the gaps so the grid keeps its 11 x 8 shape.
  for (var row = 0; row < 8; row++) {
    for (var col = 0; col < 11; col++) {
      var taken = false;
      Object.keys(POS).forEach(function (abbr) {
        if (POS[abbr][0] === col && POS[abbr][1] === row) taken = true;
      });
      if (!taken) {
        var gap = document.createElement("span");
        gap.className = "tile-empty";
        gap.style.gridColumn = String(col + 1);
        gap.style.gridRow = String(row + 1);
        gap.setAttribute("aria-hidden", "true");
        grid.appendChild(gap);
      }
    }
  }

  var metric = "gdp";
  function quintileOf(value, sorted) {
    // Which fifth the value falls in: five groups of ten states each.
    var rank = 0;
    sorted.forEach(function (v) { if (v < value) rank++; });
    var q = Math.floor(rank / 10);
    return q > 4 ? 4 : q;
  }
  function paint() {
    var m = METRICS[metric];
    var sorted = rows.map(function (r) { return r[metric]; }).sort(function (a, b) { return a - b; });
    rows.forEach(function (r) {
      var q = quintileOf(r[metric], sorted);
      var tile = cells[r.abbr];
      if (!tile) return;
      tile.style.backgroundColor = SHADES[q];
      tile.style.color = INK_ON[q];
      tile.title = r.name + " — " + m.label + ": " + m.fmt(r[metric]);
    });
    // Legend: the value range of each fifth, lowest to highest.
    var html = "";
    for (var q = 0; q < 5; q++) {
      var lo = sorted[q * 10], hi = sorted[Math.min(q * 10 + 9, 49)];
      html += "<span><i style=\"background:" + SHADES[q] + "\"></i>" +
        m.short(lo) + " – " + m.short(hi) + "</span>";
    }
    legend.innerHTML = html;
    if (sub) sub.textContent = "Shaded by " + m.label +
      " — use the ranking buttons above to switch to GDP, population or GDP per person.";
  }
  function showValue(r) {
    var m = METRICS[metric];
    readout.innerHTML = "<strong>" + r.name + "</strong> — " + m.label + ": " + m.fmt(r[metric]);
  }
  function jumpTo(r) {
    var tr = document.querySelector('#state-table tbody tr[data-name="' + r.name.toLowerCase() + '"]');
    if (!tr) return;
    document.querySelectorAll("#state-table tbody tr.row-flash").forEach(function (el) {
      el.classList.remove("row-flash");
    });
    tr.classList.add("row-flash");
    tr.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  // The selected state keeps a crimson outline and its value in the
  // readout; hovering previews another state without moving the
  // selection, and switching metric re-reads the selected state.
  var selected = null;
  function select(r, scroll) {
    if (selected) {
      var old = cells[selected.abbr];
      if (old) old.classList.remove("selected");
    }
    selected = r;
    var tile = cells[r.abbr];
    if (tile) tile.classList.add("selected");
    showValue(r);
    if (scroll) jumpTo(r);
  }
  document.querySelectorAll("[data-metric]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      metric = btn.getAttribute("data-metric");
      paint();
      if (selected) showValue(selected);
    });
  });
  paint();
  select(byAbbr.CA, false);
})();
