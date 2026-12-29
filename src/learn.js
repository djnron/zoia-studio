let lesson = { index: -1, step: 0, port: null },
  library = [],
  lessonRev = -1,
  trail = [];
function resetLearn() {
  lesson = { index: -1, step: 0, port: null };
  trail = [];
  lessonRev = -1;
}
function remember() {
  if (tab === "Learn") {
    trail.push({ id, ...lesson });
    if (trail.length > 40) trail.shift();
  }
}
function study(k = id, pos = null, index = -1, step = 0) {
  leave();
  if (lessonRev !== rev) {
    library = tours(s);
    lessonRev = rev;
    trail = [];
  } else remember();
  lesson = { index, step, port: pos };
  wire = "";
  moving = false;
  id = k;
  page = selected()?.page ?? 0;
  tab = "Learn";
  $("modal").close();
  render();
}
function walk(i, step) {
  let route = library[i],
    k = route.ids[step];
  study(k, step === 0 ? route.edges[0].sb : route.edges[step - 1].db, i, step);
}
function backLesson() {
  let last = trail.pop();
  id = last.id;
  lesson = last;
  page = selected().page;
  render();
}
function tutor(q, intent = "Explain") {
  leave();
  check(!busy, "A model request is already in progress.");
  if (
    question.trim() &&
    question !== q &&
    !confirm("Replace the unsent question?")
  )
    return;
  mode = intent;
  question = q;
  go("Assistant");
  $("q").focus();
}
function quickHelp(m) {
  return (
    '<div class="quick">' +
    btn("◎ Learn this module", () => study(m.uid), "dark") +
    btn(
      "Ask AI",
      () =>
        tutor(
          "Teach me how " +
            m.uid +
            " works here. Separate what it does in general from what the patch wiring proves. Give me one test I can do.",
        ),
      "tutor",
    ) +
    "</div>"
  );
}
function lessonTitle(t) {
  return (
    t.category + " · " + t.name + "  (" + t.ids[0] + " → " + t.ids.at(-1) + ")"
  );
}
function routeUI() {
  let t = library[lesson.index],
    j = lesson.step;
  let headline =
    '<div class="row"><h1>Learn</h1><div class="tools">' +
    (trail.length ? btn("← Back", backLesson) : "") +
    btn("Open graph", () => go("Graph")) +
    "</div></div>";
  if (!library.length)
    return headline + "<p>Add a cable to explore a signal path.</p>";
  let chooseTour = select(
    [
      [-1, "Explore the selected module"],
      ...library.map((t, i) => [i, i + 1 + ". " + lessonTitle(t)]),
    ],
    lesson.index,
    (x) => (+x < 0 ? study() : walk(+x, 0)),
  );
  if (!t) {
    let starters = ["Audio", "Control", "Feedback"].map((category) =>
      category === "Control"
        ? library.findIndex(
            (t) =>
              t.category === "Control" &&
              ["stompswitch", "midi cc in", "pushbutton"].includes(
                type(find(s, t.ids[0])),
              ),
          )
        : library.findIndex((t) => t.category === category),
    );
    if (starters[1] < 0)
      starters[1] = library.findIndex((t) => t.category === "Control");
    return (
      headline +
      '<div class="tour"><small>GUIDED PATHS  /  ' +
      esc(s.name) +
      '</small><div class="tracks">' +
      starters
        .filter((i) => i >= 0)
        .map((i) => {
          let t = library[i],
            c = t.edges.at(-1);
          return btn(
            "<small>" +
              t.category +
              " · " +
              t.edges.length +
              " hops</small><br>" +
              esc(label(find(s, t.ids[0]))) +
              " → " +
              esc(label(find(s, c.dm))) +
              (t.category === "Control"
                ? " · " + nice(port(find(s, c.dm), c.db).name)
                : ""),
            () => walk(i, 0),
            t.category,
          );
        })
        .join("") +
      "</div>" +
      chooseTour +
      "</div>"
    );
  }
  let c = t.edges[Math.max(0, j - 1)];
  return (
    headline +
    '<div class="tour">' +
    chooseTour +
    '<div class="rail">' +
    t.ids
      .map((k, i) => {
        let m = find(s, k);
        return (
          (i ? '<span class="' + domain(t.edges[i - 1]) + '">→</span>' : "") +
          btn(
            "<small>" + k + " · P" + m.page + "</small><br>" + esc(label(m)),
            () => walk(lesson.index, i),
            "stop " + (i === j ? "here" : ""),
          )
        );
      })
      .join("") +
    '</div><div class="row">' +
    (j
      ? btn("← Previous", () => walk(lesson.index, j - 1))
      : "<small>Start</small>") +
    "<b>" +
    (j + 1) +
    " / " +
    t.ids.length +
    "</b>" +
    (j < t.edges.length
      ? btn("Next →", () => walk(lesson.index, j + 1), "dark")
      : btn("Finish", () => study())) +
    '</div><p class="hop">' +
    esc(ends(s, c).join(" → ")) +
    " · " +
    db(c) +
    " dB</p>" +
    btn("Highlight on map", () => go("Map")) +
    "<p>" +
    (t.category === "Feedback"
      ? "This path returns to the same module. Inspect its level before increasing gain."
      : "One route through the graph. A cable shows a connection, not the internal behavior or timing of a module.") +
    "</p></div>"
  );
}
function portBadge(b) {
  return (
    '<span class="' +
    b.domain +
    '">' +
    (b.output ? "↗" : "↘") +
    " " +
    (b.domain === "cv" ? "CV" : "Audio") +
    "</span>"
  );
}
function padMap(m, ports, pick) {
  return (
    '<div class="mini" aria-label="Physical pad locations">' +
    Array.from({ length: 40 }, (_, i) => {
      let b = ports.find((b) => b.pad === i + 1);
      return b
        ? '<button title="' +
            esc(b.name) +
            '" class="' +
            (pick === b ? "chosen" : b.domain) +
            '" ' +
            act(() => portSelect(b.pos)) +
            ">" +
            (i + 1) +
            "</button>"
        : "<span></span>";
    }).join("") +
    "</div>"
  );
}
function portSelect(pos) {
  let y = $("main").scrollTop;
  lesson.port = pos;
  lesson.trial = undefined;
  render();
  $("main").scrollTop = y;
}
function probe(m, b) {
  let source = b.output ? "feeds" : "receives from";
  let list = b.cables
    .map((c) => {
      let other = find(s, b.output ? c.dm : c.sm),
        k = b.output ? c.db : c.sb,
        otherPort = port(other, k);
      let path = library.findIndex(
        (t) => t.edges.includes(c) && t.category !== "Cable",
      );
      return (
        '<div class="cable"><div class="row">' +
        btn(
          esc(label(other)) +
            " · " +
            other.uid +
            "<br><small>" +
            nice(otherPort.name) +
            "</small>",
          () => study(other.uid, k),
          "neighbor",
        ) +
        '<span class="pill">' +
        db(c) +
        " dB</span>" +
        (path >= 0 ? btn("Trace →", () => walk(path, 0)) : "") +
        "</div><p>" +
        esc(M.blockHelp(other.type, otherPort.name) || "") +
        "</p></div>"
      );
    })
    .join("");
  let hint = b.output
    ? "This output has no outgoing cable."
    : b.param
      ? "No cable drives this input. Check the saved value and any starred mapping."
      : "There is no incoming cable at this port.";
  return (
    '<div class="probe"><div class="row">' +
    portBadge(b) +
    "<small>Page " +
    m.page +
    " · Pad " +
    b.pad +
    "</small></div><h2>" +
    nice(b.name) +
    "</h2><p>" +
    esc(b.help || "No additional catalogue note.") +
    "</p>" +
    (b.param
      ? "<p>Saved · <b>" +
        esc(reading(m, b, raw(m, b))) +
        "</b> <small>raw " +
        raw(m, b) +
        "</small></p>"
      : "") +
    (list
      ? "<h3>" + source + " · " + b.cables.length + "</h3>" + list
      : '<p class="hint">' + hint + "</p>") +
    (b.cables.length > 1
      ? "<p>" +
        (b.output
          ? "Changing this source can affect every branch. Edit one cable to isolate a destination."
          : "Several sources reach this input. Check each cable gain and the saved setting before interpreting the result.") +
        "</p>"
      : "") +
    btn("Ask about this port ↗", () =>
      tutor(
        "Explain " +
          m.uid +
          "." +
          b.name +
          " on page " +
          m.page +
          ", pad " +
          b.pad +
          ". Trace its real cables, separate saved bias from modulation, and propose a listening or control test. Do not change the patch.",
      ),
    ) +
    "</div>"
  );
}
function trialIndex(b) {
  let route = routeActive();
  let j = route
    ? b.cables.indexOf(route.edges[Math.max(0, lesson.step - 1)])
    : -1;
  return lesson.trial ?? (j >= 0 ? j : 0);
}
function experiment(m, b) {
  let c = b.cables[trialIndex(b)];
  let choices = b.cables.map((c, i) => [i, ends(s, c).join(" → ")]);
  if (b.param) choices.push([-1, "Saved parameter · " + b.name]);
  let chooser =
    choices.length > 1
      ? select(choices, trialIndex(b), (x) => {
          let y = $("main").scrollTop;
          lesson.trial = +x;
          render();
          $("main").scrollTop = y;
        })
      : "";
  if (!c && !b.param) return "";
  let isGain = !!c,
    initial = isGain ? db(c) : raw(m, b);
  let title = isGain ? ends(s, c).join(" → ") : m.uid + "." + b.name;
  let command = (v) =>
    isGain ? ["wire", ...ends(s, c), v] : ["set", id, b.name, v];
  return (
    '<div class="experiment"><small>TRY IT  /  LOCAL PREVIEW</small><h2>' +
    (isGain ? "How much gets through?" : "Explore this parameter") +
    "</h2><p>" +
    (chooser || esc(title)) +
    '</p><div class="compare"><div><small>Saved</small><b id="oldReading"></b><div><i id="oldBar"></i></div></div><div><small>Trial</small><b id="newReading"></b><div><i id="newBar"></i></div></div></div><input id="trial" type="range" aria-label="Trial value" min="' +
    (isGain ? -100 : 0) +
    '" max="' +
    (isGain ? 12 : 65535) +
    '" step="' +
    (isGain ? 0.01 : 1) +
    '" value="' +
    initial +
    '"><div class="tools">' +
    (isGain
      ? [-20, -6, 0]
          .map((v) =>
            btn(v + " dB", () => {
              $("trial").value = v;
              updateTrial();
            }),
          )
          .join("")
      : "") +
    btn("Reset trial", () => {
      $("trial").value = initial;
      updateTrial();
    }) +
    '<span class="spacer"></span>' +
    btn(
      "Apply trial",
      () => {
        let v = +$("trial").value;
        check(v !== initial, "Move the trial slider first.");
        change(...command(v));
        info("Applied to the patch. Undo restores the previous setting.");
      },
      "dark",
    ) +
    "</div><p>" +
    (isGain
      ? "Bars show cable amplitude for a unit input. −6 dB passes about half, −20 dB one tenth. This is not a loudness or live signal meter."
      : "Bars show the stored range. Musical units may be nonlinear.") +
    " Only Apply trial edits the patch. Leaving this view discards the trial.</p></div>"
  );
}
function updateTrial() {
  if (!$("trial")) return;
  let m = selected(),
    b = lessonPorts(s, m).find((b) => b.pos === lesson.port),
    c = b.cables[trialIndex(b)];
  for (let [prefix, v] of [
    ["old", c ? db(c) : raw(m, b)],
    ["new", +$("trial").value],
  ]) {
    let n = c ? 10 ** (v / 20) : v / 65535;
    txt(
      prefix + "Reading",
      c ? v + " dB · ×" + Number(n.toFixed(5)) : reading(m, b, v) + " · " + v,
    );
    $(prefix + "Bar").style.width = (100 * n) / (c ? 10 ** 0.6 : 1) + "%";
  }
}
function quiz(m, b) {
  if (!b.cables.length) return "";
  let answers = [...new Set(b.cables.map((c) => (b.output ? c.dm : c.sm)))];
  let others = s.modules
    .filter(
      (a) =>
        !answers.includes(a.uid) &&
        a.uid !== id &&
        M.visible(a).some(
          (p) => p.type === b.domain + (b.output ? "_in" : "_out"),
        ),
    )
    .slice(0, 2);
  if (!others.length) return "";
  let choices = [answers[0], ...others.map((a) => a.uid)].sort((a, b) =>
    a.localeCompare(b),
  );
  return (
    '<details class="card"><summary>Test yourself</summary><h2>Which module ' +
    (b.output ? "receives a wire from" : "directly drives") +
    " " +
    id +
    "." +
    nice(b.name) +
    '?</h2><div class="tools">' +
    choices
      .map((k) =>
        btn(esc(label(find(s, k))) + " · " + k, () =>
          txt(
            "result",
            answers.includes(k)
              ? "Yes. " +
                  ends(s, b.cables[0]).join(" → ") +
                  ". " +
                  (b.help || "")
              : "Try again. Look for a direct " +
                  b.domain.toUpperCase() +
                  " connection on pad " +
                  b.pad +
                  ".",
          ),
        ),
      )
      .join("") +
    '</div><p id="result" role="status"></p></details>'
  );
}
function learn() {
  if (
    lessonRev === rev &&
    library[lesson.index] &&
    library[lesson.index].ids[lesson.step] !== id
  )
    lesson = { index: -1, step: 0, port: null };
  if (lessonRev !== rev) {
    library = tours(s);
    lessonRev = rev;
    lesson = { index: -1, step: 0, port: null };
    trail = [];
  }
  let m = selected();
  if (!m)
    return (
      "<h1>Learn</h1><p>Open a patch or add a module. You can explore an isolated module before you wire it.</p>" +
      btn("Add module", () => add())
    );
  let ports = lessonPorts(s, m),
    pick =
      ports.find((b) => b.pos === lesson.port) ||
      ports.find((b) => b.cables.length && b.domain === "cv") ||
      ports[0];
  lesson.port = pick?.pos;
  let op = def(m)
    .o.map(
      ([k, a], i) =>
        "<details><summary>" +
        nice(k) +
        " · " +
        esc(a[m.options[i]]) +
        "</summary><p>" +
        esc(M.optHelp(m.type, i) || "No catalogue note available.") +
        "</p></details>",
    )
    .join("");
  return (
    routeUI() +
    '<section class="lesson"><div class="intro"><small>' +
    id +
    " · " +
    esc(type(m)) +
    " · P" +
    m.page +
    "</small><h1>" +
    esc(label(m)) +
    "</h1><p>" +
    esc(concept(m)) +
    '</p><div class="tools">' +
    btn("Show pads", () => go("Pedal")) +
    btn("Show source", () => go("Text")) +
    btn("Teach me with AI ↗", () =>
      tutor(
        "Walk me through " +
          id +
          " in plain language. Explain one upstream cause and downstream consequence using exact IDs. Ask me to predict one change before telling me the answer.",
      ),
    ) +
    "</div></div>" +
    inContext(m, ports) +
    (pick
      ? '<div class="learnGrid"><div class="portlist"><h3>Choose a pad or port</h3>' +
        padMap(m, ports, pick) +
        ports
          .map((b) =>
            btn(
              "<small>" +
                b.pad +
                "</small> " +
                nice(b.name) +
                " <span>" +
                b.cables.length +
                "</span>",
              () => portSelect(b.pos),
              "pick " + b.domain + (b === pick ? " current" : ""),
            ),
          )
          .join("") +
        "</div>" +
        probe(m, pick) +
        "</div>"
      : "<p>No visible pads in this configuration.</p>") +
    "</section>" +
    eventLab(m) +
    (pick ? experiment(m, pick) + quiz(m, pick) : "") +
    (op
      ? '<div class="card settings"><h2>Why these options matter</h2>' +
        op +
        "</div>"
      : "") +
    "<p>Source · bundled module catalogue and current patch revision " +
    rev +
    ". Verify behavior on your firmware.</p>"
  );
}
function bindLearn() {
  if ($("trial")) {
    $("trial").oninput = updateTrial;
    updateTrial();
  }
  let n = document.querySelector(".rail .here");
  if (n)
    n.parentNode.scrollLeft =
      n.offsetLeft - n.parentNode.offsetWidth / 2 + n.offsetWidth / 2;
}
function linkedAnswer(text) {
  return text
    .split(/(\b[A-Za-z][\w-]{0,30}(?:\.[A-Za-z0-9_]+)?\b)/g)
    .map((x) => {
      let [k, p] = x.split("."),
        m = s.modules.find((m) => m.uid === k);
      if (!m) return esc(x);
      let b = p && M.visible(m).find((b) => b.name === p);
      if (p && !b) return esc(x);
      return btn(esc(x), () => study(k, b?.pos), "ref");
    })
    .join("");
}
document.addEventListener("keydown", (e) => {
  if (
    e.key === "?" &&
    !$("modal").open &&
    !e.target.closest("input,textarea,select")
  ) {
    e.preventDefault();
    guard(() => study());
  }
});
function eventLab(m) {
  let d = controlDemo(m);
  if (!d) return "";
  function wave(values) {
    let points = values
      .map((v, i) => "H" + i * 40 + " V" + (v ? 7 : 35) + " H" + (i + 1) * 40)
      .join(" ");
    return (
      '<svg aria-label="' +
      values.join(" ") +
      '" role="img" viewBox="0 0 320 44" width="100%">' +
      values
        .map(
          (v, i) =>
            '<rect x="' +
            i * 40 +
            '" y="0" width="39" height="44" fill="' +
            (v ? "#e0f2e9" : "#f1f4ef") +
            '"/><text x="' +
            (i * 40 + 17) +
            '" y="26" font-size="12">' +
            v +
            "</text>",
        )
        .join("") +
      '<path d="M0 ' +
      (values[0] ? 7 : 35) +
      " " +
      points +
      '" stroke="#087968" fill="none" stroke-width="2.7"/></svg>'
    );
  }
  function answer(v) {
    txt(
      "prediction",
      (v === d.out[3] ? "Correct. " : "The output is " + d.out[3] + ". ") +
        d.why,
    );
    $("revealWave").hidden = false;
  }
  return (
    '<section class="card lab"><small>ISOLATED EXERCISE  /  8 EVENTS</small><h2>What happens on the first release?</h2><p>Read left to right. The test signal falls from 1 to 0 at event 4. Predict the output there.</p><b>' +
    nice(d.drive) +
    "</b>" +
    wave(d.input) +
    '<div class="tools">' +
    btn("Low · 0", () => answer(0)) +
    btn("High · 1", () => answer(1)) +
    '</div><div id="revealWave" hidden><b>Output</b>' +
    wave(d.out) +
    '<p id="prediction" role="status"></p></div><small>Isolated simulation with this module’s options and synthetic input. External wires are disconnected for the exercise.</small></section>'
  );
}
function inContext(m, ports) {
  let sources = ports.filter((b) => !b.output && b.cables.length),
    destinations = ports.filter((b) => b.output && b.cables.length);
  let lines = [];
  for (let [group, text] of [
    [sources, "gets its signal from"],
    [destinations, "sends to"],
  ]) {
    for (let b of group) {
      let ids = [...new Set(b.cables.map((c) => (b.output ? c.dm : c.sm)))];
      lines.push(
        "<div><b>" +
          nice(b.name) +
          "</b> " +
          text +
          " " +
          ids
            .map((k) =>
              btn(esc(label(find(s, k))) + " · " + k, () => study(k), "ref"),
            )
            .join(" ") +
          "</div>",
      );
    }
  }
  return (
    '<details class="local" open><summary>In this patch</summary>' +
    (lines.join("") || "There are no cables on this module yet.") +
    "</details>"
  );
}
function routeActive() {
  return lessonRev === rev ? library[lesson.index] : null;
}
function markRoute() {
  let t = routeActive();
  if (!t) return;
  let nodes = document.querySelectorAll(".mapnode"),
    lines = document.querySelectorAll(".mapline");
  nodes.forEach((n, i) => {
    if (!t.ids.includes(s.modules[i].uid)) n.style.opacity = 0.24;
  });
  lines.forEach((n, i) => {
    if (!t.edges.includes(s.conns[i])) n.style.opacity = 0.11;
    else n.querySelectorAll("path")[1].setAttribute("stroke-width", "5");
  });
}
let appliedLesson = null;
function explainEdit(rows, applied) {
  if (!rows?.length) return "";
  return (
    '<div class="card changes"><h2>' +
    (applied ? "Learn from this edit" : "What would change") +
    "</h2>" +
    rows
      .map(
        (r) =>
          "<p>" +
          esc(r.text) +
          " " +
          (applied && r.id
            ? btn("Explore " + r.id, () => study(r.id, r.pos), "ref")
            : "") +
          "</p>",
      )
      .join("") +
    (applied
      ? btn("Ask why this works", () =>
          tutor(
            "Teach me the change I just applied. Compare before and after, then give me a way to check it: " +
              rows
                .map((r) => r.text)
                .join(" ")
                .slice(0, 1700),
          ),
        )
      : "") +
    "</div>"
  );
}
