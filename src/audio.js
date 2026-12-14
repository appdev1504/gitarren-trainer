/* GuitarPal · Audio-Kontext, Mikrofon, Zeitbasis, Wake Lock */
(function (root) {
  'use strict';
  const D = root.GTDSP, S = root.GTSynth;
  const A = { ctx: null, det: null, stream: null, on: false, latency: 0.06, listeners: new Set() };
  let node = null, src = null, sink = null, lastFrame = 0, lastTime = 0, wake = null, stopTimer = null;

  const WORKLET = /*WORKLET*/'';

  // iOS (Safari ab 16.4): Audio-Sitzung passend setzen. 'playback' spielt auch bei Stummschalter,
  // 'play-and-record' vor dem Mikro, danach wieder 'playback' (sonst bleibt die Lautstärke halbiert).
  function session(type) {
    try { if (navigator.audioSession && navigator.audioSession.type !== type) navigator.audioSession.type = type; } catch (e) { /* */ }
  }
  A.lost = null; // Rückruf, wenn iOS das Mikro unterbricht

  // Muss synchron in einem Tipp-Handler laufen (iOS)
  A.unlock = function () {
    if (!A.ctx) {
      if (!A.on) session('playback');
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
  // Umkehrung: Welches Mikrofon-Sample gehört zu einem Anschlag, der zur AudioContext-Zeit t gespielt wurde?
  A.frameAt = t => Math.round(lastFrame + (t + A.latency - lastTime) * A.det.sr);

  A.startMic = async function () {
    if (stopTimer) { clearTimeout(stopTimer); stopTimer = null; }
    if (A.on) return true;
    A.unlock();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('nomedia');
    session('play-and-record');
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 }
    });
    A.stream = stream;
    // iOS beendet oder stummt die Aufnahme z. B. bei Anrufen, Siri oder im Hintergrund
    const track = stream.getAudioTracks()[0];
    if (track) {
      track.addEventListener('ended', () => { if (A.stream === stream) { A.on = false; A.stream = null; if (A.lost) A.lost('ended'); } });
      track.addEventListener('mute', () => { A.muted = true; });
      track.addEventListener('unmute', () => { A.muted = false; });
    }
    const ctx = A.ctx;
    if (ctx.state !== 'running') await ctx.resume().catch(() => {});
    src = ctx.createMediaStreamSource(stream);
    // Detektor behalten, wenn das Mikro nach einer Unterbrechung neu startet: laufende Prüfungen arbeiten einfach weiter
    if (!A.det || A.det.sr !== ctx.sampleRate) A.det = new D.Detector(ctx.sampleRate);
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
      const st = A.stream;
      A.stream = null; A.on = false; node = null; src = null;
      if (st) st.getTracks().forEach(t => t.stop());
      session('playback');
    }, delay);
  };

  A.setSens = function (s) { A.sens = s; if (A.det) A.det.sens = s; };

  // Bildschirm anlassen. iOS als Home-Bildschirm-App ignoriert die Wake-Lock-API vor iOS 18.4,
  // deshalb dort zusätzlich ein winziges stummes Video in Schleife.
  const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let vid = null;
  function videoAwake(on) {
    if (!IOS) return;
    if (on) {
      if (!vid) {
        vid = document.createElement('video');
        vid.setAttribute('playsinline', ''); vid.setAttribute('muted', ''); vid.muted = true; vid.loop = true;
        vid.setAttribute('aria-hidden', 'true');
        vid.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0.01;pointer-events:none;left:0;bottom:0';
        vid.src = 'data:video/mp4;base64,AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAMpbW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAB9AAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAlN0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAB9AAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAABAAAAAQAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAfQAAAAAAABAAAAAAHLbWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAABAAAAAgABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAABdm1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAATZzdGJsAAAAtnN0c2QAAAAAAAAAAQAAAKZhdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAABAAEABIAAAASAAAAAAAAAABFUxhdmM2MC4zMS4xMDIgbGlieDI2NAAAAAAAAAAAAAAAGP//AAAALGF2Y0MBQsAe/+EAFWdCwB7aewEQAAADABAAAAMAIPFi6gEABGjOPIAAAAAQcGFzcAAAAAEAAAABAAAAFGJ0cnQAAAAAAAAKaAAACmgAAAAYc3R0cwAAAAAAAAABAAAAAgAAQAAAAAAUc3RzcwAAAAAAAAABAAAAAQAAABxzdHNjAAAAAAAAAAEAAAABAAAAAgAAAAEAAAAcc3RzegAAAAAAAAAAAAAAAgAAApEAAAAJAAAAFHN0Y28AAAAAAAAAAQAAA1kAAABidWR0YQAAAFptZXRhAAAAAAAAACFoZGxyAAAAAAAAAABtZGlyYXBwbAAAAAAAAAAAAAAAAC1pbHN0AAAAJal0b28AAAAdZGF0YQAAAAEAAAAATGF2ZjYwLjE2LjEwMAAAAAhmcmVlAAACom1kYXQAAAJ8BgX//3jcRem95tlIt5Ys2CDZI+7veDI2NCAtIGNvcmUgMTY0IHIzMTA4IDMxZTE5ZjkgLSBILjI2NC9NUEVHLTQgQVZDIGNvZGVjIC0gQ29weWxlZnQgMjAwMy0yMDIzIC0gaHR0cDovL3d3dy52aWRlb2xhbi5vcmcveDI2NC5odG1sIC0gb3B0aW9uczogY2FiYWM9MCByZWY9MSBkZWJsb2NrPTE6LTM6LTMgYW5hbHlzZT0weDE6MHgxIG1lPWhleCBzdWJtZT0yIHBzeT0xIHBzeV9yZD0yLjAwOjAuNzAgbWl4ZWRfcmVmPTAgbWVfcmFuZ2U9MTYgY2hyb21hX21lPTEgdHJlbGxpcz0wIDh4OGRjdD0wIGNxbT0wIGRlYWR6b25lPTIxLDExIGZhc3RfcHNraXA9MSBjaHJvbWFfcXBfb2Zmc2V0PTAgdGhyZWFkcz0xIGxvb2thaGVhZF90aHJlYWRzPTEgc2xpY2VkX3RocmVhZHM9MCBucj0wIGRlY2ltYXRlPTEgaW50ZXJsYWNlZD0wIGJsdXJheV9jb21wYXQ9MCBzdGl0Y2hhYmxlPTEgY29uc3RyYWluZWRfaW50cmE9MCBiZnJhbWVzPTAgd2VpZ2h0cD0wIGtleWludD0yNTAga2V5aW50X21pbj0xIHNjZW5lY3V0PTQwIGludHJhX3JlZnJlc2g9MCByY19sb29rYWhlYWQ9MTAgcmM9Y3JmIG1idHJlZT0xIGNyZj01MS4wIHFjb21wPTAuNjAgcXBtaW49MCBxcG1heD02OSBxcHN0ZXA9NCBpcF9yYXRpbz0xLjQwIGFxPTE6MS4yMACAAAAADWWIhM5///w9FAAECP4AAAAFQZohTnU=';
        document.body.appendChild(vid);
      }
      const pr = vid.play(); if (pr && pr.catch) pr.catch(() => {});
    } else if (vid) vid.pause();
  }
  A.keepAwake = async function (on) {
    videoAwake(on);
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
