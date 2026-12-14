// County rural health clinics in Nebraska: a single-page app with no build step.
// Reads data/latest.csv and data/previous.csv, the two newest monthly
// snapshots from dhhs-rural-health-clinics, and summarizes them by county.
// CONFIG says how to read this roster; the engine below is shared.

const CONFIG = {
  slug: "rural-health-clinics",
  noun: ["rural health clinic", "rural health clinics"],
  kindsHeading: "Kinds of clinics",
  operatorHeading: "Who runs the most clinics",
  measure: null,
  groups: [],
  clean: (r) => ({
    key: r.provider_id.trim() || `${r.facility_name}|${r.town}`,
    name: titleCase(r.facility_name) || "Name not listed",
    county: countyName(r.county),
    city: titleCase(r.town),
    type: "Rural health clinic",
    licensee: titleCase(r.licensee),
    id: r.provider_id.trim(),
    address: titleCase(r.address),
    date: r.date_gathered,
  }),
  downloadRow: (r) => ({ clinic: r.name, city: r.city, county: r.county, address: r.address, licensee: r.licensee, provider_id: r.id }),
};

// ---- Shared engine (same in every county app; edit CONFIG above) ----

// All 93 Nebraska counties, so counties with none show as zero.
const NE_COUNTIES = ["Adams", "Antelope", "Arthur", "Banner", "Blaine", "Boone", "Box Butte", "Boyd", "Brown", "Buffalo", "Burt", "Butler", "Cass", "Cedar", "Chase", "Cherry", "Cheyenne", "Clay", "Colfax", "Cuming", "Custer", "Dakota", "Dawes", "Dawson", "Deuel", "Dixon", "Dodge", "Douglas", "Dundy", "Fillmore", "Franklin", "Frontier", "Furnas", "Gage", "Garden", "Garfield", "Gosper", "Grant", "Greeley", "Hall", "Hamilton", "Harlan", "Hayes", "Hitchcock", "Holt", "Hooker", "Howard", "Jefferson", "Johnson", "Kearney", "Keith", "Keya Paha", "Kimball", "Knox", "Lancaster", "Lincoln", "Logan", "Loup", "Madison", "McPherson", "Merrick", "Morrill", "Nance", "Nemaha", "Nuckolls", "Otoe", "Pawnee", "Perkins", "Phelps", "Pierce", "Platte", "Polk", "Red Willow", "Richardson", "Rock", "Saline", "Sarpy", "Saunders", "Scotts Bluff", "Seward", "Sheridan", "Sherman", "Sioux", "Stanton", "Thayer", "Thomas", "Thurston", "Valley", "Washington", "Wayne", "Webster", "Wheeler", "York"];

const M = CONFIG.measure;
const state = { latest: [], previous: [], county: "", search: "", sort: { key: M ? "measure" : "count", dir: -1 }, current: null };
const $ = (id) => document.getElementById(id);
const fmt = (n) => n.toLocaleString("en-US");
const plural = (n, [one, many]) => `${fmt(n)} ${n === 1 ? one : many}`;

function parseCSV(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const header = rows.shift().map((h) => h.replace(/^﻿/, "").trim());
  return rows.filter((r) => r.length === header.length).map((r) => Object.fromEntries(header.map((h, i) => [h, r[i]])));
}

