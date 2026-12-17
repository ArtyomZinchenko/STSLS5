/* jsPsych 8 plugin "img-seq": one trial of Study 5 (image version of Exp 5), drawn on a
 * full-window canvas. Same trial logic and layout as the PsychoPy version (trials.py, stimuli.py).
 *
 * Layout: design.Geom in reference pixels (the MATLAB screen pixels) x `scale`, relative to the
 * window centre (floor(W/2), floor(H/2)), y down: 5 placeholders on an arc, arc centre and
 * fixation cross offsetDown below the centre.
 *
 * mode "main":  500 ms fixation -> up to 5 items, 350 ms each; a response to the traffic light
 *   (arrow up / down, from target onset on) ends the sequence; without one, placeholders + cross
 *   until 2 s after target onset. Feedback: correct 1 s placeholders; wrong / none "Wrong!" 1 s + 1 s.
 *   acc: 0 = correct, 1 = wrong, 2 = no response (as MATLAB); rt from target onset (-1 = none).
 * mode "recog": 500 ms fixation -> all 5 items -> placeholders + cross until Y/J or N; rt from the
 *   onset of the last item; then 500 ms.
 * Item onsets follow requestAnimationFrame: an item is drawn in the frame callback whose time is
 * the first at or after its due time (minus half a frame); onsets_ms are the rAF times
 * (performance.now clock, like KeyboardEvent.timeStamp).
 */
