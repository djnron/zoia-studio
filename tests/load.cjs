const fs = require("fs"),
  vm = require("vm");
global.window = global;
vm.runInThisContext(
  fs
    .readFileSync("src/vendor.js", "utf8")
    .replaceAll("typeof module", "typeof absent"),
);
global.Z = ZCore;
global.M = ZModel;
global.D = Z.init(ZOIA_MODULES);
M.setDisplay(ZOIA_DISPLAY);
global.bin = fs.readFileSync("examples/Duo.bin");
global.S = M.fromPatch(Z.parse(bin));
for (let f of ["engine","lessons", "examples", "sim", "agent", "audio"])
  if (fs.existsSync("src/" + f + ".js"))
    vm.runInThisContext(fs.readFileSync("src/" + f + ".js", "utf8"));
