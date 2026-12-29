// Event-step simulator. Unsupported sources propagate unknown values.
function simulator(s) {
  let tick = 0,
    held = new Set(),
    cc = new Map(),
    memory = new Map(),
    prev = new Map(),
    log = [];
  function step(key = "", down = true, value = 0) {
    tick++;
    if (key.startsWith("cc/")) cc.set(key, value / 127);
    else if (key) down ? held.add(key) : held.delete(key);
    let values = new Map(),
      visiting = new Set(),
      lines = [];
    function read(m) {
      let id = m.uid,
        t = type(m),
        o = opts(m);
      if (values.has(id)) return values.get(id);
      if (visiting.has(id)) return NaN;
      visiting.add(id);
      function input(name) {
        let b = port(m, name),
          v = b.param ? raw(m, b) / 65535 : 0;
        for (let c of s.conns.filter((c) => c.dm === id && c.db === b.pos)) {
          let z = read(find(s, c.sm)) * 10 ** (db(c) / 20);
          lines.push(ends(s, c).join(" → ") + "  " + fmt(z));
          v += z;
        }
        return Math.max(0, Math.min(1, v));
      }
      function rise(v) {
        if (!Number.isFinite(v)) return false;
        let r = v > 0.5 && !prev.get(id);
        prev.set(id, v > 0.5);
        return r;
      }
      function toggle(v) {
        if (!Number.isFinite(v)) return NaN;
        if (rise(v)) memory.set(id, !memory.get(id));
        return +!!memory.get(id);
      }
      let v = NaN;
      if (t === "pushbutton" || t === "stompswitch") {
        v = +held.has(o.stompswitch || id);
        if (o.action === "latching") v = toggle(v);
        if (o.normally === "one") v = 1 - v;
      } else if (t === "value" && o.output === "0 to 1") v = input("value");
      else if (t === "midi cc in") {
        v = cc.get("cc/" + o.midi_channel + "/" + o.controller) ?? 0;
        if (m.options[2]) v = 2 * v - 1;
      } else if (t === "midi cc out") v = input("cc");
      else if (t === "midi clock in" && m.options.every((x) => !x))
        v = +held.has("beat");
      else if (t === "trigger") {
        let a = input("cv_input");
        v = isNaN(a) ? NaN : +rise(a);
      } else if (t === "cv flip flop") v = toggle(input("cv_input"));
      else if (t === "comparator") {
        let a = input("cv_positive_input"),
          b = input("cv_negative_input");
        v = isNaN(a + b) ? NaN : +(a > b);
      } else if (t === "logic gate") {
        let a = M.visible(m)
            .filter((b) => b.type === "cv_in")
            .map((b) => input(b.name)),
          n = a.filter((x) => x > 0.5).length;
        if (a.every(Number.isFinite))
          v = +{
            AND: n === a.length,
            OR: n > 0,
            NOR: !n,
            NAND: n !== a.length,
            XOR: n % 2,
            XNOR: !(n % 2),
            NOT: !n,
          }[o.operation];
      }
      visiting.delete(id);
      values.set(id, v);
      return v;
    }
    function fmt(v) {
      return isNaN(v) ? "?" : String(+v.toFixed(3));
    }
    for (let m of s.modules) read(m);
    for (let c of s.conns)
      if (
        port(find(s, c.sm), c.sb).type === "cv_out" &&
        !lines.some((x) => x.startsWith(ends(s, c).join(" → ") + "  "))
      )
        lines.push(
          ends(s, c).join(" → ") +
            "  " +
            fmt(values.get(c.sm) * 10 ** (db(c) / 20)),
        );
    for (let m of s.modules)
      if (type(m) === "midi cc out")
        lines.push(
          m.uid +
            " • CC " +
            opts(m).controller +
            " = " +
            fmt(Math.round(values.get(m.uid) * 127)),
        );
    log.unshift(
      "#" +
        tick +
        " " +
        (key || "step") +
        (key.startsWith("cc/")
          ? " " + value
          : key
            ? down
              ? " down"
              : " up"
            : "") +
        "\n" +
        lines.join("\n"),
    );
    log.length = Math.min(log.length, 32);
    return { values, log };
  }
  return { step, log };
}

// Independent phrase markers are a timing probe, never native patch edits.
function boundary(n, a, b) {
  return [n % a === 0 ? "A" : "·", n % b === 0 ? "B" : "·"].join(" ");
}
