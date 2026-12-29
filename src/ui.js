"use strict";
const $ = (id) => document.getElementById(id),
  txt = (id, s) => ($(id).textContent = s);
const esc = (v) =>
  String(v).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const nice = (v) => esc(String(v).replaceAll("_", " ")),
  tone = (m) =>
    ({
      Audio: "#65d5bc",
      Effect: "#8acbec",
      Analysis: "#e5abeb",
      CV: "#f5b75e",
      Interface: "#bddb88",
    })[def(m).c] || "#bda6ee";
let s = example("Duo"),
  id = "loopA",
  page = 1,
  tab = "Graph",
  rev = 0,
  undo = [],
  redo = [],
  draft = null,
  wire = "",
  sim = simulator(s),
  timer,
  events = [],
  proposal = null,
  model = "",
  provider = "Ollama",
  models = [],
  mode = "Design",
  busy = false,
  question = "",
  moving = false,
  zoom = 1,
  err = "",
  session = 0;
const selected = () => s.modules.find((m) => m.uid === id);
let callbacks = [];
function act(fn, event = "click") {
  return " data-" + event + '="' + (callbacks.push(fn) - 1) + '" ';
}
function btn(title, fn, cls = "") {
  return '<button class="' + cls + '"' + act(fn) + ">" + title + "</button>";
}
function select(values, value, fn) {
  return (
    "<select " +
    act(fn, "change") +
    ">" +
    values
      .map((a) => {
        let [k, v] = Array.isArray(a) ? a : [a, a];
        return (
          '<option value="' +
          esc(k) +
          '" ' +
          (String(k) === String(value) ? "selected" : "") +
          ">" +
          esc(v) +
          "</option>"
        );
      })
      .join("") +
    "</select>"
  );
}
function input(v, fn, t = "text", extra = "") {
  return (
    '<input type="' +
    t +
    '" value="' +
    esc(v) +
    '" ' +
    extra +
    act((x) => fn(t === "number" || t === "range" ? Number(x) : x), "change") +
    ">"
  );
}
function info(message) {
  let n =
    $("notice") || document.body.appendChild(document.createElement("div"));
  n.id = "notice";
  n.textContent = message;
  clearTimeout(timer);
  timer = setTimeout(() => n.remove(), 5500);
}
function guard(f) {
  try {
    return f();
  } catch (e) {
    if ($("modal").open) txt("error", e.message);
    else info(e.message);
    return false;
  }
}
for (let event of ["click", "change"])
  document.addEventListener(event, (e) => {
    let a = e.target.closest("[data-" + event + "]");
    if (a)
      guard(() => {
        try {
          return callbacks[a.dataset[event]](a.value, a);
        } catch (e) {
          if (event === "change" && !$("modal").open && draft === null)
            render();
          throw e;
        }
      });
  });
