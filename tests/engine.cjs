require("./load.cjs");
const assert = require("node:assert/strict"),
  fs = require("fs");
for (let k of ["Blank", ...Object.keys(recipes)]) {
  let s = k === "Blank" ? blank() : example(k);
  let b = compile(s);
  assert(equal(b, compile(restore(save(s)))));
  assert(equal(b, compile(edit(s, source(s).split("\n"), true))));
  if (recipes[k]) fs.writeFileSync("examples/" + k + ".bin", b);
  fs.writeFileSync("examples/" + k + ".txt", source(s));
  console.log(k, "native, project, source OK");
}
let s = decode(bin);
for (let a of [
  "set m7 speed_pitch 65536",
  "move m7 1 40",
  "move m7 0 1",
  "wire m1.output_L m7.record 0",
  "wire m1.fake m7.record 0",
  "option m1 channels purple",
  "ignore everything",
  "set m7 invented 1",
])
  assert.throws(() => edit(s, [a]));
assert.throws(() => decode(bin.slice(1)));
let bad = Buffer.from(bin);
bad.writeUInt32LE(9000, 28);
assert.throws(() => decode(bad));
let corrupt = Buffer.from(bin);
corrupt[32000] = 1;
assert.throws(() => decode(corrupt));
let prop = propose(
  s,
  4,
  { answer: "Speed", commands: ["set m7 speed_pitch 16384"] },
  "Edit",
);
assert.throws(() => approved(prop, 5));
assert(
  equal(compile(approved(prop, 4)), compile(edit(s,["set m7 speed_pitch 16384"]))),
);
assert(equal(compile(s), bin));
assert(
  equal(
    compile(
      approved(
        propose(
          blank(),
          0,
          { answer: "Trim", commands: recipes.Gain.split("\n") },
          "Edit",
        ),
        0,
      ),
    ),
    compile(example("Gain")),
  ),
);
let sim = simulator(example("Control"));
for (let [k, d, v] of [
  ["left", true, 1],
  ["left", true, 1],
  ["left", false, 1],
  ["left", true, 0],
])
  assert.equal(sim.step(k, d).values.get("mute"), v);
assert.equal(sim.step("beat").values.get("pulse"), 1);
assert.equal(sim.step().values.get("pulse"), 0);
assert.equal(
  Math.round(sim.step("cc/1/74", true, 127).values.get("scale") * 127),
  64,
);
console.log(
  "rejection, immutability, structured AI operations, stale edits and event tests OK",
);
let pass = [],
  fail = [];
for (let d of D.filter((x) => !M.isEuro(x.id)))
  try {
    let m = edit(blank(), [["module", "test", d.n, 0, 1, ""]]);
    assert(equal(compile(m), compile(edit(m, source(m).split("\n"), true))));
    pass.push(d.n);
  } catch (e) {
    fail.push([d.n, e.message]);
  }
console.log("Isolated default types passed", pass.length, "exceptions", fail);
assert.equal(fail.length, 0);
let pair = transfer(example("Gain"));
assert.equal(pair[0][1], 0);
assert.equal(pair[0][0], pair[1][1]);
assert(Math.abs(pair[0][0] - 0.5185) < 0.001);
assert.throws(() => transfer(s));
assert.throws(() => transfer(example("Duo")));
console.log("Linear preview matrix and refusals OK");
for (let [a, b, total] of [
  [3, 4, 12],
  [5, 7, 35],
]) {
  for (let i = 1; i < total; i++) assert.notEqual(boundary(i, a, b), "A B");
  assert.equal(boundary(total, a, b), "A B");
}
console.log("Timing probe joint boundaries OK at 12 and 35");
let altered = Buffer.from(bin);
altered[64] ^= 1;
assert.throws(() => verifyWords(altered, M.toPatch(s)), /mismatch/);
console.log("Independent native field check rejected one altered byte");
