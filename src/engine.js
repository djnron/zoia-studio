"use strict";
const def = (m) => D[m.type],
  type = (m) => def(m).n,
  label = (m) => m.name || type(m),
  opts = (m) => Object.fromEntries(Z.optionEntries(m.type, m.options));
const show = (x) => JSON.stringify(x),
  clone = structuredClone,
  raw = (m, b) => M.getParam(m, b.name);
function check(ok, msg) {
  if (!ok) throw Error(msg);
}
function num(v, min, max) {
  check(
    Number.isInteger(v) && v >= min && v <= max,
    "Expected integer " + min + "…" + max + ", got " + v,
  );
  return v;
}
function find(s, id) {
  let m = s.modules.find((m) => m.uid === id);
  check(m, "Missing module " + id);
  return m;
}
function port(m, k) {
  let b = M.visible(m).find((b) => b.pos === k || b.name === k);
  check(b, m.uid + " has no active port " + k);
  return b;
}
function end(s, id, k) {
  return id + "." + port(find(s, id), k).name;
}
function ends(s, c) {
  return [end(s, c.sm, c.sb), end(s, c.dm, c.db)];
}
function db(c) {
  return (c.st - 10000) / 100;
}
function byName(n) {
  let d = D.find((x) => x.n.toLowerCase() === String(n).toLowerCase());
  check(d && !M.isEuro(d.id), "Unsupported pedal type " + n);
  return d;
}
function validate(s) {
  num(s.pages.length, 1, 64);
  check(
    s.name.length <= 16 && s.name.trim(),
    "Patch name must have 1–16 characters",
  );
  const cells = new Set(),
    links = new Set();
  for (let m of s.modules) {
    check(
      !M.isEuro(m.type) &&
        !m.lockedParams &&
        (m.version & 255) <= (def(m).v || 0),
      m.uid + " unsupported hardware, version or parameter layout",
    );
    num(m.page, 0, s.pages.length - 1);
    num(m.pos, 0, 39);
    def(m).o.forEach(([k, a], i) => num(m.options[i], 0, a.length - 1));
    M.visible(m).forEach((b, i) => {
      let k = m.page + ":" + (m.pos + i + 1);
      check(
        m.pos + i < 40 && !cells.has(k),
        "Pad unavailable at " + k + " for " + m.uid,
      );
      cells.add(k);
    });
    for (let b of M.paramList(m)) num(raw(m, b), 0, 65535);
  }
  for (let c of s.conns) {
    let a = port(find(s, c.sm), c.sb),
      b = port(find(s, c.dm), c.db),
      k = ends(s, c).join(" → ");
    check(
      a.type.endsWith("_out") && a.type.replace(/_out$/, "_in") === b.type,
      "Wrong direction or domain " + k,
    );
    check(!links.has(k), "Duplicate " + k);
    links.add(k);
    num(c.st, 0, 11200);
  }
  let issues = M.validate(s),
    err = issues.find((i) => i.level === "error");
  check(!err, err?.msg);
  let seen = new Set();
  for (let m of s.modules.filter((m) => type(m) === "midi cc in")) {
    let k = m.options.slice(0, 2).join("/");
    if (seen.has(k))
      issues.push({
        level: "warn",
        msg: "Shared MIDI channel and CC at " + m.uid,
      });
    seen.add(k);
  }
  let done = new Set(),
    path = new Set();
  function cycle(id) {
    if (path.has(id)) return true;
    if (done.has(id)) return false;
    path.add(id);
    if (s.conns.some((c) => c.sm === id && cycle(c.dm))) return true;
    path.delete(id);
    done.add(id);
    return false;
  }
  if (s.modules.some((m) => cycle(m.uid)))
    issues.push({
      level: "warn",
      msg: "Feedback path detected. Check gain and stability before listening.",
    });
  return issues;
}
const equal = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
function semantic(p) {
  return show([
    p.name,
    p.modules.map((m) => [
      m.type,
      m.version,
      m.page,
      m.pos,
      m.oldColor,
      m.options,
      m.params,
      m.ds,
      Array.from(m.saved),
      m.name,
    ]),
    p.connections,
    p.pages,
    p.stars,
    p.colors,
  ]);
}
function compile(s) {
  validate(s);
  let p = M.toPatch(s),
    b = Z.serialize(p),
    r = Z.parse(b);
  verifyWords(b, p);
  check(
    semantic(p) === semantic(r),
    "Native field mismatch after serialization",
  );
  let t = M.fromPatch(r);
  validate(t);
  check(equal(b, Z.serialize(M.toPatch(t))), "Unstable native representation");
  return b;
}
function decode(bytes, ids) {
  let s = M.fromPatch(Z.parse(bytes)),
    map = new Map();
  check(
    equal(bytes, compile(s)),
    "Import would change bytes. Unsupported data or padding.",
  );
  s.modules.forEach((m, i) => {
    let id = ids?.[i] ?? "m" + (i + 1);
    check(
      validId(id) && !Array.from(map.values()).includes(id),
      "Invalid project identifier",
    );
    map.set(m.uid, id);
    m.uid = id;
  });
  s.conns.forEach((c) => {
    c.sm = map.get(c.sm);
    c.dm = map.get(c.dm);
  });
  s.stars.forEach((a) => {
    if (a.m) a.m = map.get(a.m);
  });
  return s;
}
function validId(id) {
  return typeof id === "string" && /^[A-Za-z][a-zA-Z0-9_-]{0,30}$/.test(id);
}
function blank(name = "Untitled") {
  return { ...M.newState(), name, pages: ["Main"] };
}
function b64(b) {
  return btoa(String.fromCharCode(...b));
}
function un64(b) {
  return Uint8Array.from(atob(b), (x) => x.charCodeAt(0));
}
function save(s) {
  return show({
    studio: 1,
    ids: s.modules.map((m) => m.uid),
    notes: s.notes,
    bin: b64(compile(s)),
    pages: s.pages,
  });
}
function restore(txt) {
  let p = JSON.parse(txt);
  check(
    p.studio === 1 &&
      Array.isArray(p.ids) &&
      Array.isArray(p.notes) &&
      p.notes.every((n) => typeof n === "string"),
    "Invalid project",
  );
  let s = decode(un64(p.bin), p.ids);
  s.notes = p.notes;
  check(
    Array.isArray(p.pages) &&
      p.pages.every((n) => typeof n === "string" && n.length <= 16) &&
      p.pages.length <= 64,
    "Invalid pages",
  );
  s.pages = p.pages;
  check(equal(compile(s), un64(p.bin)), "Project metadata mismatch");
  return s;
}
function source(s) {
  let lines = [
    "patch " + show(s.name),
    ...s.notes.map((n) => "# " + n),
    ...s.pages.map((p, i) => "page " + i + " " + show(p)),
  ];
  for (let m of s.modules) {
    lines.push(
      "module " +
        m.uid +
        " " +
        show(type(m)) +
        " " +
        m.page +
        " " +
        (m.pos + 1) +
        " " +
        show(m.name),
    );
    for (let [k, v] of Object.entries(opts(m)))
      lines.push("  option " + m.uid + " " + show(k) + " " + show(v));
    for (let b of M.paramList(m))
      lines.push("  set " + m.uid + " " + show(b.name) + " " + raw(m, b));
  }
  for (let c of s.conns)
    lines.push("wire " + ends(s, c).map(show).join(" ") + " " + db(c));
  return lines.join("\n");
}
function token(line) {
  let parts = line.trim().match(/"(?:[^"\\]|\\.)*"|[^\s]+/g) || [];
  return parts.map((v) =>
    v.startsWith('"') ? JSON.parse(v) : /^-?\d+(\.\d+)?$/.test(v) ? +v : v,
  );
}
function op(s, args) {
  let [cmd, id, k, v, p, n] = args;
  let count = new Map([
    ["patch", 2],
    ["page", 3],
    ["module", 6],
    ["option", 4],
    ["set", 4],
    ["wire", 4],
    ["cut", 3],
    ["remove", 2],
    ["move", 4],
    ["rename", 3],
  ]);
  check(
    count.get(cmd) === args.length,
    "Bad command or argument count: " + args.join(" "),
  );
  function name(x) {
    check(
      typeof x === "string" && x.length <= 16 && !/[\x00-\x1f]/.test(x),
      "Use a short quoted name",
    );
    return x;
  }
  if (cmd === "patch") {
    s.name = name(id);
    return;
  }
  if (cmd === "page") {
    num(id, 0, 63);
    while (s.pages.length <= id) s.pages.push("");
    s.pages[id] = name(k);
    return;
  }
  if (cmd === "module") {
    check(validId(id), "Use a simple identifier");
    let d = byName(k),
      m = s.modules.find((m) => m.uid === id);
    num(v, 0, 63);
    while (s.pages.length <= v) s.pages.push("");
    if (!m) {
      s.activePage = v;
      m = M.newModule(s, d.id);
      m.uid = id;
      s.modules.push(m);
    }
    check(m.type === d.id, "Use a new id when replacing a module");
    m.name = name(n);
    m.page = v;
    m.pos = num(p, 1, 40) - 1;
    return;
  }
  if (cmd === "wire" || cmd === "cut") {
    function endpoint(x) {
      let a = String(x).split(".");
      check(a.length === 2, "Expected id.port");
      return [a[0], port(find(s, a[0]), a[1]).pos];
    }
    let [sm, sb] = endpoint(id),
      [dm, db] = endpoint(k),
      c = s.conns.find(
        (q) => q.sm === sm && q.sb === sb && q.dm === dm && q.db === db,
      );
    if (cmd === "cut") {
      check(c, "Wire missing");
      s.conns.splice(s.conns.indexOf(c), 1);
      return;
    }
    let st = num(Math.round(v * 100 + 10000), 0, 11200);
    check(
      typeof v === "number" && Math.abs(v - (st - 10000) / 100) < 1e-7,
      "Use dB with at most two decimals",
    );
    if (c) c.st = st;
    else s.conns.push({ uid: M.uid(), sm, sb, dm, db, st });
    return;
  }
  let m = find(s, id);
  if (cmd === "remove") {
    s.modules = s.modules.filter((x) => x !== m);
    s.conns = s.conns.filter((c) => c.sm !== id && c.dm !== id);
  }
  if (cmd === "move") {
    m.page = num(k, 0, s.pages.length - 1);
    m.pos = num(v, 1, 40) - 1;
  }
  if (cmd === "rename") m.name = name(k);
  if (cmd === "option") {
    let i = def(m).o.findIndex(([key]) => key === k);
    check(i >= 0, "Unknown option " + k);
    let a = def(m).o[i][1],
      j = a.findIndex((x) => String(x) === String(v));
    check(j >= 0, k + " choices: " + a.join(", "));
    m.options[i] = j;
  }
  if (cmd === "set") {
    check(
      M.paramList(m).some((b) => b.name === k),
      "Unknown parameter " + id + "." + k,
    );
    m.params[k] = num(v, 0, 65535);
  }
}
function edit(base, commands, full = false) {
  let s = clone(base),
    ids = new Set(),
    wires = new Set();
  if (full) {
    s.notes = [];
    s.conns = [];
  }
  commands.forEach((line, i) => {
    try {
      if (typeof line === "string" && line.trim().startsWith("#")) {
        if (full) s.notes.push(line.trim().slice(1).trim());
        return;
      }
      let a = typeof line === "string" ? token(line) : line;
      if (!a.length) return;
      if (full && a[0] === "module") {
        check(!ids.has(a[1]), "Repeated id");
        ids.add(a[1]);
      }
      if (full && a[0] === "wire") {
        let key = a.slice(1, 3).join(" ");
        check(!wires.has(key), "Repeated wire");
        wires.add(key);
      }
      op(s, a);
    } catch (e) {
      throw Error("Line " + (i + 1) + " · " + e.message);
    }
  });
  if (full) {
    s.modules = s.modules.filter((m) => ids.has(m.uid));
    for (let c of s.conns) {
      let old = base.conns.find(
        (x) => x.sm === c.sm && x.sb === c.sb && x.dm === c.dm && x.db === c.db,
      );
      if (old) c.uid = old.uid;
    }
  }
  for (let a of s.stars)
    check(
      a.conn
        ? s.conns.some((c) => c.uid === a.conn)
        : M.visible(find(s, a.m)).some((b) => b.pos === a.b),
      "Would remove a starred assignment",
    );
  compile(s);
  return s;
}