var jsPsychImgSeq = (function (jspsych) {
  "use strict";

  const PT = jspsych.ParameterType;
  const info = {
    name: "img-seq",
    version: "1.0.0",
    parameters: {
      trial_info: { type: PT.OBJECT, default: undefined },   // one trial of the design JSON
      mode: { type: PT.STRING, default: "main" },            // "main" | "recog"
      geom: { type: PT.OBJECT, default: undefined },         // design.Geom
      timing: { type: PT.OBJECT, default: undefined },       // design.Timing
      scale: { type: PT.FLOAT, default: 1 },
      images: { type: PT.OBJECT, default: {} },              // name -> loaded HTMLImageElement
      target_rotation: { type: PT.INT, default: 0 },         // 180: traffic light upside down
      red_key: { type: PT.STRING, default: "ArrowUp" },
      green_key: { type: PT.STRING, default: "ArrowDown" },
      text_wrong: { type: PT.STRING, default: "Falsch!" },
      auto: { type: PT.BOOL, default: false },               // simulated responses (tests)
    },
    data: {
      acc: { type: PT.INT },
      rt: { type: PT.FLOAT },
      response: { type: PT.STRING },
      onsets_ms: { type: PT.OBJECT },
    },
  };

  const rgbStr = (c) => (Array.isArray(c) ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgb(${c},${c},${c})`);

  class ImgSeqPlugin {
    constructor(jsPsych) { this.jsPsych = jsPsych; }

    trial(display_element, trial) {
      const T = trial.trial_info, g = trial.geom, tm = trial.timing, s = trial.scale;
      const W = window.innerWidth, H = window.innerHeight;
      const dpr = window.devicePixelRatio || 1;
      const cx = Math.floor(W / 2), cy = Math.floor(H / 2);

      display_element.innerHTML =
        `<canvas id="is-canvas" style="position:fixed;left:0;top:0;width:${W}px;height:${H}px;` +
        `cursor:none;background:${rgbStr(g.bgColour)}"></canvas>`;
      const canvas = display_element.querySelector("#is-canvas");
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = true;

      const ph = g.phSize * s;
      const centres = g.anglesDeg.map((a) => {
        const r = (a * Math.PI) / 180;
        return [cx + g.radius * Math.cos(r) * s, cy + (g.offsetDown - g.radius * Math.sin(r)) * s];
      });
      const fixY = cy + g.offsetDown * s;

      const drawFrame = (fix) => {
        ctx.fillStyle = rgbStr(g.bgColour);
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = rgbStr(g.phColour);
        ctx.lineWidth = g.phLineWidth;
        for (const [x, y] of centres) ctx.strokeRect(x - ph / 2, y - ph / 2, ph, ph);
        if (fix) {
          ctx.fillStyle = rgbStr(g.fixColour);
          ctx.font = `${Math.round(g.fixSize * s)}px Arial, sans-serif`;
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText("+", cx, fixY);
        }
      };
      const drawItem = (item, place) => {
        const [x, y] = centres[place - 1];
        const img = trial.images[item];
        if (item === "red" || item === "green") {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate((trial.target_rotation * Math.PI) / 180);
          ctx.drawImage(img, -ph / 2, -ph / 2, ph, ph);
          ctx.restore();
        } else ctx.drawImage(img, x - ph / 2, y - ph / 2, ph, ph);
      };
      const drawWrong = () => {
        drawFrame(false);
        ctx.fillStyle = rgbStr(g.wrongColour);
        ctx.font = `${Math.round(g.fixSize * s)}px Arial, sans-serif`;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(trial.text_wrong, cx, cy);
      };

      // Draw the empty screen (background + placeholders) now, before the first animation frame:
      // otherwise the new canvas is shown blank for one frame at every trial start (a visible
      // flicker of the placeholders every few seconds; fixed in build 19). Timing is unchanged.
      drawFrame(false);

      const data = Object.assign({}, T);
      data.mode = trial.mode;
      data.scale = s;
      data.viewport_w = W; data.viewport_h = H; data.dpr = dpr;
      data.fullscreen = document.fullscreenElement || document.webkitFullscreenElement ? 1 : 0;

      const frame = () => new Promise((res) => requestAnimationFrame(res));
      const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
      let ifi = 1000 / 60;            // updated from the measured frame times
      const frameTimes = [];
      const nextFrame = async () => {
        const t = await frame();
        frameTimes.push(t);
        const n = frameTimes.length;
        if (n >= 3) {
          const d = frameTimes.slice(1).map((v, i) => v - frameTimes[i]).sort((a, b) => a - b);
          ifi = d[Math.floor(d.length / 2)];
        }
        return t;
      };
      // Keeps the current screen until the first frame at or after due (minus half a frame);
      // returns that frame's time (caller draws in it). stop() ends the wait early.
      const waitUntil = async (due, stop) => {
        for (;;) {
          const t = await nextFrame();
          if (stop && stop()) return { t, stopped: true };
          if (t >= due - ifi / 2) return { t, stopped: false };
        }
      };

      // keyboard
      const mainKeys = { [trial.red_key]: "red", [trial.green_key]: "green" };
      let resp = null;
      let acceptFrom = Infinity;      // responses count from this time on (target / last item onset)
      const onKey = (e) => {
        if (e.repeat) { e.preventDefault(); return; }   // auto-repeat of a key held down: not a new press
        if (trial.mode === "main" && e.key in mainKeys) {
          e.preventDefault();
          if (!resp && e.timeStamp >= acceptFrom - 1) resp = { val: mainKeys[e.key], t: e.timeStamp };
        } else if (trial.mode === "recog" && ["y", "j", "z", "n"].includes(e.key.toLowerCase())) {
          if (!resp && e.timeStamp >= acceptFrom - 1)
            resp = { val: e.key.toLowerCase() === "n" ? "N" : "Y", t: e.timeStamp };
        }
      };
      document.addEventListener("keydown", onKey);

      (async () => {
        await nextFrame();
        drawFrame(true);
        const tFix = await nextFrame();      // fixation onset
        let due = tFix + tm.fixMs;
        const onsets = [];
        let targetOnset = null, stopped = false, sim = null;

        if (trial.auto) {
          const r = Math.random();
          if (trial.mode === "recog") sim = { delay: 300 + 300 * Math.random(), val: r < 0.5 ? "Y" : "N" };
          else if (r >= 0.02) sim = { delay: 350 + 450 * Math.random(),
            val: r > 0.07 ? T.TargetColor : (T.TargetColor === "red" ? "green" : "red") };
        }
        const autoStop = () => {
          if (sim && !resp && acceptFrom < Infinity && performance.now() - acceptFrom >= sim.delay)
            resp = { val: sim.val, t: performance.now() };
          return false;
        };
        const stopOnResp = () => { if (trial.auto) autoStop(); return trial.mode === "main" && resp !== null; };

        for (let k = 1; k <= 5; k++) {
          const w = await waitUntil(due, stopOnResp);
          if (w.stopped) { stopped = true; break; }
          drawFrame(true);
          drawItem(T.Seq[k - 1], T.Places[k - 1]);
          const onset = w.t;        // drawn in this frame callback -> shown with this frame
          onsets.push(onset);
          if (trial.mode === "main" && k === T.TargetPos) { targetOnset = onset; acceptFrom = onset; }
          if (trial.mode === "recog" && k === 5) acceptFrom = onset;
          due = onset + tm.itemMs;
        }
        let seqEnd = null;
        if (!stopped) {
          const w = await waitUntil(due, stopOnResp);
          if (w.stopped) stopped = true;
          else {
            drawFrame(true);
            seqEnd = w.t;
            if (trial.mode === "main") {
              const w2 = await waitUntil(targetOnset + tm.respWindowMs, stopOnResp);
              stopped = w2.stopped;
            } else {
              while (!resp) { if (trial.auto) autoStop(); await nextFrame(); }
            }
          }
        }
        document.removeEventListener("keydown", onKey);

        const durs = onsets.slice(1).map((v, i) => v - onsets[i]);
        if (seqEnd !== null && onsets.length === 5) durs.push(seqEnd - onsets[4]);
        data.onsets_ms = onsets.map((v) => Math.round((v - tFix) * 10) / 10);
        data.timing_err_ms = durs.length ? Math.round(Math.max(...durs.map((d) => Math.abs(d - tm.itemMs))) * 10) / 10 : 0;
        data.n_items_shown = onsets.length;
        data.ifi_ms = Math.round(ifi * 100) / 100;

        if (trial.mode === "main") {
          data.response = resp ? resp.val : "";
          data.rt = resp ? Math.round((resp.t - targetOnset) * 100) / 100 : -1;
          data.acc = !resp ? 2 : resp.val === T.TargetColor ? 0 : 1;
          if (data.acc === 0) {
            drawFrame(false);
            await sleep(tm.feedbackMs);
          } else {
            drawWrong();
            await sleep(tm.feedbackMs);
            drawFrame(false);
            await sleep(tm.feedbackMs);
          }
        } else {
          const lastOnset = onsets[4];
          data.response = resp.val;
          data.rt = Math.round((resp.t - lastOnset) * 100) / 100;
          const old = T.OldNew === "old";
          data.sdt = old ? (resp.val === "Y" ? "Hit" : "Miss") : (resp.val === "Y" ? "FA" : "CR");
          data.correct = data.sdt === "Hit" || data.sdt === "CR" ? 1 : 0;
          await sleep(tm.recogItiMs);
        }
        display_element.innerHTML = "";
        this.jsPsych.finishTrial(data);
      })();
    }
  }
  ImgSeqPlugin.info = info;
  return ImgSeqPlugin;
})(jsPsychModule);