function dialog(h) {
  $("body").innerHTML = h + '<p id="error" class="error"></p>';
  $("modal").showModal();
}
function leave() {
  check(draft === null, "Apply or discard the text draft first.");
}
function load(next, focus, reset = false) {
  leave();
  compile(next);
  undo.push(s);
  if (undo.length > 75) undo.shift();
  redo = [];
  s = next;
  if (reset) {
    resetLearn();
    id = null;
    events = [];
    question = "";
    proposal = null;
    session++;
    tab = "Graph";
    $("filter").value = "";
  }
  refresh(focus);
}
function refresh(focus) {
  quiet();
  rev++;
  wire = "";
  moving = false;
  sim = simulator(s);
  id = focus || id;
  if (!selected()) id = s.modules[0]?.uid;
  page = selected()?.page ?? 0;
  $("modal").close();
  render();
}
function change(...args) {
  load(edit(s, [args]), id);
}
function choose(k) {
  if (tab === "Learn") return study(k);
  if (k !== id) lesson = { index: -1, step: 0, port: null };
  leave();
  id = k;
  page = selected().page;
  moving = false;
  render();
}
function go(t) {
  leave();
  tab = t;
  render();
}
function download(name, b) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([b]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
$("start").onchange = (e) => {
  let k = e.target.value;
  e.target.value = "";
  if (k)
    guard(() =>
      load(
        k === "Blank"
          ? blank()
          : example(k),
        k === "Gain"
            ? "trim"
            : k === "Duo"
              ? "loopA"
              : null,
        true,
      ),
    );
};
$("open").onclick = () =>
  guard(() => {
    leave();
    $("file").click();
  });
$("file").onchange = async (e) => {
  let f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  try {
    check(f.size < 2000000, "File too large");
    let b = new Uint8Array(await f.arrayBuffer());
    load(
      f.name.endsWith(".json")
        ? restore(new TextDecoder().decode(b))
        : decode(b),
      null,
      true,
    );
  } catch (e) {
    info(e.message);
  }
};
$("undo").onclick = () =>
  guard(() => {
    leave();
    if (undo.length) {
      redo.push(s);
      s = undo.pop();
      refresh();
    }
  });
$("redo").onclick = () =>
  guard(() => {
    leave();
    if (redo.length) {
      undo.push(s);
      s = redo.pop();
      refresh();
    }
  });
$("title").onchange = (e) => {
  guard(() => change("patch", e.target.value));
  e.target.value = s.name;
};
$("save").onclick = () =>
  guard(() => {
    leave();
    download(s.name + ".studio.json", save(s));
  });
function report() {
  return (
    "<p>" +
    s.modules.length +
    " modules · " +
    s.conns.length +
    " wires · " +
    M.sizeWords(s) * 4 +
    " payload bytes</p><p>Estimated CPU " +
    M.cpuTotal(s).toFixed(1) +
    "% · firmware and hardware unverified.</p>" +
    validate(s)
      .map((x) => "<p><b>" + esc(x.level) + "</b> " + esc(x.msg) + "</p>")
      .join("")
  );
}
function verify(exp) {
  leave();
  let b = compile(s);
  dialog(
    "<h2>Native reparse passed</h2>" +
      report() +
      (exp
        ? '<p>Choose an unused slot. Back up the pedal first.</p><label>Slot 000–063<input type="number" min="0" max="63" id="slot"></label>' +
          btn(
            "Download 32 KB",
            () => {
              check($("slot").value !== "", "Select a spare slot");
              let slot = num(+$("slot").value, 0, 63);

              download(
                String(slot).padStart(3, "0") +
                  "_zoia_" +
                  s.name.replace(/[^a-zA-Z0-9.-]/g, "_") +
                  ".bin",
                b,
              );
              $("modal").close();
            },
            "dark",
          )
        : ""),
  );
}
$("export").onclick = () => guard(() => verify(true));
$("verify").onclick = () => guard(() => verify(false));
$("about").onclick = () =>
  dialog(
    "<h2>ZOIA Studio 0.2</h2><p>Select a module and press ? to learn what it does. In Learn, choose a guided path or a physical pad, then try a change before applying it. Click an output, then an input, to connect. Pedal pages start at 0 and pads at 1. Use Save project for stable names and comments. Simulate offers a limited gain and routing preview. No pedal link.</p><p>AI requires the optional local launcher. Design first, then Edit to preview a change. Only Apply writes it to this session.</p><p>Independent modified application using portions of ZoE © 2026 alh, GPL v3 with additional terms. See source notices. No warranty or affiliation with Empress Effects.</p>",
  );
function tree() {
  let q = $("filter").value.toLowerCase();
  $("tree").innerHTML = s.pages
    .map((name, i) => {
      let items = s.modules
        .filter(
          (m) =>
            m.page === i &&
            (m.uid + " " + type(m) + " " + m.name).toLowerCase().includes(q),
        )
        .sort((a, b) => a.pos - b.pos);
      return items.length
        ? "<h3>" +
            String(i).padStart(2, "0") +
            " · " +
            esc(name || "Untitled") +
            "</h3>" +
            items
              .map((m) =>
                btn(
                  '<span class="dot" style="--tone:' +
                    tone(m) +
                    '"></span>' +
                    esc(label(m)) +
                    "<small>" +
                    (m.pos + 1) +
                    "</small>",
                  () => choose(m.uid),
                  m.uid === id ? "on" : "",
                ),
              )
              .join("")
        : "";
    })
    .join("");
}
$("filter").oninput = tree;
function add(pos) {
  leave();
  dialog(
    "<h2>Add to page " +
      page +
      '</h2><input id="query" type="search" placeholder="Search by type or category"><hr><div class="list" id="catalog"></div>',
  );
  function list() {
    $("catalog").innerHTML = D.filter(
      (d) =>
        !M.isEuro(d.id) &&
        (d.n + " " + d.c)
          .toLowerCase()
          .includes($("query").value.toLowerCase()),
    )
      .sort((a, b) => a.n.localeCompare(b.n))
      .map((d) =>
        btn(
          esc(d.n) +
            "<br><small>" +
            esc(d.c) +
            " · " +
            d.minB +
            "–" +
            d.maxB +
            " pads</small>",
          () => {
            let k = 1;
            while (s.modules.some((m) => m.uid === "m" + k)) k++;
            let m = M.newModule(
              { ...s, activePage: page, pages: [...s.pages] },
              d.id,
            );
            load(
              edit(s, [["module", "m" + k, d.n, page, pos ?? m.pos + 1, ""]]),
              "m" + k,
            );
          },
        ),
      )
      .join("");
  }
  $("query").oninput = list;
  list();
  $("query").focus();
}
$("add").onclick = () => guard(() => add());
function jack(m, b) {
  leave();
  let k = end(s, m.uid, b.pos);
  if (b.type.endsWith("_out")) {
    wire = wire === k ? "" : k;
    render();
  } else if (wire) {
    check(
      !s.conns.some((c) => ends(s, c).join(" ") === [wire, k].join(" ")),
      "Already connected",
    );
    change("wire", wire, k, 0);
  } else {
    choose(m.uid);
    $("param" + b.pos)?.focus();
  }
}
function inspector() {
  let m = selected();
  $("inspect").innerHTML =
    (wire
      ? '<div class="card">From ' +
        esc(wire) +
        "<p>Choose an input</p>" +
        btn("Cancel", () => {
          wire = "";
          render();
        }) +
        "</div>"
      : "") +
    (!m
      ? "<h2>Inspector</h2><p>Add a module to begin.</p>"
      : '<div class="row"><small>' +
        esc(id) +
        " / #" +
        m.type +
        '</small><span class="pill">P' +
        m.page +
        " · B" +
        (m.pos + 1) +
        "</span></div><h2>" +
        esc(type(m)) +
        "</h2>" +
        quickHelp(m) +
        "<p>" +
        esc(def(m).desc) +
        "</p><label>Name" +
        input(
          m.name,
          (x) => change("rename", id, x),
          "text",
          'maxlength="16" placeholder="Native label"',
        ) +
        "</label><label>Page" +
        select(
          s.pages.map((n, i) => [i, i + " " + n]),
          m.page,
          (v) => change("move", id, +v, m.pos + 1),
        ) +
        "</label><label>Start pad" +
        input(m.pos + 1, (x) => change("move", id, m.page, x), "number") +
        "</label>" +
        (M.paramList(m).length ? "<h3>Parameters · raw 0–65535</h3>" : "") +
        M.paramList(m)
          .map((b) => {
            let v = raw(m, b),
              set = (x) => change("set", id, b.name, x),
              display = M.displayText(
                m.type,
                b.name,
                v,
                m.options,
                m.version,
                M.viewOf(m, b.name),
              );
            return (
              btn("?", () => study(id, b.pos), "portHelp") +
              "<label>" +
              nice(
                display && display.includes("=")
                  ? display
                  : b.name + (display ? " · " + display : ""),
              ) +
              input(
                v,
                set,
                "number",
                'id="param' + b.pos + '" min="0" max="65535"',
              ) +
              "</label>" +
              input(
                v,
                set,
                "range",
                'min="0" max="65535" aria-label="' + esc(b.name) + '"',
              )
            );
          })
          .join("") +
        options(m) +
        "<h3>Ports · click out then in</h3>" +
        M.visible(m)
          .map((b) =>
            btn(
              (b.type.endsWith("_out") ? "↗ " : "↘ ") +
                nice(b.name) +
                " · " +
                b.type.split("_")[0],
              () => jack(m, b),
              "port " + b.type.split("_")[0],
            ),
          )
          .join("") +
        "<hr>" +
        btn(
          "Remove module",
          () => {
            if (confirm("Remove this module and all its wires?"))
              change("remove", id);
          },
          "danger",
        ));
}
function options(m) {
  return (
    (def(m).o.length ? "<h3>Options</h3>" : "") +
    def(m)
      .o.map(
        ([k, a], i) =>
          "<label>" +
          nice(k) +
          select(a, a[m.options[i]], (x) => change("option", m.uid, k, x)) +
          "</label>",
      )
      .join("")
  );
}
function level(c) {
  return input(
    db(c),
    (x) => change("wire", ...ends(s, c), x),
    "number",
    'step=".01" min="-100" max="12" title="Connection dB"',
  );
}
function domain(c) {
  return port(find(s, c.sm), c.sb).type.split("_")[0];
}
function graph() {
  let m = selected();
  if (!m)
    return (
      "<h1>Start a patch</h1><p>Add your first module, open a binary or choose an example.</p>" +
      btn("＋ Add module", () => add(), "dark")
    );
  function side(left) {
    let cs = s.conns.filter((c) => (left ? c.dm : c.sm) === id);
    return (
      '<div class="branch">' +
      cs
        .map((c) => {
          let a = find(s, left ? c.sm : c.dm),
            kind = domain(c);
          return (
            '<div class="node" data-side="' +
            (left ? "L" : "R") +
            '" data-domain="' +
            kind +
            '">' +
            btn(
              '<span class="dot" style="--tone:' +
                tone(a) +
                '"></span> ' +
                esc(label(a)) +
                "<br><small>" +
                a.uid +
                " · P" +
                a.page +
                "</small>",
              () => choose(a.uid),
            ) +
            '<div class="edge ' +
            kind +
            '">' +
            ends(s, c)
              .map((e) => nice(e.split(".")[1]))
              .join(" → ") +
            "<div>" +
            level(c) +
            " dB " +
            btn("?", () => study(id, left ? c.db : c.sb), "link") +
            " </div></div></div>"
          );
        })
        .join("") +
      (cs.length
        ? ""
        : "<small>" +
          (left ? "No incoming wires" : "No outgoing wires") +
          "</small>") +
      "</div>"
    );
  }
  return (
    '<div class="row"><h1>Signal flow</h1><div class="legend"><b class="audio">━━ Audio</b><b class="cv">┄┄ CV / logic</b></div></div><div class="tools"><small>One hop · click a neighbor to follow</small><span class="spacer"></span>' +
      btn("Learn this path", () => study()),
    btn("−", () => {
      zoom = Math.max(0.6, zoom - 0.1);
      render();
    }) +
      btn("+", () => {
        zoom = Math.min(1.8, zoom + 0.1);
        render();
      }) +
      btn("All wires →", () => go("Mappings")) +
      '</div><div class="flow" id="flow" style="zoom:' +
      zoom +
      '"><svg id="lines"></svg>' +
      side(true) +
      '<div></div><div class="node focus" id="center"><small>' +
      id +
      " · P" +
      m.page +
      " / B" +
      (m.pos + 1) +
      "</small><h2>" +
      esc(label(m)) +
      "</h2>" +
      M.visible(m)
        .map((b) =>
          btn((b.type.endsWith("_out") ? "↗ " : "↘ ") + nice(b.name), () =>
            jack(m, b),
          ),
        )
        .join("") +
      "</div><div></div>" +
      side(false) +
      "</div>"
  );
}
function draw() {
  let f = $("flow");
  if (!f) return;
  let r = f.getBoundingClientRect(),
    z = r.width / f.offsetWidth,
    t = $("center").getBoundingClientRect();
  $("lines").setAttribute("width", f.offsetWidth);
  $("lines").setAttribute("height", f.offsetHeight);
  $("lines").innerHTML = Array.from(f.querySelectorAll("[data-side]"))
    .map((n) => {
      let a = n.getBoundingClientRect(),
        l = n.dataset.side === "L",
        audio = n.dataset.domain === "audio",
        color = audio ? "#128f7e" : "#c47b24";
      let x = ((l ? a : t).right - r.left) / z,
        y = ((l ? a : t).top + (l ? a : t).height / 2 - r.top) / z,
        u = ((l ? t : a).left - r.left) / z,
        v = ((l ? t : a).top + (l ? t : a).height / 2 - r.top) / z,
        w = (x + u) / 2;
      return (
        '<path d="M' +
        x +
        " " +
        y +
        " C" +
        w +
        " " +
        y +
        " " +
        w +
        " " +
        v +
        " " +
        u +
        " " +
        v +
        '" fill="none" stroke="' +
        color +
        '" stroke-width="2" ' +
        (audio ? "" : 'stroke-dasharray="5 4"') +
        '/><path d="M' +
        u +
        " " +
        v +
        'l-8 -4v8Z" fill="' +
        color +
        '"/>'
      );
    })
    .join("");
}
window.addEventListener("resize", draw);
function signal(key = "", down = true, val = 0) {
  let r = sim.step(key, down, val);
  if ($("trace")) txt("trace", r.log.join("\n\n"));
  document
    .querySelectorAll("[data-key]")
    .forEach((el) =>
      el.classList.toggle("pressed", !!r.values.get(el.dataset.module)),
    );
}
function controls() {
  return (
    '<h3>Simulated controls</h3><div class="row">' +
    ["left", "middle", "right"]
      .map(
        (k) => '<button class="stomp" data-key="' + k + '">' + k + "</button>",
      )
      .join("") +
    "</div><p>Hold or tap. Events only drive matching modules.</p>"
  );
}
let held = new Map();
document.addEventListener("pointerdown", (e) => {
  let b = e.target.closest("[data-key]");
  if (!b) return;
  b.setPointerCapture(e.pointerId);
  held.set(e.pointerId, b.dataset.key);
  signal(b.dataset.key);
});
for (let ev of ["pointerup", "pointercancel"])
  document.addEventListener(ev, (e) => {
    if (held.has(e.pointerId)) {
      signal(held.get(e.pointerId), false);
      held.delete(e.pointerId);
    }
  });
function pedal() {
  let cells = M.occupancy(s, page);
  return (
    '<h1>Pedal</h1><div class="tools">' +
    select(
      s.pages.map((x, i) => [i, "P" + i + " · " + (x || "Untitled")]),
      page,
      (x) => {
        page = +x;
        render();
      },
    ) +
    btn("＋ Page", () => {
      let i = s.pages.length;
      change("page", i, "Page " + i);
      page = i;
      render();
    }) +
    btn("Rename", () => {
      let n = prompt("Page name", s.pages[page]);
      if (n !== null) {
        let i = page;
        change("page", i, n);
        page = i;
        render();
      }
    }) +
    (id
      ? btn(
          moving ? "Cancel move" : "Move " + id,
          () => {
            moving = !moving;
            render();
          },
          moving ? "on" : "",
        )
      : "") +
    "</div><p>" +
    (moving
      ? "Pick the first pad of the new position."
      : "Select a block or click a free pad to add. Click an output then an input to wire.") +
    '</p><div class="board">' +
    cells
      .map(([k], i) => {
        let m = k && find(s, k),
          b = m && M.visible(m)[i - m.pos];
        return (
          '<button class="pad ' +
          (k ? "lit " : "") +
          (k && id === k ? "active" : "") +
          '" style="--tone:' +
          (m ? tone(m) : "") +
          '" ' +
          act(() => {
            if (moving) change("move", id, page, i + 1);
            else if (!m) add(i + 1);
            else if (wire && b.type.endsWith("_in")) jack(m, b);
            else {
              choose(k);
              if (b.type.endsWith("_out")) jack(m, b);
              else $("param" + b.pos)?.focus();
            }
          }) +
          "><small>" +
          (i + 1) +
          (k ? " · " + k : "") +
          "</small>" +
          (m ? (b.type.endsWith("_out") ? "↗ " : "") + nice(b.name) : "＋") +
          "</button>"
        );
      })
      .join("") +
    "</div>" +
    controls() +
    btn("View event trace", () => go("Simulate"))
  );
}
function mappings() {
  let io = s.modules.filter((m) =>
    /^(midi |stompswitch|pushbutton|cport)/.test(type(m)),
  );
  let ports = s.modules.flatMap((m) =>
    M.visible(m).map((b) => [m.uid + "." + b.name, b.type]),
  );
  const menu = (dir) =>
    '<select id="' +
    dir +
    '">' +
    ports
      .filter((a) => a[1].endsWith("_" + dir))
      .map(
        ([k, t]) =>
          '<option value="' +
          esc(k) +
          '">' +
          esc(k) +
          " · " +
          t.split("_")[0] +
          "</option>",
      )
      .join("") +
    "</select>";
  return (
    '<h1>Mappings</h1><p>All wires · levels in dB. Select an endpoint to inspect its source or destination.</p><div class="tools">' +
    menu("out") +
    " → " +
    menu("in") +
    btn(
      "Connect",
      () => {
        let a = $("out").value,
          b = $("in").value;
        check(
          !s.conns.some((c) => ends(s, c).join(" ") === [a, b].join(" ")),
          "Already connected",
        );
        change("wire", a, b, 0);
      },
      "dark",
    ) +
    "</div><details " +
    (io.length <= 4 ? "open" : "") +
    "><summary>Control assignments · " +
    io.length +
    "</summary>" +
    io
      .map(
        (m) =>
          '<div class="card">' +
          btn(m.uid + " · " + esc(label(m)), () => choose(m.uid)) +
          options(m) +
          "</div>",
      )
      .join("") +
    "</details><h3>Routes · " +
    s.conns.length +
    "</h3>" +
    s.conns
      .map((c) => {
        let [a, b] = ends(s, c);
        return (
          '<div class="route">' +
          btn(
            esc(a),
            () => choose(c.sm),
            domain(c) + (id === c.sm ? " selected" : ""),
          ) +
          "→" +
          btn(
            esc(b),
            () => choose(c.dm),
            domain(c) + (id === c.dm ? " selected" : ""),
          ) +
          level(c) +
          btn("×", () => change("cut", a, b), "danger") +
          "</div>"
        );
      })
      .join("")
  );
}
function textView() {
  return (
    '<h1>Patch source</h1><p>Module ID, type, page, first pad, label. Set values are raw integers. Wire levels are dB. Reuse IDs to preserve native state.</p><div class="tools">' +
    btn(
      "Apply text",
      () => {
        let next = edit(s, $("source").value.split("\n"), true);
        if (
          next.modules.length < s.modules.length &&
          !confirm("Apply module deletions?")
        )
          return;
        draft = null;
        load(next, id);
      },
      "dark",
    ) +
    btn("Discard", () => {
      draft = null;
      render();
    }) +
    btn("Find selection", () => reveal()) +
    '<small id="dirty"></small></div><textarea id="source" spellcheck="false">' +
    esc(draft ?? source(s)) +
    "</textarea>"
  );
}
function reveal() {
  let a = $("source"),
    i = a.value.indexOf("module " + id + " ");
  if (i < 0) return;
  a.focus();
  a.setSelectionRange(
    i,
    a.value.indexOf("\n", i) < 0 ? a.value.length : a.value.indexOf("\n", i),
  );
  a.scrollTop = a.value.slice(0, i).split("\n").length * 21 - 80;
}
function simulation() {
  return (
    '<h1>Simulation</h1><div class="card">' +
    audioPanel() +
    "</div><h2>Control trace</h2><p>Event steps, no DSP. ? indicates an unsupported source or cycle. Values show contributions after connection gain. Try Foot and CC.</p>" +
    controls() +
    '<div class="tools">' +
    s.modules
      .filter((m) => type(m) === "pushbutton")
      .map(
        (m) =>
          '<button data-module="' +
          m.uid +
          '" data-key="' +
          m.uid +
          '">' +
          esc(label(m)) +
          "</button>",
      )
      .join("") +
    "</div>" +
    clockPanel() +
    '<div class="card">MIDI CC' +
    s.modules
      .filter((m) => type(m) === "midi cc in")
      .map(
        (m) =>
          "<label>" +
          esc(label(m)) +
          " · Ch " +
          opts(m).midi_channel +
          " · CC " +
          opts(m).controller +
          input(
            0,
            (v) =>
              signal(
                "cc/" + opts(m).midi_channel + "/" + opts(m).controller,
                true,
                v,
              ),
            "range",
            'min="0" max="127"',
          ) +
          "</label>",
      )
      .join("") +
    '</div><pre class="card" id="trace">' +
    esc(sim.log.join("\n\n") || "Waiting for an event…") +
    "</pre>"
  );
}
async function api(data) {
  check(location.protocol === "http:", "Launch Start.command to connect AI.");
  let r = await fetch("/model", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: show({ provider, ...data }),
  });
  check(r.ok, "Bridge error " + r.status);
  let j = await r.json();
  check(!j.error, j.error);
  return j;
}
async function request(list = false) {
  if (busy) return;
  let token = session;
  try {
    err = "";
    check(
      list || (model && question.trim()),
      "Connect, select a model and enter a request.",
    );
    let consent = false;
    if (!list && provider === "Gemini") {
      consent = confirm(
        "Send this patch text, catalogue, recent chat and trace to " +
          model +
          " via Google Gemini? API charges may apply.",
      );
      if (!consent) return;
    }
    busy = true;
    proposal = null;
    let base = rev,
      graph = s,
      q = question,
      intent = mode;
    if (tab === "Assistant") render();
    if (list) {
      models = await api({ action: "models" });
      model = models[0] || "";
      check(model, "No compatible models found.");
    } else {
      let prompt = promptFor(graph, id, events, intent, q, sim.log[0] || "");
      let r = await api({
        action: "chat",
        prompt,
        model,
        consent,
        schema: responseSchema,
      });
      if (token !== session) return;
      events.push({ user: q, answer: String(r.answer), revision: base });
      question = "";
      try {
        proposal = propose(graph, base, r, intent);
      } catch (e) {
        err = "Proposal blocked · " + e.message;
        events.at(-1).validation = err;
      }
    }
  } catch (e) {
    err = e.message;
  } finally {
    busy = false;
    if (tab === "Assistant") render();
  }
}
function assistant() {
  return (
    '<h1>Patch assistant</h1><p>Start.command runs the optional Python bridge. Connect to list models. Edit requests produce a reviewable diff. No automatic provider fallback.</p><div class="tools">' +
    select(["Ollama", "Gemini"], provider, (x) => {
      provider = x;
      model = "";
      models = [];
      err = "";
      render();
    }) +
    btn(busy ? "Working…" : "Connect", () => request(true)) +
    (models.length ? select(models, model, (x) => (model = x)) : "") +
    '</div><div class="tools">' +
    select(["Design", "Explain", "Edit"], mode, (x) => {
      mode = x;
    }) +
    '<span class="pill">r' +
    rev +
    " · " +
    esc(id || "blank") +
    "</span>" +
    btn("Clear chat", () => {
      session++;
      events = [];
      proposal = null;
      err = "";
      render();
    }) +
    '</div><textarea id="q" rows="4" placeholder="Explain the record path, or design a saxophone delay…">' +
    esc(question) +
    '</textarea><div class="tools">' +
    btn(busy ? "Waiting…" : "Send →", () => request(), "dark") +
    '<small>Includes graph, trace and recent dialogue</small></div><p class="error">' +
    esc(err) +
    "</p>" +
    (appliedLesson?.revision === rev
      ? explainEdit(appliedLesson.rows, true)
      : "") +
    (proposal
      ? '<div class="card"><b>Proposed change · r' +
        proposal.base +
        "</b>" +
        (proposal.base === rev
          ? explainEdit(describeEdit(s, proposal.next), false)
          : "<p>Outdated revision</p>") +
        "<pre>" +
        esc(proposal.diff) +
        "</pre><p>" +
        esc(proposal.warnings) +
        "</p>" +
        btn(
          "Apply revision",
          () => {
            let next = approved(proposal, rev);
            appliedLesson = { revision: rev + 1, rows: describeEdit(s, next) };
            proposal = null;
            load(next, id);
            info("Applied · revision " + rev);
          },
          "primary",
        ) +
        btn("Reject", () => {
          proposal = null;
          render();
        }) +
        "</div>"
      : "") +
    events
      .slice()
      .reverse()
      .map(
        (x) =>
          '<div class="card right">' +
          esc(x.user) +
          '</div><div class="card msg">' +
          (x.revision === rev ? linkedAnswer(x.answer) : esc(x.answer)) +
          "</div>",
      )
      .join("")
  );
}
const views = {
  Graph: graph,
  Learn: learn,
  Map: mapView,
  Pedal: pedal,
  Text: textView,
  Mappings: mappings,
  Simulate: simulation,
  Assistant: assistant,
};
function render() {
  pauseClock();
  beatNo = 0;
  callbacks = [];
  $("undo").disabled = !undo.length;
  $("redo").disabled = !redo.length;
  $("title").value = s.name;
  txt("rev", "r" + rev);
  txt("count", s.modules.length);
  $("tabs").innerHTML = Object.keys(views)
    .map((k) => btn(k, () => go(k), tab === k ? "on" : ""))
    .join("");
  tree();
  inspector();
  $("main").innerHTML = views[tab]();
  $("inspect").scrollTop = 0;
  $("main").scrollTop = 0;
  if (tab === "Graph") draw();
  if (tab === "Learn") bindLearn();
  if (tab === "Map") markRoute();
  for (let h of document.querySelectorAll("#center h2,#inspect h2")) {
    if (!selected()) continue;
    h.title = "Double-click to learn about this module";
    h.ondblclick = () => guard(() => study());
  }
  if (tab !== "Simulate") quiet();
  let active = $("tree").querySelector(".on");
  if (active && innerWidth > 900) {
    let box = active.parentElement.parentElement;
    let y =
      active.getBoundingClientRect().top - box.getBoundingClientRect().top;
    if (y < 0 || y > box.clientHeight - 40)
      box.scrollTop += y - box.clientHeight / 2;
  }
  if (tab === "Text") {
    let a = $("source");
    a.oninput = () => {
      draft = a.value;
      txt("dirty", "Unapplied changes");
    };
    a.onclick = () => {
      let k = a.value.slice(0, a.selectionStart).split("\n").at(-1),
        line = a.value.slice(a.selectionStart - k.length).split("\n")[0],
        v = line.trim().split(/\s+/)[1]?.replaceAll('"', "").split(".")[0];
      if (s.modules.some((m) => m.uid === v)) {
        id = v;
        page = selected().page;
        tree();
        inspector();
      }
    };
    reveal();
  }
  if (tab === "Assistant") {
    $("q").oninput = (e) => (question = e.target.value);
    document
      .querySelectorAll("#main select,#main button,#main textarea")
      .forEach((a) => (a.disabled = busy));
  }
  txt(
    "status",
    s.pages.length +
      " pages · " +
      s.conns.length +
      " wires · CPU est. " +
      M.cpuTotal(s).toFixed(1) +
      "% · " +
      validate(s).filter((x) => x.level === "warn").length +
      " warnings · Hardware untested",
  );
}
let beatNo = 0,
  pulseTimer = null;