// Independent field reader, deliberately separate from ZCore.parse.
// Compares the serialized payload directly to the prepared native records.
function verifyWords(bytes, p) {
  check(bytes.byteLength === 32768, "Unexpected native file size");
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let cursor = 0;
  const read = () => {
    let value = data.getUint32(cursor, true);
    cursor += 4;
    return value;
  };
  const word = (v) =>
    check(read() === v >>> 0, "Word mismatch at byte " + (cursor - 4));
  const span = (a) => {
    for (let v of a)
      check(bytes[cursor++] === v, "Byte mismatch at " + (cursor - 1));
  };
  const field = (a, n) => {
    if (a) span(a);
    else {
      let b = new Uint8Array(16);
      b.set(new TextEncoder().encode(n));
      span(b);
    }
  };
  let limit = read() * 4;
  field(p.rawName, p.name);
  word(p.modules.length);
  for (let m of p.modules) {
    let stored = Math.ceil(m.ds / 4);
    word((m.noName ? 10 : 14) + m.params.length + stored);
    for (let v of [
      m.type,
      m.version,
      m.page,
      m.oldColor,
      m.pos,
      m.params.length,
      m.ds,
    ])
      word(v);
    span(m.options);
    m.params.forEach(word);
    if (stored) {
      let expected = new Uint8Array(stored * 4);
      expected.set(m.saved.slice(0, expected.length));
      span(expected);
    }
    if (!m.noName) field(m.rawName, m.name);
  }
  word(p.connections.length);
  for (let c of p.connections)
    for (let v of [c.sm, c.sb, c.dm, c.db, c.st]) word(v);
  word(p.pages.length);
  p.pages.forEach((n, i) => field(p.rawPages?.[i], n));
  word(p.stars.length);
  p.stars.forEach(word);
  if (p.hasColors !== false) p.colors.forEach(word);
  check(
    cursor === limit && !bytes.subarray(cursor).some(Boolean),
    "Unexpected payload or padding",
  );
}
