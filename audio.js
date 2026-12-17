/* Sonido de la cripta, generado con Web Audio (sin archivos) */
const Sonido = (() => {
  let ac, master, ambiente, eco, ruido, gruñido, mudo = false, activo = true;
  let tPaso = 0, tGota = 2, tLatido = 0;

  const ganancia = (v, destino) => { const g = ac.createGain(); g.gain.value = v; g.connect(destino); return g; };
  const filtro = (type, f, Q, destino) => {
    const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = Q; n.connect(destino); return n;
  };
  const oscilador = (type, f, destino) => {
    const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.connect(destino); o.start(); return o;
  };
  const bucle = destino => {
    const s = ac.createBufferSource(); s.buffer = ruido; s.loop = true; s.connect(destino); s.start(); return s;
  };

  function iniciar() {
    if (ac) { if (ac.state === "suspended") ac.resume(); return; }
    const Contexto = window.AudioContext || window.webkitAudioContext;
    if (!Contexto) return;
    ac = new Contexto();
    const compresor = ac.createDynamicsCompressor();
    compresor.connect(ac.destination);
    master = ganancia(mudo ? 0 : 0.7, compresor);

    // Eco de piedra
    eco = ac.createDelay(1); eco.delayTime.value = 0.27;
    const retorno = ganancia(0.4, eco);
    eco.connect(filtro("lowpass", 1400, 0.7, retorno)); retorno.connect(master);

    ruido = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const datos = ruido.getChannelData(0);
    for (let i = 0; i < datos.length; i++) datos[i] = Math.random() * 2 - 1;

    // Zumbido grave desafinado y viento que sube y baja
    ambiente = ganancia(1, master);
    const grave = filtro("lowpass", 230, 4, ganancia(0.11, ambiente));
    oscilador("sawtooth", 55, grave); oscilador("sawtooth", 58.1, grave);
    oscilador("sine", 0.06, ganancia(90, grave.frequency));
    const viento = filtro("bandpass", 420, 6, ganancia(0.09, ambiente));
    bucle(viento);
    oscilador("sine", 0.11, ganancia(230, viento.frequency));

    // Gruñido de la sombra: su volumen depende de la distancia
    gruñido = ganancia(0, ambiente);
    const temblor = ganancia(0.6, gruñido);
    oscilador("sawtooth", 41, filtro("lowpass", 300, 8, temblor));
    oscilador("square", 9, ganancia(0.4, temblor.gain));
  }

  function envolvente(dur, vol, cuando, conEco) {
    const t = ac.currentTime + cuando, g = ganancia(0.0001, master);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (conEco) g.connect(eco);
    return [g, t];
  }
  function tono(f, hasta, dur, vol, { tipo = "sine", cuando = 0, conEco = true } = {}) {
    if (!ac) return;
    const [g, t] = envolvente(dur, vol, cuando, conEco), o = ac.createOscillator();
    o.type = tipo; o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(hasta, t + dur);
    o.connect(g); o.start(t); o.stop(t + dur);
  }
  function soplo(f, hasta, dur, vol, { Q = 2, cuando = 0, conEco = false } = {}) {
    if (!ac) return;
    const [g, t] = envolvente(dur, vol, cuando, conEco), s = ac.createBufferSource();
    const n = filtro("bandpass", f, Q, g);
    n.frequency.setValueAtTime(f, t); n.frequency.exponentialRampToValueAtTime(hasta, t + dur);
    s.buffer = ruido; s.connect(n); s.start(t, Math.random()); s.stop(t + dur);
  }

  return {
    iniciar,
    luz() { [880, 1320, 1760].forEach((f, i) => tono(f, f * 1.01, 0.5, 0.12, { cuando: i * 0.07 })); },
    // Caja de música en tono menor
    queso() { [440, 523, 659, 622, 880].forEach((f, i) => tono(f, f * 0.99, 0.7, 0.16, { tipo: "triangle", cuando: i * 0.14 })); },
    puerta() {
      soplo(300, 900, 0.7, 0.25, { Q: 18, conEco: true });
      tono(95, 40, 0.35, 0.3, { cuando: 0.55 });
    },
    fin(gano) {
      if (!ac) return;
      activo = false;
      ambiente.gain.setTargetAtTime(0, ac.currentTime, 0.3);
      if (gano) [262, 330, 392, 523, 659].forEach((f, i) => tono(f, f, 1.6, 0.14, { tipo: "triangle", cuando: i * 0.16 }));
      else {
        [220, 233, 311].forEach(f => tono(f, f / 6, 2.2, 0.16, { tipo: "sawtooth" }));
        soplo(2500, 80, 1.8, 0.4, { Q: 1, conEco: true });
      }
    },
    reiniciar() {
      activo = true;
      if (ac) ambiente.gain.setTargetAtTime(1, ac.currentTime, 0.5);
    },
    paso(dt, moviendo, luz, cercania) {
      if (!ac || !activo) return;
      gruñido.gain.setTargetAtTime(cercania * cercania * 0.35, ac.currentTime, 0.1);
      tPaso -= dt; tGota -= dt; tLatido -= dt;
      if (moviendo && tPaso <= 0) {            // uñitas de rata
        soplo(2800 + Math.random() * 1500, 1800, 0.05, 0.09, { Q: 5 });
        tPaso = 0.14;
      }
      if (tGota <= 0) {                        // goteras y, a veces, un chillido lejano
        if (Math.random() < 0.2) tono(2400, 3300, 0.12, 0.03, { tipo: "square" });
        else tono(1500 + Math.random() * 600, 500, 0.12, 0.09);
        tGota = 2 + Math.random() * 5;
      }
      const miedo = Math.max((35 - luz) / 35, cercania);
      if (miedo > 0.15 && tLatido <= 0) {      // latido cada vez más rápido
        tono(75, 40, 0.18, 0.5, { conEco: false });
        tono(62, 35, 0.2, 0.35, { cuando: 0.18, conEco: false });
        tLatido = 1.15 - Math.min(miedo, 1) * 0.65;
      }
    },
    alternar() {
      mudo = !mudo;
      if (ac) master.gain.value = mudo ? 0 : 0.7;
      return mudo;
    },
    pausar(oculto) { if (ac) oculto ? ac.suspend() : ac.resume(); }
  };
})();
