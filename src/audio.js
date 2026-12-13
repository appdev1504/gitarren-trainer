/* GuitarPal · Audio-Kontext, Mikrofon, Zeitbasis, Wake Lock */
(function (root) {
  'use strict';
  const D = root.GTDSP, S = root.GTSynth;
  const A = { ctx: null, det: null, stream: null, on: false, latency: 0.06, listeners: new Set() };
  let node = null, src = null, sink = null, lastFrame = 0, lastTime = 0, wake = null, stopTimer = null;

  const WORKLET = /*WORKLET*/'';

  // Muss synchron in einem Tipp-Handler laufen (iOS)
  A.unlock = function () {
    if (!A.ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      A.ctx = new C({ latencyHint: 'interactive' });
      S.init(A.ctx);
    }
    if (A.ctx.state !== 'running') A.ctx.resume().catch(() => {});
    try {
      const b = A.ctx.createBuffer(1, 1, A.ctx.sampleRate), s = A.ctx.createBufferSource();
      s.buffer = b; s.connect(A.ctx.destination); s.start(0);
    } catch (e) { /* */ }
    return A.ctx;
  };

  function onBlock(b, t) {
    A.det.push(b);
    lastFrame = A.det.total - b.length;
    lastTime = t;
    for (const fn of A.listeners) fn();
  }
  // Zeit (AudioContext) eines Mikrofon-Samples, ohne Latenzkorrektur
  A.frameTime = f => lastTime + (f - lastFrame) / A.det.sr;
  // Wann wurde ein Anschlag gespielt (korrigiert um Ein-/Ausgangslatenz)?
  A.playedAt = f => A.frameTime(f) - A.latency;

  A.startMic = async function () {
    if (stopTimer) { clearTimeout(stopTimer); stopTimer = null; }
    if (A.on) return true;
    A.unlock();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('nomedia');
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 }
    });
    A.stream = stream;
    const ctx = A.ctx;
    if (ctx.state !== 'running') await ctx.resume().catch(() => {});
    src = ctx.createMediaStreamSource(stream);
    A.det = new D.Detector(ctx.sampleRate);
    A.det.sens = A.sens || 1;
    sink = ctx.createGain(); sink.gain.value = 0; sink.connect(ctx.destination);
    let ok = false;
    if (ctx.audioWorklet && window.AudioWorkletNode) {
      const urls = [];
      if (/^https?:$/.test(location.protocol)) urls.push(new URL('tap-worklet.js', location.href).href);
      if (WORKLET) urls.push(URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' })));
      for (const url of urls) {
        try {
          await Promise.race([ctx.audioWorklet.addModule(url), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 4000))]);
          node = new AudioWorkletNode(ctx, 'gt-tap', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1 });
          node.port.onmessage = e => onBlock(e.data.b, e.data.t);
          ok = true;
          break;
        } catch (e) { ok = false; }
      }
    }
    if (!ok) {
      node = ctx.createScriptProcessor(1024, 1, 1);
      node.onaudioprocess = e => {
        const d = e.inputBuffer.getChannelData(0);
        onBlock(new Float32Array(d), ctx.currentTime - d.length / ctx.sampleRate);
      };
    }
    src.connect(node); node.connect(sink);
    A.nodeType = ok ? 'worklet' : 'script';
    A.on = true;
    return true;
  };

  // Geplantes Abschalten abbrechen (eine neue Übung beginnt, solange das Mikro noch läuft)
  A.cancelStop = function () { if (stopTimer) { clearTimeout(stopTimer); stopTimer = null; } };
  A.stopMic = function (delay = 0) {
    if (stopTimer) clearTimeout(stopTimer);
    stopTimer = setTimeout(() => {
      stopTimer = null;
      if (!A.on) return;
      try { src.disconnect(); node.disconnect(); sink.disconnect(); } catch (e) { /* */ }
      if (A.stream) A.stream.getTracks().forEach(t => t.stop());
      A.stream = null; A.on = false; node = null; src = null;
    }, delay);
  };

  A.setSens = function (s) { A.sens = s; if (A.det) A.det.sens = s; };

  A.keepAwake = async function (on) {
    try {
      if (on && 'wakeLock' in navigator) { if (!wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } }
      else if (!on && wake) { await wake.release(); wake = null; }
    } catch (e) { wake = null; }
  };

  // Latenz messen: 8 Klicks abspielen und deren Echo (Lautsprecher) bzw. deine Anschläge (Kopfhörer) suchen
  A.calibrate = function (onProgress) {
    return new Promise(resolve => {
      const ctx = A.ctx, det = A.det, spb = 0.6, n = 8;
      const t0 = ctx.currentTime + 0.6, times = [];
      for (let i = 0; i < n; i++) { times.push(t0 + i * spb); S.click(t0 + i * spb, i === 0); }
      const startFrame = det.total;
      const end = t0 + n * spb + 0.4;
      const iv = setInterval(() => {
        if (onProgress) onProgress(Math.min(1, (ctx.currentTime - t0 + 0.6) / (n * spb + 1)));
        if (ctx.currentTime < end) return;
        clearInterval(iv);
        const offs = [];
        for (const o of det.onsets) {
          if (o.frame <= startFrame) continue;
          const t = A.frameTime(o.frame);
          let best = null;
          for (const c of times) { const d = t - c; if (d > -0.15 && d < 0.45 && (best === null || Math.abs(d) < Math.abs(best))) best = d; }
          if (best !== null) offs.push(best);
        }
        offs.sort((a, b) => a - b);
        resolve({ n: offs.length, latency: offs.length >= 4 ? offs[Math.floor(offs.length / 2)] : null, spread: offs.length >= 4 ? offs[offs.length - 1] - offs[0] : null });
      }, 50);
    });
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      if (A.ctx && A.ctx.state !== 'running') A.ctx.resume().catch(() => {});
      if (A.wantAwake) A.keepAwake(true);
    }
  });

  root.GTAudio = A;
})(typeof self !== 'undefined' ? self : this);
