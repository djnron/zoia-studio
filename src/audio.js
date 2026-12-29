// Small feed-forward stereo matrix preview. No input devices or remote media.
function transfer(s) {
  check(
    s.modules.length > 0 &&
      s.modules.every((m) =>
        ["audio input", "audio output", "vca"].includes(type(m)),
      ),
    "Preview supports only audio input, VCA and audio output.",
  );
  check(
    s.modules.filter((m) => type(m) === "audio input").length === 1 &&
      s.modules.filter((m) => type(m) === "audio output").length === 1,
    "Use one input and one output.",
  );
  let output = s.modules.find((m) => type(m) === "audio output");
  check(
    opts(output).gain_control === "off",
    "Output gain control is unsupported.",
  );
  check(
    !validate(s).some((x) => x.msg.startsWith("Feedback path")),
    "Feedback is unsupported.",
  );
  let cache = new Map();
  function sum(m, k) {
    let pos = port(m, k).pos,
      a = [0, 0];
    for (let c of s.conns.filter((c) => c.dm === m.uid && c.db === pos)) {
      let src = find(s, c.sm),
        b = port(src, c.sb),
        key = src.uid + "." + b.name;
      if (!cache.has(key)) {
        let v =
          type(src) === "audio input"
            ? b.name === "output_L"
              ? [1, 0]
              : [0, 1]
            : sum(src, b.name.replace("out", "in")).map(
                (x) => (x * M.getParam(src, "level_control")) / 65535,
              );
        cache.set(key, v);
      }
      cache.get(key).forEach((x, i) => (a[i] += x * 10 ** (db(c) / 20)));
    }
    return a;
  }
  return ["input_L", "input_R"].map((k) =>
    M.visible(output).some((b) => b.name === k) ? sum(output, k) : [0, 0],
  );
}
let playback;
function quiet() {
  if (playback) {
    playback.close().catch(() => {});
    playback = null;
  }
}
async function audition() {
  try {
    let matrix = transfer(s);
    quiet();
    let ctx = (playback = new AudioContext());
    await ctx.resume();
    if (ctx !== playback) return;
    let buf = ctx.createBuffer(
      2,
      Math.floor(ctx.sampleRate * 2),
      ctx.sampleRate,
    );
    let peak = Math.max(1, ...matrix.flat());
    for (let i = 0; i < buf.length; i++) {
      let t = i / ctx.sampleRate,
        p = t % 1;
      let sample =
        (0.045 *
          Math.min(1, p * 40, Math.max(0, (0.9 - p) * 40)) *
          Math.sin(t * 440 * Math.PI)) /
        peak;
      for (let j = 0; j < 2; j++)
        buf.getChannelData(j)[i] = sample * matrix[j][Math.floor(t)];
    }
    let player = ctx.createBufferSource();
    player.buffer = buf;
    player.connect(ctx.destination);
    player.onended = () => {
      if (playback === ctx) quiet();
    };
    player.start();
  } catch (e) {
    quiet();
    info(e.message);
  }
}
function audioPanel() {
  let h =
    "<h3>Audio preview · experimental</h3><p>Linear stereo routing only. Test tone at low level, left then right. Start with monitor volume down. No device DSP.</p>";
  try {
    let matrix = transfer(s);
    return (
      h +
      "<pre>Output gains from L and R\n" +
      matrix
        .map(
          (a, i) => (i ? "R  " : "L  ") + a.map((x) => x.toFixed(3)).join("  "),
        )
        .join("\n") +
      "</pre>" +
      btn("Play 2 s test", audition) +
      btn("Stop", quiet)
    );
  } catch (e) {
    return h + "<p>" + esc(e.message) + " Try Stereo Trim.</p>";
  }
}