function titleCase(s) {
  return String(s || "").toLowerCase().trim().replace(/\s+/g, " ")
    .replace(/(^|[\s\-\/(&'.])([a-z])/g, (m, p, ch) => p + ch.toUpperCase())
    .replace(/'S\b/g, "'s")
    .replace(/(?!^)\b(Of|And|The|For|At|In|On)\b/g, (m) => m.toLowerCase())
    .replace(/\b(Llc|Lp|Llp|Ii|Iii|Iv|Inc|Rhc|Asc|Dba|Chi|Ne|Po)\b/g, (m) => ({ Inc: "Inc", Dba: "dba", Ne: "NE", Po: "PO", Chi: "CHI" }[m] || m.toUpperCase()));
}

const countyName = (() => {
  const byUpper = new Map(NE_COUNTIES.map((c) => [c.toUpperCase(), c]));
  return (s) => byUpper.get(String(s || "").trim().toUpperCase()) || titleCase(s) || "Unknown";
})();

function summarize(rows, keyFn) {
  const out = new Map();
  for (const r of rows) {
    const k = keyFn(r);
    if (!out.has(k)) out.set(k, { count: 0, measure: 0, groups: CONFIG.groups.map(() => 0) });
    const s = out.get(k);
    s.count++; s.measure += r.measure || 0;
    CONFIG.groups.forEach((g, i) => { if (g.test(r)) s.groups[i]++; });
  }
  return out;
}

const EMPTY = { count: 0, measure: 0, groups: CONFIG.groups.map(() => 0) };

function table(rowsIn, keyFn, keyLabel, allKeys = []) {
  const now = summarize(rowsIn.latest, keyFn);
  const before = summarize(rowsIn.previous, keyFn);
  const keys = new Set([...allKeys, ...now.keys(), ...before.keys()]);
  return [...keys].map((k) => {
    const n = now.get(k) || EMPTY;
    const b = before.get(k) || EMPTY;
    const row = { [keyLabel]: k, count: n.count, change: n.count - b.count };
    if (M) { row.measure = n.measure; row.measureChange = n.measure - b.measure; }
    CONFIG.groups.forEach((g, i) => { row[`g${i}`] = n.groups[i]; });
    return row;
  });
}

function signed(n) {
  if (n === 0) return `<span>0</span>`;
  return `<span class="${n > 0 ? "up" : "down"}">${n > 0 ? "+" : "−"}${fmt(Math.abs(n))}</span>`;
}

function statCards(cards) {
  return cards.map(([numText, label]) => `<div class="stat"><div class="num">${numText}</div><div class="label">${label}</div></div>`).join("");
}

function changes() {
  const before = new Map(state.previous.map((r) => [r.key, r]));
  const now = new Map(state.latest.map((r) => [r.key, r]));
  return {
    opened: state.latest.filter((r) => !before.has(r.key)),
    closed: state.previous.filter((r) => !now.has(r.key)),
  };
}

function renderStatewide() {
  const L = state.latest, P = state.previous;
  const withAny = new Set(L.map((r) => r.county));
  const nCounties = NE_COUNTIES.filter((c) => !withAny.has(c)).length;
  const cards = [[fmt(L.length), `licensed ${L.length === 1 ? CONFIG.noun[0] : CONFIG.noun[1]} statewide`]];
  if (M) {
    const m = L.reduce((a, r) => a + r.measure, 0), pm = P.reduce((a, r) => a + r.measure, 0);
    cards.push([fmt(m), M.statewideLabel]);
    cards.push([signed(m - pm), `change in ${M.label.toLowerCase()} since the last roster`]);
  } else {
    cards.push([signed(L.length - P.length), `change in ${CONFIG.noun[1]} since the last roster`]);
  }
  cards.push([`${fmt(nCounties)} of ${NE_COUNTIES.length}`, `counties have no licensed ${CONFIG.noun[0]}`]);
  $("statewide").innerHTML = statCards(cards);
}

function sortRows(rows) {
  const { key, dir } = state.sort;
  return rows.sort((a, b) => (typeof a[key] === "string" ? a[key].localeCompare(b[key]) : a[key] - b[key]) * dir);
}

function cols() {
  const c = [["count", CONFIG.noun[1][0].toUpperCase() + CONFIG.noun[1].slice(1), true], ["change", "Change", true]];
  if (M) c.push(["measure", M.label, true], ["measureChange", `Change in ${M.label.toLowerCase()}`, true]);
  CONFIG.groups.forEach((g, i) => c.push([`g${i}`, g.label, true]));
  return c;
}

function header(columns) {
  return columns.map(([k, label, isNum]) => {
    const active = state.sort.key === k;
    const aria = active ? ` aria-sort="${state.sort.dir > 0 ? "ascending" : "descending"}"` : "";
    return `<th scope="col" class="${isNum ? "n" : ""}"${aria}><button type="button" data-sort="${k}">${label}${active ? (state.sort.dir > 0 ? " ▲" : " ▼") : ""}</button></th>`;
  }).join("");
}

function renderTable(rows, keyLabel, caption, linkCounties) {
  const barKey = M ? "measure" : "count";
  const max = Math.max(...rows.map((r) => r[barKey]), 1);
  const head = header([[keyLabel, keyLabel === "county" ? "County" : "City", false], ...cols()]);
  const body = sortRows(rows).map((r) => {
    const place = linkCounties ? `<button type="button" class="link" data-county="${r[keyLabel]}">${r[keyLabel]}</button>` : r[keyLabel];
    const cells = cols().map(([k]) => {
      const v = r[k];
      const bar = k === barKey ? `<span class="bar" style="width:${Math.round((v / max) * 60)}px" aria-hidden="true"></span>` : "";
      return `<td class="n">${/change|Change/.test(k) ? signed(v) : fmt(v)}${bar}</td>`;
    }).join("");
    return `<tr><th scope="row">${place}</th>${cells}</tr>`;
  }).join("");
  return `<div class="table-wrap"><table><caption>${caption}</caption><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

function locationsHtml(r) {
  if (!r.locations || !r.locations.length) return "";
  const n = r.locations.length;
  return `<details><summary>${fmt(n)} other location${n === 1 ? "" : "s"}</summary><ul>${r.locations.map((l) => `<li>${escapeHtml(titleCase(l))}</li>`).join("")}</ul></details>`;
}

function renderView() {
  const q = state.search.trim().toLowerCase();
  let html = "";
  if (!state.county) {
    let counties = table(state, (r) => r.county, "county", NE_COUNTIES);
    if (q) counties = counties.filter((r) => r.county.toLowerCase().includes(q));
    html += `<h3>Counties</h3>`;
    html += counties.length
      ? renderTable(counties, "county", `${counties.length} counties, including those with no licensed ${CONFIG.noun[0]}. Pick a county name for its ${CONFIG.noun[1]}.`, true)
      : `<p class="note">No county matches “${escapeHtml(state.search)}”.</p>`;
    let cities = [];
    if (q) {
      cities = table(state, (r) => `${r.city}, ${r.county} County`, "city").filter((r) => r.city.toLowerCase().includes(q));
      if (cities.length) html += `<h3>Cities</h3>` + renderTable(cities, "city", `Cities matching “${escapeHtml(state.search)}”.`, false);
    }
    if (!q) {
      const kinds = [...summarize(state.latest, (r) => r.type)].sort((a, b) => b[1].count - a[1].count);
      if (kinds.length > 1) {
        html += `<h3>${CONFIG.kindsHeading}</h3><div class="table-wrap"><table><caption>Statewide, newest roster.</caption>
          <thead><tr><th scope="col">Kind</th><th scope="col" class="n">${cols()[0][1]}</th>${M ? `<th scope="col" class="n">${M.label}</th>` : ""}</tr></thead><tbody>
          ${kinds.map(([k, v]) => `<tr><th scope="row">${k}</th><td class="n">${fmt(v.count)}</td>${M ? `<td class="n">${fmt(v.measure)}</td>` : ""}</tr>`).join("")}
          </tbody></table></div>`;
      }
      if (CONFIG.operatorHeading) {
        const ops = [...summarize(state.latest.filter((r) => r.licensee), (r) => r.licensee)].filter(([, v]) => v.count > 1).sort((a, b) => b[1].count - a[1].count).slice(0, 10);
        if (ops.length) {
          html += `<h3>${CONFIG.operatorHeading}</h3><div class="table-wrap"><table><caption>Licensees with more than one ${CONFIG.noun[0]}, newest roster.</caption>
            <thead><tr><th scope="col">Licensee</th><th scope="col" class="n">${cols()[0][1]}</th>${M ? `<th scope="col" class="n">${M.label}</th>` : ""}</tr></thead><tbody>
            ${ops.map(([k, v]) => `<tr><th scope="row">${escapeHtml(k)}</th><td class="n">${fmt(v.count)}</td>${M ? `<td class="n">${fmt(v.measure)}</td>` : ""}</tr>`).join("")}
            </tbody></table></div>`;
        }
      }
    }
    state.current = counties.concat(cities).map((r) => {
      const o = {};
      for (const [k, v] of Object.entries(r)) o[k.startsWith("g") && /^g\d+$/.test(k) ? CONFIG.groups[+k.slice(1)].label : k === "count" ? CONFIG.noun[1] : k === "measure" ? M.label : k === "measureChange" ? `change in ${M.label.toLowerCase()}` : k] = v;
      return o;
    });
  } else {
    const c = state.county;
    const sub = { latest: state.latest.filter((r) => r.county === c), previous: state.previous.filter((r) => r.county === c) };
    const t = table(sub, () => c, "county", [c])[0];
    const cards = [[fmt(t.count), `licensed ${t.count === 1 ? CONFIG.noun[0] : CONFIG.noun[1]}`], [signed(t.change), "change since the last roster"]];
    if (M) cards.push([fmt(t.measure), M.label.toLowerCase()], [signed(t.measureChange), `change in ${M.label.toLowerCase()}`]);
    html += `<p><button type="button" class="link" data-county="">← All counties</button></p>`;
    html += `<h3>${c} County</h3><div class="stats">${statCards(cards)}</div>`;
    if (!sub.latest.length) {
      html += `<p class="note">${c} County has no licensed ${CONFIG.noun[0]} on the newest roster.</p>`;
      state.current = [{ county: c, [CONFIG.noun[1]]: 0 }];
    } else {
      let rs = [...sub.latest].sort((a, b) => (b.measure || 0) - (a.measure || 0) || a.city.localeCompare(b.city) || a.name.localeCompare(b.name));
      if (q) rs = rs.filter((r) => (r.name + " " + r.city + " " + r.licensee).toLowerCase().includes(q));
      html += `<div class="table-wrap"><table><caption>Licensed ${CONFIG.noun[1]} in ${c} County.</caption>
        <thead><tr><th scope="col">Name</th><th scope="col">City</th><th scope="col">Kind</th>${M ? `<th scope="col" class="n">${M.label}</th>` : ""}<th scope="col">Licensee</th></tr></thead><tbody>
        ${rs.map((r) => `<tr><th scope="row">${escapeHtml(r.name)}${locationsHtml(r)}</th>
          <td>${escapeHtml(r.city)}</td><td>${escapeHtml(r.type)}${(r.tags || []).map((g) => ` <span class="tag">${escapeHtml(g)}</span>`).join("")}</td>
          ${M ? `<td class="n">${fmt(r.measure)}</td>` : ""}<td>${r.licensee ? escapeHtml(r.licensee) : `<span class="muted">Not listed</span>`}</td></tr>`).join("")}
        </tbody></table></div>`;
      state.current = rs.map(CONFIG.downloadRow);
    }
    const { opened, closed } = changes();
    const list = (rows) => rows.length ? `<ul>${rows.map((r) => `<li>${escapeHtml(r.name)}, ${escapeHtml(r.city)}${M ? ` (${plural(r.measure, M.unit)})` : ""}</li>`).join("")}</ul>` : `<p class="note">None.</p>`;
    html += `<h3>Since the last roster</h3><div class="changes">
      <div><h4>Opened</h4>${list(opened.filter((r) => r.county === c))}</div>
      <div><h4>Closed or no longer listed</h4>${list(closed.filter((r) => r.county === c))}</div></div>`;
  }
  $("view").innerHTML = html;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

function toCSV(rows) {
  if (!rows || !rows.length) return "";
  const keys = Object.keys(rows[0]);
  const esc = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  return [keys.join(","), ...rows.map((r) => keys.map((k) => esc(r[k])).join(","))].join("\n");
}

function download() {
  const blob = new Blob([toCSV(state.current)], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = state.county ? `${CONFIG.slug}-${state.county.toLowerCase().replace(/\s+/g, "-")}-county.csv` : `${CONFIG.slug}-by-county.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function setCounty(c) {
  state.county = c;
  $("county").value = c;
  history.replaceState(null, "", c ? `#county=${encodeURIComponent(c)}` : location.pathname);
  renderView();
}

async function init() {
  const [a, b] = await Promise.all(["data/latest.csv", "data/previous.csv"].map((u) => fetch(u).then((r) => r.text())));
  state.latest = parseCSV(a).map(CONFIG.clean);
  state.previous = parseCSV(b).map(CONFIG.clean);

  $("county").insertAdjacentHTML("beforeend", NE_COUNTIES.map((c) => `<option>${c}</option>`).join(""));
  $("asof").textContent = `Newest roster gathered ${state.latest[0]?.date}; changes compare it with the roster gathered ${state.previous[0]?.date}.`;

  $("county").addEventListener("change", (e) => setCounty(e.target.value));
  $("search").addEventListener("input", (e) => { state.search = e.target.value; renderView(); });
  $("dl-view").addEventListener("click", download);
  $("view").addEventListener("click", (e) => {
    const s = e.target.closest("[data-sort]");
    if (s) {
      const k = s.dataset.sort;
      state.sort = { key: k, dir: state.sort.key === k ? -state.sort.dir : (k === "county" || k === "city" ? 1 : -1) };
      renderView();
      return;
    }
    const c = e.target.closest("[data-county]");
    if (c) { state.search = ""; $("search").value = ""; setCounty(c.dataset.county); }
  });

  renderStatewide();
  const m = location.hash.match(/county=([^&]+)/);
  const fromHash = m ? decodeURIComponent(m[1]) : "";
  setCounty(NE_COUNTIES.includes(fromHash) ? fromHash : "");
}

init().catch((err) => {
  $("view").innerHTML = `<p class="note">The data didn't load. ${escapeHtml(String(err))}</p>`;
});
