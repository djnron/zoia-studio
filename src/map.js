let scale = 0.65;
function mapView() {
  let g = clone(s);
  M.signalLayout(g);
  let w = Math.max(400, ...g.modules.map((m) => m.x + 260)),
    h = Math.max(180, ...g.modules.map((m) => m.y + 110));
  function node(m) {
    return (
      '<g class="mapnode" transform="translate(' +
      m.x +
      " " +
      m.y +
      ')" ' +
      act(() => {
        id = m.uid;
        page = m.page;
        go("Graph");
      }) +
      "><title>" +
      esc(label(m)) +
      '</title><rect width="208" height="65" rx="9" fill="' +
      (m.uid === id ? "#c9fa69" : "white") +
      '" stroke="#677b71"/><rect width="7" height="45" y="10" rx="3" fill="' +
      tone(m) +
      '"/><text x="15" y="25" font-size="16" font-weight="600">' +
      esc(label(m).slice(0, 21)) +
      '</text><text x="15" y="49" font-size="13">' +
      esc(m.uid.slice(0, 14)) +
      " · P" +
      m.page +
      " B" +
      (m.pos + 1) +
      "</text></g>"
    );
  }
  function line(c) {
    let a = find(g, c.sm),
      b = find(g, c.dm),
      x = a.x + 208,
      y = a.y + 33,
      u = b.x,
      v = b.y + 33,
      kind = domain(c),
      dist = Math.max(40, (u - x) * 0.5),
      color = kind === "audio" ? "#0b8974" : "#c67629";
    let path =
      "M" +
      x +
      " " +
      y +
      " C" +
      (x + dist) +
      " " +
      y +
      " " +
      (u - dist) +
      " " +
      v +
      " " +
      u +
      " " +
      v;
    if (u < x)
      path =
        "M" +
        x +
        " " +
        y +
        " q35 0 35 52 L" +
        (u - 25) +
        " " +
        (v + 52) +
        " q0 -52 25 -52";
    let name = ends(s, c).join(" → ");
    return (
      '<g class="mapline" ' +
      act(() =>
        dialog(
          "<h2>Connection</h2><p>" +
            esc(name) +
            "</p><label>Level in dB " +
            level(c) +
            "</label>" +
            btn("Learn this input", () => study(c.dm, c.db)) +
            btn("Disconnect", () => change("cut", ...ends(s, c)), "danger"),
        ),
      ) +
      "><title>" +
      esc(name) +
      " · " +
      db(c) +
      ' dB</title><path d="' +
      path +
      '" stroke="transparent" stroke-width="14"/><path d="' +
      path +
      '" stroke="' +
      color +
      '" stroke-width="2.5" ' +
      (kind === "cv" ? 'stroke-dasharray="6 4"' : "") +
      '/><path d="M' +
      u +
      " " +
      v +
      ' l-10 -5v10Z" fill="' +
      color +
      '"/></g>'
    );
  }
  return (
    '<div class="row"><h1>Patch map</h1><div class="legend"><b class="audio">━━ Audio</b><b class="cv">┄┄ CV / logic</b></div></div><div class="tools">' +
    btn("Focus", () => go("Graph")) +
    (routeActive()
      ? btn("Resume lesson", () => go("Learn"), "primary") +
        btn("Show all", () => {
          lesson.index = -1;
          render();
        })
      : "") +
    btn("−", () => {
      scale = Math.max(0.1, scale * 0.8);
      render();
    }) +
    btn("+", () => {
      scale = Math.min(2, scale * 1.25);
      render();
    }) +
    btn("Fit", () => {
      scale = Math.min(1, ($("main").clientWidth - 50) / w);
      render();
    }) +
    '<small>Click a module to trace or a cable to edit</small></div><div style="overflow:auto;max-height:65vh"><svg width="' +
    w * scale +
    '" height="' +
    h * scale +
    '" viewBox="-12 -10 ' +
    w +
    " " +
    h +
    '">' +
    g.conns.map(line).join("") +
    g.modules.map(node).join("") +
    "</svg></div>"
  );
}