function pauseClock() {
  clearInterval(pulseTimer);
  pulseTimer = null;
  if ($("run")) txt("run", "Run");
}
function beat() {
  if (!$("rhythm")) {
    pauseClock();
    return;
  }
  let [a, b] = $("rhythm").value.split(":").map(Number);
  signal("beat");
  signal("beat", false);
  txt(
    "markers",
    "Beat " + ++beatNo + " · boundaries " + boundary(beatNo, a, b),
  );
}
function toggleClock() {
  if (pulseTimer) {
    pauseClock();
    return;
  }
  let bpm = num(+$("tempo").value, 30, 240);
  beat();
  pulseTimer = setInterval(beat, 60000 / bpm);
  txt("run", "Pause");
}
function clockPanel() {
  return (
    '<h3>Quarter-note clock</h3><div class="tools">BPM <input id="tempo" type="number" value="120" min="30" max="240" ' +
    act(pauseClock, "change") +
    '><select id="rhythm" ' +
    act(() => {
      beatNo = 0;
      txt("markers", "Ready");
    }, "change") +
    '><option>3:4</option><option>5:7</option></select><button id="run" ' +
    act(toggleClock) +
    ">Run</button>" +
    btn("Beat", beat) +
    btn("Step", () => signal()) +
    btn("Reset", () => {
      beatNo = 0;
      sim = simulator(s);
      render();
    }) +
    '</div><p id="markers">Ready</p><p>Phrase markers A/B are a timing probe only. Beats drive default MIDI Clock In modules. No MIDI transmission or loop quantization.</p>'
  );
}

render();
