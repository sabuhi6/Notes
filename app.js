const $ = (s) => document.querySelector(s);
let notes = [], byId = new Map(), byName = new Map();

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const norm = (s) => s.trim().toLowerCase();

function resolve(target) {
  const t = norm(target.split("#")[0]);
  return byId.get(t) || byName.get(t) || null;
}

function wikilinks(md) {
  // kod bloklarına toxunma
  return md.split(/(```[\s\S]*?```|`[^`\n]*`)/g).map((part, i) => {
    if (i % 2) return part;
    return part.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, t, alias) => {
      const n = resolve(t);
      const label = esc((alias || t).trim());
      return n ? `<a href="#/${encodeURI(n.id)}">${label}</a>` : `<a class="miss" title="Belə qeyd yoxdur">${label}</a>`;
    }).replace(/(^|\s)#([\p{L}\p{N}_-]+)/gu, (m, sp, tag) => `${sp}<a class="tag" href="#/?q=${encodeURIComponent("#" + tag)}">#${tag}</a>`);
  }).join("");
}

function backlinks(note) {
  return notes.filter((n) => n.id !== note.id && [...n.content.matchAll(/\[\[([^\]|]+)/g)].some((m) => resolve(m[1]) === note));
}

function show(id) {
  const note = byId.get(norm(id));
  document.body.classList.remove("open");
  document.querySelectorAll("#tree a").forEach((a) => a.classList.toggle("on", a.dataset.id === (note && note.id)));
  if (!note) {
    $("#note").innerHTML = `<p class="empty">Soldan qeyd seç və ya axtar.</p>`;
    $("#back").innerHTML = "";
    document.title = "Qeydlərim";
    return;
  }
  $("#note").innerHTML = marked.parse(wikilinks(note.content), { gfm: true, breaks: false });
  document.title = note.title + " · Qeydlərim";
  const bl = backlinks(note);
  $("#back").innerHTML = bl.length
    ? `<h2>Bu qeydə keçid verənlər (${bl.length})</h2>` + bl.map((n) => `<a href="#/${encodeURI(n.id)}">${esc(n.title)}</a>`).join("")
    : "";
  $("main").scrollTop = 0;
}

function renderTree(list) {
  const root = {};
  for (const n of list) {
    const parts = n.id.split("/");
    let cur = root;
    parts.slice(0, -1).forEach((p) => (cur = cur[p] = cur[p] || {}));
    (cur.__notes = cur.__notes || []).push(n);
  }
  const build = (node, open) =>
    Object.keys(node).filter((k) => k !== "__notes").sort().map((k) =>
      `<details ${open ? "open" : ""}><summary>${esc(k)}</summary><div class="kids">${build(node[k], open)}</div></details>`
    ).join("") +
    (node.__notes || []).map((n) => `<a href="#/${encodeURI(n.id)}" data-id="${esc(n.id)}">${esc(n.title)}</a>`).join("");
  $("#tree").innerHTML = build(root, list.length < notes.length) || `<p class="empty">Nəticə yoxdur.</p>`;
}

function search(q) {
  q = norm(q);
  renderTree(q ? notes.filter((n) => (n.title + "\n" + n.content).toLowerCase().includes(q)) : notes);
}

function route() {
  const h = decodeURI(location.hash.replace(/^#\/?/, ""));
  if (h.startsWith("?q=")) { $("#q").value = decodeURIComponent(h.slice(3)); search($("#q").value); show(""); return; }
  show(h);
}

async function init() {
  try {
    notes = await (await fetch("notes.json")).json();
  } catch {
    $("#note").innerHTML = `<p class="empty">notes.json yüklənmədi. Saytı <code>node scripts/build.mjs</code> ilə yığıb yoxla.</p>`;
    return;
  }
  notes.forEach((n) => {
    byId.set(norm(n.id), n);
    byName.set(norm(n.id.split("/").pop()), n);
    byName.set(norm(n.title), n);
  });
  renderTree(notes);
  $("#q").addEventListener("input", (e) => search(e.target.value));
  $("#menu").addEventListener("click", () => document.body.classList.toggle("open"));
  addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); $("#q").focus(); } });
  addEventListener("hashchange", route);
  if (!location.hash && notes[0]) location.hash = "#/" + encodeURI((byId.get("xoş gəldin") || notes[0]).id);
  else route();
}
init();
