// A CIDADE EM 3D
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const TERRENO = 8;            // distância entre um prédio e outro (a rua passa no meio)
const FUNDO = new THREE.Color('#080d18');
const sorte = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }; // "aleatório" que sempre repete

// Os dois shaders dividem estes valores
const u = { tempo: { value: 0 }, nascer: { value: 0 }, fundo: { value: FUNDO }, neblina: { value: 0.012 }, foco: { value: -1 } };

const materialPredio = new THREE.ShaderMaterial({
  uniforms: u,
  vertexShader: `
    attribute vec3 cor; attribute vec4 dados; // dados: acesas, sorte, atraso, dono
    uniform float nascer; varying vec3 vPos, vNormal, vCor; varying vec4 vDados; varying float vTopo;
    void main() {
      vec4 p = instanceMatrix * vec4(position, 1.0);
      float k = clamp((nascer - dados.z) / 0.9, 0.0, 1.0);
      k = 1.0 - pow(1.0 - k, 4.0);               // sobe rápido e assenta devagar
      vTopo = (instanceMatrix * vec4(0.0, 1.0, 0.0, 1.0)).y;
      vPos = p.xyz; vNormal = normal; vCor = cor; vDados = dados;
      p.y *= k; gl_Position = projectionMatrix * viewMatrix * p;
    }`,
  fragmentShader: `
    varying vec3 vPos, vNormal, vCor; varying vec4 vDados; varying float vTopo;
    uniform vec3 fundo; uniform float neblina, foco, tempo;
    float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    void main() {
      float meu = step(0.0, vDados.w), aceso = abs(vDados.w - foco) < 0.5 ? 1.0 : 0.0;
      vec3 c = mix(vec3(0.0048, 0.0072, 0.0145), vec3(0.0085, 0.0120, 0.0230) + vCor * 0.007, meu) * (0.7 + vDados.y * 0.6);
      if (vNormal.y > 0.5) { c *= 1.5; }
      else {
        c *= 0.75 + 0.45 * abs(vNormal.x);
        float lado = abs(vNormal.x) > 0.5 ? vPos.z : vPos.x;
        vec2 q = vec2(lado / 0.62 + vDados.y * 9.0, vPos.y / 0.78), id = floor(q), f = fract(q), w = fwidth(q);
        float perto = clamp(1.5 - max(w.x, w.y) * 1.3, 0.0, 1.0);
        float janela = smoothstep(0.18, 0.18 + w.x, f.x) * (1.0 - smoothstep(0.82 - w.x, 0.82, f.x)) * smoothstep(0.24, 0.24 + w.y, f.y) * (1.0 - smoothstep(0.80 - w.y, 0.80, f.y));
        float r = h(id + floor(vDados.y * 97.0) + vNormal.xz * 3.0), ligada = step(1.0 - vDados.x, r);
        vec3 luz = mix(vec3(1.0, 0.66, 0.32), vec3(0.78, 0.88, 1.0), step(0.86, h(id + 5.0))) * (0.45 + 0.9 * h(id + 2.0));
        luz = mix(luz, luz * 0.55 + vCor * 0.75, meu * 0.55);
        float some = step(vPos.y, vTopo - 0.55) * smoothstep(0.1, 0.6, vPos.y);
        c += luz * mix(0.34 * vDados.x, janela * ligada, perto) * some * mix(0.55, 1.05, meu);
      }
      // faixa no topo com a cor da linguagem
      float faixa = smoothstep(vTopo - 0.26, vTopo - 0.20, vPos.y) * meu;
      c = mix(c, vCor * (1.15 + aceso * 0.7 + aceso * 0.25 * sin(tempo * 5.0)), faixa * (vNormal.y > 0.5 ? 0.045 : 1.0));
      c += vCor * aceso * 0.012;
      float z = distance(cameraPosition, vPos);
      gl_FragColor = vec4(mix(fundo, c, exp(-pow(z * neblina, 1.7))), 1.0);
    }`,
});

