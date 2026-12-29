// Pure graph inspection. Route candidates describe connectivity, not DSP behavior.
function lessonPorts(g, m) {
  return M.visible(m).map((b, i) => {
    let output = b.type.endsWith("_out"),
      domain = b.type.split("_")[0];
    let cables = g.conns.filter((c) =>
      output
        ? c.sm === m.uid && c.sb === b.pos
        : c.dm === m.uid && c.db === b.pos,
    );
    return {
      ...b,
      output,
      domain,
      pad: m.pos + 1 + i,
      help: M.blockHelp(m.type, b.name) || "",
      cables,
    };
  });
}
function reading(m, b, v) {
  return (
    M.displayText(
      m.type,
      b.name,
      v,
      m.options,
      m.version,
      M.viewOf(m, b.name),
    ) || String(v)
  );
}
function guideData(g, m) {
  return {
    id: m.uid,
    name: label(m),
    type: type(m),
    page: m.page,
    role: def(m).desc,
    ports: lessonPorts(g, m).map((b) => ({
      port: b.name,
      kind: b.type,
      pad: b.pad,
      help: b.help,
      saved: b.param ? [raw(m, b), reading(m, b, raw(m, b))] : undefined,
      routes: b.cables.map((c) => [...ends(g, c), db(c)]),
    })),
    options: def(m).o.map(([k, a], i) => [
      k,
      a[m.options[i]],
      M.optHelp(m.type, i),
    ]),
  };
}
function tours(g) {
  const by = new Map(g.modules.map((m) => [m.uid, m])),
    out = new Map(),
    incoming = new Set(),
    paths = [],
    used = new Set();
  const key = (id, k) => id + "/" + k;
  const kind = (c) => port(by.get(c.sm), c.sb).type.split("_")[0];
  for (let c of g.conns) {
    let k = key(c.sm, kind(c));
    if (!out.has(k)) out.set(k, []);
    out.get(k).push(c);
    incoming.add(key(c.dm, kind(c)));
  }
  function storePath(edges, category) {
    if (!edges.length) return;
    let ids = [edges[0].sm, ...edges.map((c) => c.dm)];
    let last = edges.at(-1),
      target = by.get(last.dm);
    let name =
      category === "Feedback"
        ? "Return to " + label(target)
        : kind(last) === "cv"
          ? "Control " +
            label(target) +
            " · " +
            port(target, last.db).name.replaceAll("_", " ")
          : "Follow " + label(by.get(ids[0])) + " to " + label(target);
    paths.push({ name, category, edges, ids });
    edges.forEach((c) => used.add(c));
  }
  for (let domain of ["audio", "cv"]) {
    let starts = g.modules.filter(
      (m) => out.has(key(m.uid, domain)) && !incoming.has(key(m.uid, domain)),
    );
    for (let start of starts) {
      let queue = [[start.uid, []]],
        seen = new Set([start.uid]);
      for (let [uid, path] of queue) {
        let next = out.get(key(uid, domain)) || [];
        if (!next.length)
          storePath(path, domain === "audio" ? "Audio" : "Control");
        for (let c of next) {
          let nextPath = [...path, c],
            target = by.get(c.dm);
          if (
            domain === "cv" &&
            M.visible(target).some((b) => b.type.startsWith("audio"))
          ) {
            storePath(nextPath, "Control");
            if (!out.has(key(c.dm, domain))) continue;
          }
          if (!seen.has(c.dm)) {
            seen.add(c.dm);
            queue.push([c.dm, nextPath]);
          }
        }
      }
    }
    // Detect back edges independently of the shortest route traversal.
    let visited = new Set(),
      stack = new Map();
    function visit(id, path) {
      if (visited.has(id)) return;
      visited.add(id);
      stack.set(id, path.length);
      for (let c of out.get(key(id, domain)) || []) {
        if (stack.has(c.dm))
          storePath([...path.slice(stack.get(c.dm)), c], "Feedback");
        else visit(c.dm, [...path, c]);
      }
      stack.delete(id);
    }
    for (let m of g.modules) visit(m.uid, []);
  }
  for (let c of g.conns) if (!used.has(c)) storePath([c], "Cable");
  return paths;
}
function concept(m) {
  return (
    new Map([
      [
        "stompswitch",
        "Think of this as a control source. Follow its cable to find out what your foot actually changes. " +
          (opts(m).action === "latching"
            ? "Latching remembers the change after you lift your foot."
            : "Momentary follows the press and release."),
      ],
      [
        "looper",
        "There are two stories here. Audio In determines what gets captured. Record determines when. Compare those two inputs before changing playback speed.",
      ],
      [
        "cv flip flop",
        "A pulse is brief. A flip-flop remembers it by switching between low and high on successive rising events. Follow its output to see what stays on.",
      ],
      [
        "slew limiter",
        "A switch can jump instantly. Slew rounds that jump into a ramp. On a volume control this can turn an abrupt mute into a fade.",
      ],
      [
        "comparator",
        "Picture a threshold. When the positive input exceeds the negative input the output goes high. Check both the saved threshold and any control wires.",
      ],
      [
        "vca",
        "The audio passes through this gain stage. Level control changes how much gets through. A connected audio cable alone cannot tell you whether the result will be audible.",
      ],
      [
        "plate reverb",
        "Mix sets the balance of direct and reverberant sound. Decay sets the length of the tail. Try changing one while leaving the other alone.",
      ],
      [
        "lfo",
        "This oscillator makes a repeating control signal. Its rate sets the pace. The outgoing cable level scales how much movement reaches the destination.",
      ],
      [
        "random",
        "Find the trigger to understand when a new value is chosen. Then follow each outgoing cable to see which parameters share that movement.",
      ],
      [
        "value",
        "One adjustable source can feed many controls. Compare the outgoing cable levels to find which destinations get more of that value.",
      ],
      [
        "trigger",
        "A rising change creates a brief pulse. A held high level and a stream of repeated triggers behave differently.",
      ],
      [
        "midi cc in",
        "Follow the selected controller number and channel into the graph. The output range and outgoing connection strengths shape its effect.",
      ],
      [
        "midi cc out",
        "Follow the control input back to its source. This module turns control changes into messages for an external MIDI destination.",
      ],
      [
        "inverter",
        "This changes audio polarity. Look for a parallel branch carrying the original signal. When the two meet, their timing and levels determine how they combine.",
      ],
      [
        "audio input",
        "This is where external sound enters the patch. Follow the connected channel to see what gets a copy of the original performance.",
      ],
      [
        "audio output",
        "Work backwards from each input to see what reaches that side of the stereo field. More than one cable can feed a single input.",
      ],
    ]).get(type(m)) ||
    def(m).desc ||
    "Inspect each connected input and output to learn how this module participates in the patch."
  );
}
function teachContext(g, k) {
  let m = g.modules.find((m) => m.uid === k);
  if (!m) return "No module selected.";
  let paths = tours(g)
    .filter((t) => t.ids.includes(k))
    .slice(0, 5);
  return show({
    selected: guideData(g, m),
    examples: paths.map((t) => [t.category, t.edges.map((c) => ends(g, c))]),
  });
}
// Isolated teaching rig. No wiring or values from the source are mutated.
function controlDemo(m) {
  let t = type(m),
    button = ["stompswitch", "pushbutton"].includes(t);
  if (!button && !["trigger", "cv flip flop", "comparator"].includes(t))
    return null;
  let target = clone(m),
    rig = { modules: [target], conns: [] },
    drive = t === "comparator" ? "cv_positive_input" : "cv_input";
  let input = [0, 1, 1, 0, 0, 1, 1, 0],
    out = [],
    runner = simulator(rig);
  for (let value of input) {
    if (!button) target.params[drive] = value * 65535;
    let key = button ? opts(m).stompswitch || m.uid : "";
    out.push(runner.step(key, !!value).values.get(m.uid));
  }
  return {
    input,
    out,
    drive: button ? "Press" : drive,
    why: button
      ? opts(m).action === "latching"
        ? "Each new press flips the state. Releasing the button leaves it there."
        : "The level follows the button. Check the Normally option for its polarity."
      : t === "trigger"
        ? "Only the rising edge produces a pulse. A sustained high does not repeat it."
        : t === "comparator"
          ? "The output is high when the test input exceeds the saved negative input."
          : "Each rising edge flips the stored state. The first release leaves it high and the second rise brings it low.",
  };
}
function describeEdit(before, after) {
  let rows = [];
  for (let m of after.modules) {
    let old = before.modules.find((x) => x.uid === m.uid),
      name = m.uid + " · " + label(m);
    if (!old || old.type !== m.type) {
      rows.push({
        id: m.uid,
        text:
          "Added " +
          name +
          " on page " +
          m.page +
          ", pad " +
          (m.pos + 1) +
          ". " +
          concept(m),
      });
      continue;
    }
    if (m.page !== old.page || m.pos !== old.pos || old.name !== m.name)
      rows.push({
        id: m.uid,
        text: name + " is now on page " + m.page + ", pad " + (m.pos + 1) + ".",
      });
    def(m).o.forEach(([k, a], i) => {
      if (old.options[i] !== m.options[i])
        rows.push({
          id: m.uid,
          text:
            name +
            " · " +
            k +
            " changed from " +
            a[old.options[i]] +
            " to " +
            a[m.options[i]] +
            ". " +
            (M.optHelp(m.type, i) || ""),
        });
    });
    for (let b of M.paramList(m)) {
      if (
        !M.paramList(old).some((p) => p.name === b.name) ||
        raw(old, b) === raw(m, b)
      )
        continue;
      let r = (x) => reading(x, b, raw(x, b)) + " (raw " + raw(x, b) + ")";
      rows.push({
        id: m.uid,
        pos: b.pos,
        text:
          name +
          " · " +
          b.name +
          " changed from " +
          r(old) +
          " to " +
          r(m) +
          ". " +
          (M.blockHelp(m.type, b.name) || ""),
      });
    }
  }
  for (let m of before.modules)
    if (!after.modules.some((x) => x.uid === m.uid))
      rows.push({ text: "Removed " + m.uid + " · " + label(m) });
  let index = (g) => new Map(g.conns.map((c) => [ends(g, c).join(" → "), c])),
    a = index(before),
    b = index(after);
  for (let [k, c] of b) {
    let old = a.get(k);
    if (old?.st === c.st) continue;
    let text = old
      ? "Level changed on " + k + " from " + db(old) + " to " + db(c) + " dB."
      : "Connected " + k + " at " + db(c) + " dB.";
    rows.push({
      id: c.dm,
      pos: c.db,
      text:
        text +
        " " +
        (M.blockHelp(
          find(after, c.dm).type,
          port(find(after, c.dm), c.db).name,
        ) || ""),
    });
  }
  for (let [k, c] of a)
    if (!b.has(k))
      rows.push({
        id: after.modules.some((m) => m.uid === c.dm) ? c.dm : null,
        text: "Disconnected " + k + ".",
      });
  return rows;
}
