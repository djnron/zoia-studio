const recipes = {
  Gain: `patch "Stereo Trim"
module input "audio input" 0 1 "Input"
module trim "vca" 0 9 "Trim"
option trim channels stereo
set trim level_control 48000
module out "audio output" 0 33 "Output"
wire input.output_L trim.audio_in_1 0
wire input.output_R trim.audio_in_2 0
wire trim.audio_out_1 out.input_L -3
wire trim.audio_out_2 out.input_R -3`,
  Control: `patch "Foot and CC"
module foot "stompswitch" 0 1 "Left foot"
module latch "cv flip flop" 0 9 "Mute toggle"
module mute "midi cc out" 0 17 "Send CC 20"
option mute controller 20
module knob "midi cc in" 0 3 "Receive CC 74"
option knob controller 74
module scale "midi cc out" 0 19 "Send CC 71"
option scale controller 71
module clock "midi clock in" 0 5 "Beat"
module pulse "trigger" 0 13 "Pulse"
module beat "midi cc out" 0 21 "Send CC 22"
option beat controller 22
wire foot.cv_output latch.cv_input 0
wire latch.cv_output mute.cc 0
wire knob.cc_out scale.cc -6
wire clock.quarter_out pulse.cv_input 0
wire pulse.cv_output beat.cc 0`,
  Duo:
    `patch "Two Horizons"
page 0 "Perform"
page 1 "Free A"
page 2 "Free B"
module input "audio input" 0 1 "Mono In"
option input channels left
module out "audio output" 0 39 "Stereo Out"
wire input.output_L out.input_L -10
wire input.output_L out.input_R -10
` +
    ["A", "B"]
      .map(
        (a, i) => `module foot${a} "stompswitch" 0 ${9 + i * 4} "Record ${a}"
option foot${a} stompswitch ${i ? "right" : "left"}
option foot${a} action latching
module stop${a} "pushbutton" 0 ${17 + i * 4} "Stop Play ${a}"
module rev${a} "pushbutton" 0 ${18 + i * 4} "Reverse ${a}"
option rev${a} action latching
module wet${a} "value" 0 ${25 + i * 4} "Wet ${a}"
set wet${a} value 54000
module loop${a} "looper" ${i + 1} 1 "Loop ${a}"
option loop${a} max_rec_time 4s
option loop${a} playback loop
option loop${a} play_reverse yes
option loop${a} overdub yes
option loop${a} stop_play_button yes
module gain${a} "vca" ${i + 1} 17 "Return ${a}"
wire input.output_L loop${a}.audio_in 0
wire foot${a}.cv_output loop${a}.record 0
wire stop${a}.cv_output loop${a}.stop_play 0
wire rev${a}.cv_output loop${a}.reverse_playback 0
wire loop${a}.audio_out gain${a}.audio_in_1 0
wire wet${a}.cv_output gain${a}.level_control 0
wire gain${a}.audio_out_1 out.input_L ${i ? -16 : -10}
wire gain${a}.audio_out_1 out.input_R ${i ? -10 : -16}`,
      )
      .join("\n"),
};
function example(k) {
  return edit(blank(), recipes[k].split("\n"));
}