const materialChao = new THREE.ShaderMaterial({
  uniforms: u,
  vertexShader: `varying vec3 vPos; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vPos = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: `
    varying vec3 vPos; uniform vec3 fundo; uniform float neblina, tempo;
    float h(float n) { return fract(sin(n * 127.1) * 43758.5); }
    vec3 rua(float ao, float lado, float id) {
      vec3 c = vec3(0.010, 0.011, 0.018) * exp(-lado * lado * 0.8);
      float poste = abs(fract(ao / 4.0) - 0.5) * 4.0;
      c += vec3(1.0, 0.62, 0.28) * 0.11 * exp(-(poste * poste + pow(abs(lado) - 0.85, 2.0)) * 4.0);
      for (int k = 0; k < 2; k++) {               // carros: farol branco vai, lanterna vermelha volta
        float dir = k == 0 ? 1.0 : -1.0, v = (2.6 + 2.4 * h(id + float(k) * 9.0)) * dir;
        float q = (ao - tempo * v) / 15.0 + h(id * 3.0 + float(k)), f = (fract(q) - 0.5) * 15.0;
        float existe = step(0.55, h(floor(q) + id * 5.0));
        float corpo = exp(-pow(f * 2.8, 2.0)) + 0.2 * exp(-abs(f) * 1.4) * step(0.0, f * dir);
        c += (dir > 0.0 ? vec3(1.3, 1.25, 1.1) : vec3(1.5, 0.12, 0.08)) * corpo * exp(-pow((lado - dir * 0.36) * 7.0, 2.0)) * existe * 1.4;
      }
      return c;
    }
    void main() {
      vec2 p = vPos.xz / 8.0 + 0.5, id = floor(p + 0.5), s = (p - id) * 8.0;
      vec3 c = vec3(0.0028, 0.0042, 0.0085);
      if (abs(s.x) < 1.4) c += rua(vPos.z, s.x, id.x + 3.7) * (1.0 - smoothstep(1.0, 1.4, abs(s.x)));
      if (abs(s.y) < 1.4) c += rua(vPos.x, s.y, id.y + 91.3) * (1.0 - smoothstep(1.0, 1.4, abs(s.y)));
      float z = distance(cameraPosition, vPos);
      gl_FragColor = vec4(mix(fundo, c, exp(-pow(z * neblina, 1.7))), 1.0);
    }`,
});

export class Cidade {
  constructor(canvas, { aoEscolher, aoPassar }) {
    this.parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.render = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.render.setClearColor(FUNDO);
    this.cena = new THREE.Scene(); this.cena.background = FUNDO;
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.5, 900);
    this.controle = new OrbitControls(this.camera, canvas);
    Object.assign(this.controle, { enableDamping: true, dampingFactor: 0.06, enablePan: false, maxPolarAngle: 1.45, minPolarAngle: 0.25, autoRotate: !this.parado, autoRotateSpeed: 0.55 });
    this.controle.addEventListener('start', () => { this.controle.autoRotate = false; this.viagem = null; });

    const chao = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), materialChao); chao.rotation.x = -Math.PI / 2; this.cena.add(chao);
    this.cena.add(this.estrelas());

    const alvo = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    this.efeitos = new EffectComposer(this.render, alvo);
    this.efeitos.addPass(new RenderPass(this.cena, this.camera));
    this.brilho = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.30, 0.60, 0.80); this.efeitos.addPass(this.brilho);
    this.efeitos.addPass(new OutputPass());

    // clique e passagem do mouse (arrastar não conta como clique)
    this.raio = new THREE.Raycaster(); let ini = null;
    canvas.addEventListener('pointerdown', (e) => { ini = [e.clientX, e.clientY]; });
    canvas.addEventListener('pointerup', (e) => { if (ini && Math.hypot(e.clientX - ini[0], e.clientY - ini[1]) < 6) aoEscolher(this.oQueEsta(e)); ini = null; });
    canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !e.buttons) { const i = this.oQueEsta(e); canvas.style.cursor = i >= 0 ? 'pointer' : 'grab'; aoPassar(i); } });

    new ResizeObserver(() => this.ajustar()).observe(canvas.parentElement); this.ajustar();
    this.relogio = performance.now(); this.render.setAnimationLoop(() => this.quadro());
  }

  estrelas() {
    const n = 700, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = sorte(i) * 6.283, y = 0.10 + sorte(i + 0.3) * 0.85, r = Math.sqrt(1 - y * y); pos.set([Math.cos(a) * r * 420, y * 420, Math.sin(a) * r * 420], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return new THREE.Points(g, new THREE.PointsMaterial({ color: '#9fb4d8', size: 1.5, sizeAttenuation: false, transparent: true, opacity: 0.5 }));
  }

  // Constrói tudo de uma vez: um único objeto com várias cópias (rápido até no celular)
  construir(predios) {
    this.predios = predios;
    if (this.malha) { this.cena.remove(this.malha); this.malha.geometry.dispose(); this.malha.dispose(); }
    this.luzes?.forEach((l) => { this.cena.remove(l); l.geometry.dispose(); l.material.dispose(); });
    const blocos = [];
    predios.forEach((p, i) => {
      const px = p.x * TERRENO, pz = p.z * TERRENO, cor = new THREE.Color(p.cor), s = sorte(i + 1), atraso = 0.15 + Math.min(1.6, i * 0.07);
      const pos = (h, l, base = 0) => blocos.push({ x: px, z: pz, y: base, h, l, cor, dados: [p.acesas, s, atraso, i] });
      if (p.altura > 9) { pos(p.altura * 0.62, 4.7); pos(p.altura, 3.3); } else if (p.altura > 5) { pos(p.altura * 0.45, 5); pos(p.altura, 4); } else pos(p.altura, 4.4);
    });
    // vizinhança apagada: dá escala e mostra que a cidade cresce a cada projeto novo
    const meus = new Set(predios.map((p) => `${p.x},${p.z}`)), raio = Math.max(8, Math.ceil(Math.sqrt(predios.length) / 2) + 7), cinza = new THREE.Color('#000');
    for (let x = -raio; x <= raio; x++) for (let z = -raio; z <= raio; z++) {
      const s = sorte(x * 57 + z * 131 + 7); if (meus.has(`${x},${z}`) || Math.hypot(x, z) > raio + 0.5 || s < 0.1) continue;
      blocos.push({ x: x * TERRENO, z: z * TERRENO, y: 0, h: 0.8 + s * 2.1, l: 3.4 + sorte(s * 99) * 1.6, cor: cinza, dados: [0.07, s, 0.0, -1] });
    }
    const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
    this.malha = new THREE.InstancedMesh(geo, materialPredio, blocos.length); this.donos = blocos.map((b) => b.dados[3]);
    const m = new THREE.Matrix4(), cores = new Float32Array(blocos.length * 3), dados = new Float32Array(blocos.length * 4);
    blocos.forEach((b, i) => { m.makeScale(b.l, b.h, b.l).setPosition(b.x, b.y, b.z); this.malha.setMatrixAt(i, m); cores.set([b.cor.r, b.cor.g, b.cor.b], i * 3); dados.set(b.dados, i * 4); });
    geo.setAttribute('cor', new THREE.InstancedBufferAttribute(cores, 3)); geo.setAttribute('dados', new THREE.InstancedBufferAttribute(dados, 4));
    this.malha.computeBoundingSphere(); this.cena.add(this.malha);

    // estrelas no GitHub viram um feixe de luz no topo
    this.luzes = predios.filter((p) => p.estrelas > 0).map((p) => {
      const h = 5 + 5 * Math.log10(1 + p.estrelas), g = new THREE.CylinderGeometry(0.07, 0.32, h, 12, 1, true); g.translate(0, h / 2, 0);
      const l = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color('#ffe9a8') }, nascer: u.nascer },
        vertexShader: 'varying float v; void main(){ v = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying float v; uniform vec3 c; uniform float nascer; void main(){ gl_FragColor = vec4(c * pow(1.0 - v, 1.8) * 0.5 * smoothstep(1.6, 2.6, nascer), 1.0); }' }));
      l.position.set(p.x * TERRENO, p.altura, p.z * TERRENO); this.cena.add(l); return l;
    });

    this.aneis = Math.max(1, ...predios.map((p) => Math.max(Math.abs(p.x), Math.abs(p.z)))); this.maior = predios[0]?.altura ?? 3;
    u.nascer.value = this.parado ? 9 : 0; u.foco.value = -1; this.verTudo(true);
  }

  // Distância em que a cidade inteira cabe, seja tela larga ou de celular em pé
  distanciaIdeal() {
    const raio = (this.aneis + 0.9) * TERRENO * 1.25 + 2, meio = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    return Math.max(raio / (meio * Math.min(1.15, this.camera.aspect)), this.maior * 2.6) * 1.08;
  }
  verTudo(jaChegou = false) {
    if (!this.predios) return;
    const d = this.distanciaIdeal(), dir = new THREE.Vector3(0.62, 0.42, 0.78).normalize(), alvo = new THREE.Vector3(0, this.maior * 0.30, 0);
    this.controle.minDistance = 9; this.controle.maxDistance = d * 1.9; u.neblina.value = 0.55 / (d * 1.25);
    this.irPara(dir.multiplyScalar(d).add(alvo), alvo, jaChegou); u.foco.value = -1; this.controle.autoRotate = !this.parado;
  }
  focar(i) {
    const p = this.predios[i], alvo = new THREE.Vector3(p.x * TERRENO, p.altura * 0.55, p.z * TERRENO), dir = this.camera.position.clone().sub(this.controle.target); dir.y = 0; dir.normalize();
    const d = Math.max(17, p.altura * 2.1) / Math.min(1, this.camera.aspect * 1.25);
    this.irPara(alvo.clone().add(dir.multiplyScalar(d * 0.86)).add(new THREE.Vector3(0, d * 0.42 + p.altura * 0.2, 0)), alvo); u.foco.value = i; this.controle.autoRotate = false;
  }
  irPara(pos, alvo, direto = false) {
    if (direto || this.parado) { this.camera.position.copy(pos); this.controle.target.copy(alvo); this.viagem = null; this.controle.update(); return; }
    this.viagem = { t: 0, de: this.camera.position.clone(), deAlvo: this.controle.target.clone(), pos, alvo };
  }

  oQueEsta(e) {
    if (!this.malha) return -1;
    const r = this.render.domElement.getBoundingClientRect();
    this.raio.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera);
    const achado = this.raio.intersectObject(this.malha)[0]; return achado ? this.donos[achado.instanceId] : -1;
  }
  // Onde o topo de um prédio aparece na tela (para colocar o nome)
  naTela(i) {
    const p = this.predios[i], v = new THREE.Vector3(p.x * TERRENO, p.altura + 0.8, p.z * TERRENO), d = v.distanceTo(this.camera.position); v.project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * this.largura, y: (-v.y * 0.5 + 0.5) * this.alturaTela, visivel: v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1, d };
  }

  ajustar() {
    const { clientWidth: l, clientHeight: a } = this.render.domElement.parentElement; if (!l || !a) return;
    this.largura = l; this.alturaTela = a; const pr = Math.min(devicePixelRatio, 1.75);
    this.render.setPixelRatio(pr); this.render.setSize(l, a, false); this.efeitos.setPixelRatio(pr); this.efeitos.setSize(l, a); this.brilho.setSize(l * pr / 2, a * pr / 2);
    this.camera.aspect = l / a; this.camera.updateProjectionMatrix();
    this.camera.setViewOffset(l, a, 0, l > 760 ? a * 0.03 : a * 0.06, l, a); // sobe um pouco a cidade, porque o texto fica embaixo
  }
  quadro() {
    const agora = performance.now(), dt = Math.min(0.05, (agora - this.relogio) / 1000); this.relogio = agora;
    if (!this.parado) u.tempo.value += dt; u.nascer.value += dt;
    if (this.viagem) {
      const v = this.viagem; v.t = Math.min(1, v.t + dt / 1.1); const k = v.t < 0.5 ? 4 * v.t ** 3 : 1 - (-2 * v.t + 2) ** 3 / 2;
      this.camera.position.lerpVectors(v.de, v.pos, k); this.controle.target.lerpVectors(v.deAlvo, v.alvo, k); if (v.t >= 1) this.viagem = null;
    }
    this.controle.update(dt); this.efeitos.render(dt); this.aoDesenhar?.();
  }

  // Foto 1080x1350 (formato que ocupa mais espaço no feed)
  fotografar(L = 1080, A = 1350) {
    const antes = { pos: this.camera.position.clone(), alvo: this.controle.target.clone() }, foco = u.foco.value, nascer = u.nascer.value;
    this.render.setPixelRatio(1); this.efeitos.setPixelRatio(1); this.render.setSize(L, A, false); this.efeitos.setSize(L, A); this.camera.clearViewOffset(); this.camera.aspect = L / A; this.camera.updateProjectionMatrix();
    const dir = antes.pos.clone().sub(antes.alvo).setY(0).normalize(), d = this.distanciaIdeal(); u.foco.value = -1; u.nascer.value = 99;
    this.controle.target.set(0, this.maior * 0.42, 0); this.camera.position.copy(dir.multiplyScalar(d * 0.80)).add(new THREE.Vector3(0, d * 0.40, 0)); this.camera.lookAt(this.controle.target);
    this.efeitos.render(0);
    const c = document.createElement('canvas'); c.width = L; c.height = A; c.getContext('2d').drawImage(this.render.domElement, 0, 0, L, A);
    u.foco.value = foco; u.nascer.value = nascer; this.camera.position.copy(antes.pos); this.controle.target.copy(antes.alvo); this.ajustar(); return c;
  }
}
