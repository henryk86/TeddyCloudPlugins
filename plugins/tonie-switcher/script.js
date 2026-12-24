/* Tonie Switcher: a TeddyCloud plugin. MIT License.

   Switching sets the tag's "source" and turns its cloud link off (nocloud=true), so the
   Tonies cloud cannot replace the audio. Before the first switch, the tag's own source and
   cloud setting are written to /custom_img/tonie-switcher.json on the TeddyCloud server, so
   any phone or computer can put it back. Putting it back restores both and removes the entry. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const T = window.TONIE_SWITCHER_TEXT;
  const PLUGIN_VERSION = "1.0.1"; // keep in step with plugin.json and the ?v= values in index.html

  // TeddyCloud can sit behind a path prefix, for example https://example.org/teddy/plugins/...
  const BASE = location.pathname.replace(/\/plugins\/.*$/, "").replace(/\/$/, "");
  const SHARED_NAME = "tonie-switcher.json";
  const SHARED_URL = "/custom_img/" + SHARED_NAME;
  const KEYS = { originals: "tonieSwitcher.originals", pending: "tonieSwitcher.pending", borrow: "tonieSwitcher.borrow", box: "tonieSwitcher.box" };
  const OFFICIAL_DIR = "lib://by/audioID/";

  let tags = [], files = [], stories = [], boxes = [], official = new Map(), ownIds = new Map();
  let shared = {}, sharedOk = true, catalogue = null, events = null, filter = "all", box = null;

  /* ---------- small helpers ---------- */
  const lang = pickLanguage();
  function pickLanguage() {
    let chosen = "";
    try { chosen = localStorage.getItem("i18nextLng") || ""; } catch (_) { /* storage blocked */ }
    const code = (chosen || navigator.language || "en").slice(0, 2).toLowerCase();
    return T[code] ? code : "en";
  }
  function tr(key, vars) {
    let s = T[lang][key] || T.en[key] || key;
    for (const [k, v] of Object.entries(vars || {})) s = s.split("{" + k + "}").join(v);
    return s;
  }
  function el(tag, props, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k === "class") n.className = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else if (typeof v === "boolean") n[k] = v;
      else n.setAttribute(k, v);
    }
    for (const kid of kids) if (kid !== null && kid !== undefined) n.append(kid);
    return n;
  }
  function readStore(key) { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch (_) { return {}; } }
  function writeStore(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (_) { return false; } }
  function httpError(status) {
    const e = new Error(status === 401 || status === 403 ? tr("login") : tr("answered", { code: status }));
    e.status = status;
    return e;
  }
  async function request(url, options) {
    let r;
    try { r = await fetch(BASE + url, { cache: "no-store", credentials: "same-origin", ...options }); }
    catch (_) { throw new Error(tr("offline")); }
    if (!r.ok) throw httpError(r.status);
    return r;
  }
  const getJson = async (url) => (await request(url)).json();
  const withBox = (url) => box && box.id ? url + (url.includes("?") ? "&" : "?") + "overlay=" + encodeURIComponent(box.id) : url;
  async function getSetting(name, boxId) {
    const q = boxId ? "?overlay=" + encodeURIComponent(boxId) : "";
    return (await (await request("/api/settings/get/" + name + q)).text()).trim();
  }
  const clock = () => new Date().toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" });
  function decode(s) { try { return decodeURIComponent(s); } catch (_) { return s; } }
  const fileLabel = (source) => decode(source.split("/").pop()).replace(/\.(taf|tap)$/i, "");

  /* ---------- tags ---------- */
  const isTonie = (t) => t.ruid.endsWith("500304e0");
  const isOfficial = (s) => s.startsWith(OFFICIAL_DIR);
  const audioId = (s) => fileLabel(s);
  const keyOf = (t) => (box ? box.dir : "default") + "/" + t.ruid;
  const info = (t) => t.tonieInfo || {};
  const isNamed = (t) => !!(info(t).episode || info(t).series);
  const title = (t) => info(t).episode || info(t).series || tr(isTonie(t) ? "unnamedTonie" : "customTag");
  const subtitle = (t) => info(t).episode && info(t).series && info(t).episode !== info(t).series
    ? info(t).series : tr("idEnds", { id: t.uid.replace(/:/g, "").slice(-4) });
  const kept = (t) => shared[keyOf(t)] || readStore(KEYS.originals)[keyOf(t)] || null;
  const healthy = (source) => !!(official.get(source) || {}).ok;

  /* Is the official story on this Tonie its own? With the cloud link on it always is. With the
     link off it may be borrowed, or the owner may simply prefer it off, so ask the catalogue. */
  function hasOwnStory(t) {
    if (!isTonie(t) || !isOfficial(t.source)) return false;
    if (!t.nocloud) return true;
    const k = kept(t);
    if (k) return k.source === t.source;
    const ids = ownIds.get(info(t).model);
    return !ids || ids.has(audioId(t.source));
  }
  function original(t) {
    if (hasOwnStory(t)) return { source: t.source, nocloud: t.nocloud, saved: healthy(t.source) };
    const k = kept(t);
    if (k) return { ...k, saved: !isOfficial(k.source) ? k.saved : healthy(k.source) };
    if (!t.source || !isTonie(t)) return { source: t.source, nocloud: t.nocloud, saved: t.valid || !!t.source };
    // Changed outside this page: use its saved story, or an empty source, which downloads it again.
    const ids = ownIds.get(info(t).model) || new Set();
    const found = [...ids].map((id) => OFFICIAL_DIR + id + ".taf").filter(healthy).pop();
    return { source: found || "", nocloud: false, saved: !!found };
  }
  const isSwitched = (t) => t.source !== original(t).source;
  function sourceName(source) {
    if (!isOfficial(source)) return fileLabel(source);
    const s = stories.find((x) => x.source === source);
    return s ? s.name : tr("anotherStory");
  }

  async function loadCatalogue() {
    if (catalogue) return;
    // About 6 MB, so only fetched when a Tonie's own story can't be told any other way.
    const unclear = tags.some((t) => isTonie(t) && t.source && info(t).model && !kept(t) && (!isOfficial(t.source) || t.nocloud));
    if (!unclear) return;
    try { catalogue = await getJson("/api/toniesJson"); } catch (_) { return; }
    for (const x of catalogue) {
      const ids = ownIds.get(x.model) || new Set();
      for (const a of x.audio_id || []) ids.add(String(a));
      ownIds.set(x.model, ids);
    }
  }

  /* ---------- library ---------- */
  const lengthOf = (h) => h.lengthSeconds || (h.trackSeconds || []).slice(-1)[0] || 0;
  // A file cut short or damaged can still have a valid header, but then it has no track times.
  const playable = (f) => !!(f.tafHeader && f.tafHeader.valid && (f.tafHeader.trackSeconds || []).length);
  async function listFolder(path) {
    return (await getJson(withBox("/api/fileIndexV2?special=library&path=" + encodeURIComponent(path)))).files || [];
  }
  async function listLibrary(path) {
    const out = [];
    for (const f of await listFolder(path)) {
      if (f.name === ".." || f.name === ".") continue;
      const full = path ? path + "/" + f.name : f.name;
      if (f.isDir) { if (full !== "by") out.push(...await listLibrary(full)); }
      else if (/\.taf$/i.test(f.name) && playable(f)) {
        out.push({ source: "lib://" + full, name: fileLabel(full), detail: path, minutes: Math.round(lengthOf(f.tafHeader) / 60) });
      }
    }
    return out.sort((a, b) => a.name.localeCompare(b.name));
  }
  async function listOfficial() {
    const found = new Map();
    try {
      for (const f of await listFolder("by/audioID")) if (/\.taf$/i.test(f.name)) found.set(OFFICIAL_DIR + f.name, { ok: playable(f) });
    } catch (e) { if (e.status === 401 || e.status === 403) throw e; /* otherwise: nothing saved there yet */ }
    return found;
  }
  function findStories() {
    const found = new Map();
    for (const t of tags) {
      if (!isTonie(t)) continue;
      const o = original(t);
      if (!isOfficial(o.source) || !healthy(o.source) || found.has(o.source)) continue;
      found.set(o.source, { source: o.source, name: isNamed(t) ? title(t) : title(t) + ", " + subtitle(t), detail: isNamed(t) ? subtitle(t) : "", named: isNamed(t) });
    }
    return [...found.values()].sort((a, b) => (b.named - a.named) || a.name.localeCompare(b.name));
  }

  /* ---------- originals kept on the server ---------- */
  async function readShared() {
    try { const d = await getJson(SHARED_URL); return d && typeof d === "object" && !Array.isArray(d) ? d : {}; }
    catch (e) { if (e.status === 404) return {}; throw e; }
  }
  /* Read, change, write, so entries made on another phone are kept. */
  async function changeShared(key, value) {
    const now = await readShared();
    if (value) now[key] = value; else delete now[key];
    const form = new FormData();
    form.append("file", new Blob([JSON.stringify(now, null, 1)], { type: "application/json" }), SHARED_NAME);
    await request("/api/fileUpload?special=custom_img&path=", { method: "POST", body: form });
    const check = await readShared();
    if (value ? !check[key] || check[key].source !== value.source : !!check[key]) throw new Error("not kept");
    shared = check;
  }
  async function remember(key, value) {
    const local = readStore(KEYS.originals);
    if (value) local[key] = value; else delete local[key];
    const localOk = writeStore(KEYS.originals, local);
    try { await changeShared(key, value); sharedOk = true; }
    catch (_) { sharedOk = false; if (value && !localOk) throw new Error(tr("cantRemember")); }
  }

  /* ---------- list ---------- */
  function render() {
    const q = $("q").value.trim().toLowerCase();
    const list = tags.filter((t) => {
      if (filter === "switched" && !isSwitched(t)) return false;
      if (filter === "tags" && isTonie(t)) return false;
      return !q || (title(t) + " " + subtitle(t) + " " + t.uid.replace(/:/g, "")).toLowerCase().includes(q);
    });
    const empty = !tags.length ? "noTags" : filter === "switched" && !q ? "noneSwitched" : "noMatch";
    $("grid").replaceChildren(...(list.length ? list.map(tile) : [el("p", {}, tr(empty))]));
  }
  function picture(t) {
    const src = info(t).picture;
    const none = () => el("div", { class: "noimg" }, tr(isTonie(t) ? "noPicture" : "customTag"));
    if (!src || src.includes("img_unknown")) return none();
    const img = el("img", { src: src.startsWith("/") ? BASE + src : src, alt: "", loading: "lazy" });
    img.addEventListener("error", () => img.replaceWith(none()));
    return img;
  }
  function tile(t) {
    const showBadge = t.source && !hasOwnStory(t);
    return el("button", { class: "tile", onclick: () => open(t.ruid) },
      picture(t), el("span", { class: "name" }, title(t)), el("span", { class: "sub" }, subtitle(t)),
      showBadge ? el("span", { class: "badge" }, tr("plays", { name: sourceName(t.source) })) : null);
  }

  /* ---------- window ---------- */
  /* TeddyCloud shows plugins in a frame as tall as the whole page, so the middle of the frame
     can be far off screen. Keep the window in the part that is visible. */
  function place() {
    let frame = null;
    try { frame = window.frameElement; } catch (_) { /* framed by another site */ }
    if (!frame) return;
    const d = $("dlg"), at = frame.getBoundingClientRect();
    const top = Math.max(0, -at.top);
    const room = Math.min(window.innerHeight, window.parent.innerHeight - at.top) - top;
    d.style.maxHeight = Math.max(260, room - 24) + "px";
    d.style.margin = "0 auto";
    d.style.bottom = "auto";
    d.style.top = top + Math.max(12, (room - d.offsetHeight) / 2) + "px";
  }
  function show(...content) {
    const d = $("dlg");
    $("sheet").replaceChildren(...content);
    if (!d.open) { place(); d.showModal(); }
    d.scrollTop = 0;
    place();
  }

  function open(ruid) {
    const t = tags.find((x) => x.ruid === ruid);
    const orig = original(t);
    const isStory = isTonie(t) && (!orig.source || isOfficial(orig.source));
    const options = [{ ...orig, isOriginal: true, name: isStory ? tr("officialStory") : orig.source ? tr("originalAudio", { name: fileLabel(orig.source) }) : tr("nothing"),
      detail: isStory && isOfficial(orig.source) && official.has(orig.source) && !orig.saved ? tr("damaged") : "" }];
    for (const f of files) if (f.source !== orig.source) options.push({ ...f, nocloud: true });
    const borrow = readStore(KEYS.borrow).on === true;
    for (const s of stories) if (s.source !== orig.source && (borrow || s.source === t.source)) options.push({ ...s, nocloud: true, borrowed: true });
    // Something set elsewhere that isn't in the list, such as a stream or a playlist.
    if (t.source && !options.some((o) => o.source === t.source)) options.push({ source: t.source, nocloud: t.nocloud, name: sourceName(t.source) });

    const warn = el("p", { class: "note", hidden: true, role: "status" });
    const go = el("button", { class: "btn primary", disabled: true }, tr("switch"));
    let chosen = null;
    const group = el("fieldset", {}, el("legend", {}, tr("whatPlay")));
    const count = options.filter((o) => o.borrowed).length;
    const others = el("details", { open: options.some((o) => o.borrowed && o.source === t.source) }, el("summary", {}, tr("otherStories", { n: count })));
    for (const o of options) {
      const now = o.source === t.source;
      const input = el("input", { type: "radio", name: "audio", checked: now });
      input.addEventListener("change", () => {
        chosen = o; go.disabled = now;
        go.textContent = tr(o.isOriginal ? "putBack" : "switch");
        const needsCloud = isStory && !orig.saved;
        warn.hidden = !needsCloud;
        warn.textContent = tr(o.isOriginal ? "willDownload" : "notSaved");
      });
      const detail = [now ? tr("setNow") : "", o.minutes ? tr("minutes", { n: o.minutes }) : "", o.detail || ""].filter(Boolean).join(", ");
      (o.borrowed ? others : group).append(el("label", { class: "opt" }, input,
        el("span", {}, el("span", { class: "name" }, o.name), detail ? el("br") : null, detail ? el("span", { class: "sub" }, detail) : null)));
    }
    if (count) group.append(others);
    const pending = readStore(KEYS.pending)[keyOf(t)];
    go.addEventListener("click", () => save(t, chosen, orig, go, warn));
    const pic = picture(t);
    show(
      el("div", { class: "head" }, pic.tagName === "IMG" ? pic : null, el("div", {}, el("h2", { id: "dName" }, title(t)), el("span", { class: "sub" }, subtitle(t)))),
      pending ? status(pending) : "", group, files.length ? "" : el("p", { class: "note" }, tr("noAudio")), warn,
      el("div", { class: "actions" }, el("button", { class: "btn", onclick: () => $("dlg").close() }, tr("close")), go));
  }
  function status(p) {
    return el("p", { class: "note", id: "status" }, p.seen ? tr("seen", { time: p.seen, name: p.name }) : tr("waiting", { time: p.at, name: p.name }));
  }

  async function save(t, o, orig, button, warn) {
    const key = keyOf(t);
    button.disabled = true; button.textContent = tr("saving");
    try {
      // Remember first: if that fails everywhere, nothing has been changed yet.
      if (!o.isOriginal && !kept(t)) await remember(key, { source: orig.source, nocloud: orig.nocloud, saved: orig.saved });
      const body = new URLSearchParams({ source: o.source, nocloud: String(!!o.nocloud) });
      if (info(t).model) body.set("tonie_model", info(t).model);
      await request(withBox("/content/json/set/" + t.ruid), { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: body.toString() });
      await loadTags();
      const after = tags.find((x) => x.ruid === t.ruid);
      if (!after || after.source !== o.source || after.nocloud !== !!o.nocloud) throw new Error(tr("notKept"));
      if (o.isOriginal && kept(t)) await remember(key, null);
      const p = readStore(KEYS.pending);
      p[key] = { name: o.name, at: clock() };
      writeStore(KEYS.pending, p);
      stories = findStories(); render(); done(after, o);
    } catch (e) {
      warn.hidden = false; warn.textContent = tr("failed", { why: e.message });
      button.disabled = false; button.textContent = tr("tryAgain");
    }
  }
  function done(t, o) {
    show(
      el("h2", { id: "dName" }, tr(o.isOriginal ? "donePutBack" : "doneSwitched", { title: title(t) })),
      el("p", {}, tr("willPlay", { name: o.name })),
      sharedOk ? "" : el("p", { class: "note" }, tr("onlyHere")),
      el("p", { class: "name" }, tr("toDoItNow")),
      el("ol", { class: "steps" }, el("li", {}, tr("step1")), el("li", {}, tr("step2")), el("li", {}, tr("step3")), el("li", {}, tr("step4", { title: title(t) }))),
      el("div", { class: "actions" }, el("button", { class: "btn primary", onclick: () => $("dlg").close() }, tr("done"))));
  }

  /* TeddyCloud reports the tag a box can see. It doesn't report which audio the box has. */
  function listen() {
    if (events || document.hidden || !window.EventSource) return;
    events = new EventSource(BASE + "/api/sse");
    events.addEventListener("TagValid", (e) => {
      let id = "";
      try { id = String(JSON.parse(e.data).data).toLowerCase(); } catch (_) { return; }
      const t = tags.find((x) => x.ruid === id || x.uid.replace(/:/g, "").toLowerCase() === id);
      const p = readStore(KEYS.pending);
      if (!t || !p[keyOf(t)]) return;
      p[keyOf(t)].seen = clock(); writeStore(KEYS.pending, p);
      const s = $("status"); if (s && $("dlg").open) s.replaceWith(status(p[keyOf(t)]));
      say(tr("onBox", { title: title(t) }));
    });
  }
  function stopListening() { if (events) { events.close(); events = null; } }
  const say = (text) => { $("msg").textContent = text; };

  /* ---------- loading ---------- */
  async function loadTags() {
    const data = await getJson(withBox("/api/getTagIndex"));
    tags = (data.tags || []).filter((t) => !t.hide).map((t) => ({ ...t, source: t.source || "", nocloud: !!t.nocloud, ruid: t.ruid.toLowerCase() }));
    await loadCatalogue();
    tags.sort((a, b) => (isTonie(b) - isTonie(a)) || (isNamed(b) - isNamed(a)) || title(a).localeCompare(title(b)));
  }
  async function loadAll() {
    [files, official] = await Promise.all([listLibrary(""), listOfficial()]);
    await loadTags();
    stories = findStories();
    render();
  }
  /* Boxes can share one content folder or each have their own. Offer one entry per folder. */
  async function loadBoxes() {
    const main = { id: "", dir: await getSetting("core.contentdir").catch(() => "default"), names: [] };
    const byDir = new Map([[main.dir, main]]);
    let list = [];
    try { list = (await getJson("/api/getBoxes")).boxes || []; } catch (_) { /* carry on with the default folder */ }
    for (const b of list) {
      const dir = await getSetting("core.contentdir", b.ID).catch(() => main.dir);
      if (!byDir.has(dir)) byDir.set(dir, { id: b.ID, dir, names: [] });
      byDir.get(dir).names.push(b.boxName || b.commonName || b.ID);
    }
    boxes = [...byDir.values()];
    const last = readStore(KEYS.box).dir;
    box = boxes.find((b) => b.dir === last) || boxes.find((b) => b.names.length) || main;
    $("boxRow").hidden = boxes.length < 2;
    $("box").replaceChildren(...boxes.map((b) => el("option", { value: b.dir, selected: b === box }, b.names.join(", ") || tr("defaultFolder"))));
  }
  async function checkSaving() {
    const names = ["cloud.cacheContent", "cloud.cacheToLibrary"];
    const values = await Promise.all(names.map((n) => getSetting(n, box.id).catch(() => "")));
    $("saving").hidden = !values.includes("false");
  }
  async function guarded(work) {
    say("");
    try { await work(); }
    catch (e) { $("grid").replaceChildren(); say(tr("cantLoad", { why: e.message })); }
  }

  function setUpText() {
    document.documentElement.lang = lang;
    $("scriptVersion").textContent = "(v" + PLUGIN_VERSION + ")";
    document.title = "Tonie Switcher (v" + PLUGIN_VERSION + ")";
    for (const n of document.querySelectorAll("[data-t]")) n.textContent = tr(n.dataset.t);
    $("q").placeholder = tr("find"); $("q").setAttribute("aria-label", tr("find"));
  }
  function setUpEvents() {
    $("q").addEventListener("input", render);
    $("sheet").addEventListener("toggle", place, true);
    $("borrow").checked = readStore(KEYS.borrow).on === true;
    $("borrow").addEventListener("change", (e) => writeStore(KEYS.borrow, { on: e.target.checked }));
    $("box").addEventListener("change", (e) => {
      box = boxes.find((b) => b.dir === e.target.value);
      writeStore(KEYS.box, { dir: box.dir });
      guarded(async () => { await loadAll(); await checkSaving(); });
    });
    $("filters").addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      filter = b.dataset.f;
      for (const c of $("filters").children) c.setAttribute("aria-pressed", String(c === b));
      render();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) return stopListening();
      listen();
      if (!$("dlg").open) readShared().then((d) => { shared = d; return loadTags(); }).then(() => { stories = findStories(); render(); }).catch(() => {});
    });
    window.addEventListener("resize", place);
    try {
      if (!window.frameElement) return;
      window.parent.addEventListener("scroll", place, { capture: true, passive: true });
      window.parent.addEventListener("resize", place);
      window.addEventListener("pagehide", () => {
        window.parent.removeEventListener("scroll", place, true);
        window.parent.removeEventListener("resize", place);
      });
    } catch (_) { /* framed by another site */ }
  }

  setUpText();
  setUpEvents();
  guarded(async () => {
    await loadBoxes();
    try { shared = await readShared(); } catch (e) { if (e.status === 401 || e.status === 403) throw e; sharedOk = false; }
    await loadAll();
    await checkSaving();
    listen();
  });
})();
