# Learning design · 0.2

The question to answer first is “What does this particular module do here?” Use the module's type and options for its general behavior, the patch for its actual routing, and a separate exercise for a prediction. A lesson never silently edits a parameter. The regular inspector still edits the project immediately. The trial slider is separate.

## Ways in

- Graph center title or inspector title double-click, Learn tab, Learn this module, or ? outside a text field. The inspector's small ? buttons go directly to the corresponding port.
- Map cable → Learn this input. In Learn, follow a connected module, step along a route, jump to its physical page or source, and use Back for recent lesson selections.
- Ask AI, Teach me with AI and Ask about this port generate editable Explain prompts. Current-revision IDs and exact port references in replies become links. After applying a proposal Explore jumps to affected modules. Earlier replies remain plain text to avoid binding old IDs to a new revision.

## Offline exercises

For an attached cable, vary dB and compare saved and trial amplitudes at unit input. Select another incoming or outgoing branch from the trial menu. For a saved parameter, compare its display representation across the raw range. Where both exist, the menu separates cable strength and parameter value. Apply trial uses normal validation. Discard by leaving without applying. You can predict a direct neighbor when a plausible alternative module exists.

For a stompswitch, pushbutton, CV flip flop, trigger or comparator, the isolated control exercise uses a copy of the module, its options and an eight-step synthetic signal. The comparator uses its saved negative input. The drill deliberately omits external wires. These digital steps illustrate the event model and do not measure real thresholds, timing or audio. Trial bars are scale comparisons, not waveforms. Use Simulate for the supported whole-graph trace.

## Limits

Module coverage inherits the strict 0.1 pedal import checks. There is no claim of all firmware support. Guide paths describe module connectivity. They do not infer channel independence inside a module, DSP latency, causality, designer intention or the exact sound. Audio and CV are traced separately. Some modules have multiple roles. The map may overlap parallel edges. Use Mappings to inspect each one. Saved values can be overridden by modulation. A feedback path may be intentional. Avoid raising feedback without a safe listening setup.
