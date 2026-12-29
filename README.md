# ZOIA Studio 0.2

A local browser editor for Empress ZOIA pedal patches. Explore signals and control logic, edit the graph or text, inspect the physical pad layout and export native binaries. Optional conversational assistance supports Gemini and Ollama.

Download the repository ZIP, extract it and open **ZOIA-Studio.html**. No build step is required. Start with Two Horizons, select **Learn** and follow the left footswitch to the first looper. Press **?** with a module selected to explore its connections. See [Learning](docs/LEARNING.md) for interactive experiments.

**Offline** — open ZOIA-Studio.html directly in a current desktop browser. Everything for editing, local projects, simulation and native compilation is inside the HTML. This version has been browser-tested on Linux Chromium. Mac and pedal tests remain open.

**With AI** — in Terminal, change to this extracted folder and run `bash Start.command` with Python 3.10+ installed. The launcher asks for an optional Gemini API key with hidden input and opens http://127.0.0.1:8787/ in a browser. Press Return without a key for Ollama. Stop with Control-C. No package installation, API key in HTML, model download or automatic cloud fallback. Reopen your saved project after switching between offline and localhost editions.

1. Open Assistant and choose Gemini or Ollama. Connect lists available generation models or locally installed models. Select a model that supports structured JSON responses. A generation listing alone doesn't guarantee compatibility. Ollama must be running locally at port 11434 with an installed model. The request specifies a 32K context.
2. Try Explain with “How do the two return levels work?” Then use Edit to propose a change. Review the before and after values before applying.
3. Gemini requests include patch source and labels, catalogue, selection, validation findings, the latest trace excerpt and up to six recent exchanges. Each generation requires confirmation and could incur charges. Keep keys out of chat. Use the offline editor for sensitive patches. The bridge is for a trusted single-user Mac. No live provider calls were used in development.

## Play through the editor

- Two Horizons opens as a working copy focused on its first looper. Graph follows one hop. Click a neighbor, change cable dB or select an output and then a compatible input. Map shows the complete graph. Scroll, fit or zoom, click a cable to edit or remove it. Parallel cables may overlap. Mappings lists them individually.
- Use + Module to search the catalogue. In Pedal, choose a page, then a free pad to add. To relocate, select a module, press Move, select the destination page if needed and click its first pad. The inspector edits native names, options, saved parameters and placement. Disconnect incompatible cables before changing options. An option that expands the footprint may need more free pads first.
- In Text, edit the current source. Apply is atomic. Use the examples/*.txt files as references. Module IDs are stable across rename and project save. Deleting a module declaration requires deleting its option, set and wire lines too. Delete a wire line to disconnect. Omitting an option or parameter line retains its imported value. Use explicit values for changes. Page lines add or rename. A deleted line does not remove a page. Comments beginning with # are collected at the top. Use Save project before closing. History is session-only.
- Mappings exposes real control modules and wires. Open Control assignments for channel, CC, note options or switch behavior where available. Select endpoints to inspect. Wire levels use dB, with 0 at unity. Parameter numbers are native raw values with catalogue display hints. Read displayed units before adjusting pitch, level or timing.
- Simulate runs event tests without changing the saved graph. Choose Foot and CC and tap left, then inject CC 74 or step the beat. A question mark indicates unavailable control values. The 3:4 and 5:7 counters are separate timing probes. They never quantize or alter exported audio. Stereo trim supports a two-second Web Audio routing test, left then right. Reduce monitor level first.
- Save project downloads .studio.json with the native data, IDs, page metadata and comments. Open accepts this format or supported native .bin files. Export .bin validates, reparses and asks for a spare slot. No direct SD writes. Back up all slots and follow the instructions for your exact pedal and firmware before loading anything. Avoid loud monitoring. All included binaries are untested on hardware.

## Reference examples

| File | What to check |
|---|---|
| examples/Gain.bin | Stereo Trim, both channels through a stereo VCA with −3 dB return cables. |
| examples/Control.bin | Left foot toggles CC 20. CC 74 drives CC 71 at −6 dB. Quarter-note triggers feed CC 22. No audio path by design. |
| examples/Duo.bin | Two Horizons, two short free loops. See docs/PERFORMANCE.md before use. |

## Development

Rebuild with Python 3 using `python3 build.py`. Run `node tests/engine.cjs`, `node tests/learn.cjs` and `python3 tests/bridge.py`. The browser test uses Python Playwright with Chromium and runs via `python3 tests/browser.py`. Model responses in tests use fixtures.

The editor rejects files it cannot round-trip exactly, hidden or incompatible connections, unsupported layouts and Euroburo-only modules. Simulation covers selected controls. Audio preview covers linear gain paths only. Verify every export on a spare slot with a backup.

Independent modified application using the ZoE core, model and catalogue by alh. See NOTICE and LICENSE for GPL v3 and additional terms. No endorsement by Empress Effects or third-party authors.
