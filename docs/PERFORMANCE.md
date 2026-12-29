# Two Horizons · free-loop reference 0.1

Open Two Horizons from New / Examples. The source is in src/examples.js and its normalized projection is examples/Duo.txt. This is an early test of two independently wired native loopers, not equivalent to a finished Xero implementation.

| Control | Native route | What to verify |
|---|---|---|
| Left and right stomps | Latching outputs to A and B record | Does each edge start/finish the intended lane? Does playback continue on the other lane? |
| Page 0 pads 17 and 21 | Momentary stop/play A and B | Confirm stop, resume position and held behavior. |
| Pads 18 and 22 | Latched reverse A and B | Confirm direction change and overdub behavior. |
| Pads 25 and 29 | Value into each return VCA | Start low. Check independence and stereo balance. |
| Pages 1 and 2 | Loop A and B, VCA returns | Each set to 4s maximum, fixed, loop, overdub and reverse enabled. Inspect speed and reset without guessing their behavior. |

Clean left input goes directly to both loopers and to both outputs at −10 dB. A returns at −10/−16 dB and B at −16/−10 dB, via separate VCAs. No deliberate recirculation. The middle switch has no assignment. No automated clear, undo, resampling quantization, sync-to-first, MIDI transport or relay bypass. A/B counters in Simulate are a separate timing aid.
