"use strict";

/* ============================================================================
   SF Photo Frame — Core Engine
   ------------------------------------------------------------------------
   PERSON_SAFE = true
   ・顔検出／人物セグメンテーションは導入しない。
   ・人物写真そのものに大きなUV変形（モーフィング）は掛けない。
   ・エフェクトは 背景 → 前景光 → 粒子 → グロー → マスク の合成で表現する。
   ・通信機能なし（画像はローカルのフォルダから File System Access API /
     <input webkitdirectory> のみで読み込む。ネットワーク通信は一切行わない）。
   各エフェクトの実体は js/01.js 〜 js/10.js が window.TRANSITIONS に登録する。
   ============================================================================ */

const PERSON_SAFE = true;

const CONFIG = {
  transitionDurationMs: 3000, // 1回の切替アニメーションの長さ
  cycleMinMs: 7000,           // 切替テンポ(最短)
  cycleMaxMs: 9000,           // 切替テンポ(最長)
  dbName: "photoframe-db",
  dbStore: "handles",
  clockStorageKey: "photoframe.clockOn",
};

/* ---------------------------------------------------------------------------
   共有 GLSL
--------------------------------------------------------------------------- */
const GLSL_VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main(){
  // UVのY軸（上下）を反転させて、各エフェクトのY軸計算（上が1、下が0）と一致させる
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

// 各エフェクトファイルはこの後に続く形で `vec3 effect(...)` を定義する。
const GLSL_PRELUDE = `
precision highp float;
varying vec2 vUv;

uniform sampler2D texA;
uniform sampler2D texB;

uniform float uTime;      // アニメーション用時間パラメータ

uniform float uProgress;   // 0..1 (イージング済み)
uniform float uAspect;     // 画面の縦横比 (w/h)
uniform float uAspectA;    // texA 画像の縦横比
uniform float uAspectB;    // texB 画像の縦横比
uniform float uSeed;       // このトランジション固有の乱数シード 0..1
uniform float uPersonSafe; // 1.0 = 人物保護モード有効

float hash21(vec2 p){
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p){
  vec2 i = floor(p);
  vec2 f = fract(p);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

// スクリーン合成（加算より白飛び・肌色破壊が起きにくい）
vec3 screenBlend(vec3 base, vec3 light){
  return 1.0 - (1.0 - base) * (1.0 - light);
}

// 画像を「cover」でフィットさせるためのUV補正
vec2 coverUv(vec2 uv, float canvasAspect, float imgAspect){
  vec2 scale = vec2(1.0);
  if(canvasAspect < imgAspect){
    scale.y = imgAspect / canvasAspect;
  } else {
    scale.x = canvasAspect / imgAspect;
  }
  return (uv - 0.5) * scale + 0.5;
}

// 顔がある可能性が高い画面中央を避けた4隅寄りの起点（顔検出は行わないための簡易回避策）
vec2 offCenterPoint(float seed){
  float idx = floor(fract(seed * 13.17) * 4.0);
  if(idx < 1.0) return vec2(0.24, 0.30);
  if(idx < 2.0) return vec2(0.76, 0.30);
  if(idx < 3.0) return vec2(0.24, 0.74);
  return vec2(0.76, 0.74);
}
`;

const GLSL_MAIN = `
// 元画像から「抽象的な色データ」のみを抽出する関数
vec3 extractAbstractColor(sampler2D tex, vec2 uv) {
  vec3 col = vec3(0.0);
  vec2 center = vec2(0.5);
  
  col += texture2D(tex, center + (uv - 0.5) * 0.1).rgb * 0.25;
  col += texture2D(tex, vec2(0.2, 0.2)).rgb * 0.09;
  col += texture2D(tex, vec2(0.8, 0.2)).rgb * 0.09;
  col += texture2D(tex, vec2(0.2, 0.8)).rgb * 0.09;
  col += texture2D(tex, vec2(0.8, 0.8)).rgb * 0.09;
  col += texture2D(tex, vec2(0.5, 0.2)).rgb * 0.10;
  col += texture2D(tex, vec2(0.5, 0.8)).rgb * 0.10;
  col += texture2D(tex, vec2(0.2, 0.5)).rgb * 0.10;
  col += texture2D(tex, vec2(0.8, 0.5)).rgb * 0.10;

  float luma = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(luma), col, 1.4); 

  return col;
}

// 光学フィルム的な滑らかさを持つシネマティック・クロスディゾルブ関数
vec3 opticalDissolve(vec3 cA, vec3 cB, float p) {
  // 輝度（明るさ）に基づいた光学溶融
  float lA = dot(cA, vec3(0.2126, 0.7152, 0.0722));
  float lB = dot(cB, vec3(0.2126, 0.7152, 0.0722));
  
  // ガンマ補正を模したリニア演算領域でのミキシング（フィルム感触の向上）
  vec3 cA_lin = pow(cA, vec3(2.2));
  vec3 cB_lin = pow(cB, vec3(2.2));
  
  // 明暗に依存したイージング調整（明るい部分が自然に残り、暗部が先に溶ける）
  float mixFactor = smoothstep(0.0, 1.0, p);
  vec3 mixedLin = mix(cA_lin, cB_lin, mixFactor);
  
  return pow(mixedLin, vec3(1.0 / 2.2));
}

// サイバー背景＆エナジーフロー生成関数（呼吸感をuProgressと同期）
vec3 renderCyberBg(vec2 uv, vec3 baseColor, float time, float progress) {
  // 1. 画像切り替え(progress)の山なり（0.0 → 1.0 (ピーク) → 0.0）に合わせて呼吸させる
  float pulsePeak = sin(progress * 3.14159265);
  float pulse = 0.4 + 0.6 * pulsePeak;
  
  // 2. エナジーフロー（多層流体ノイズ）
  vec2 st = uv * vec2(uAspect, 1.0);
  
  vec2 q = vec2(0.0);
  q.x = noise(st * 2.5 + vec2(time * 0.15, time * 0.1));
  q.y = noise(st * 2.5 + vec2(time * 0.1, time * 0.2));

  vec2 r = vec2(0.0);
  r.x = noise(st * 3.0 + 1.0 * q + vec2(time * 0.2, time * 0.15));
  r.y = noise(st * 3.0 + 1.0 * q + vec2(time * 0.1, time * 0.25));

  float f = noise(st * 4.0 + r);
  float energyFlow = smoothstep(0.1, 0.9, f);

  // 3. 漂う微細粒子（たまに光る）
  vec2 pUv = st * 25.0;
  vec2 pId = floor(pUv);
  vec2 pGv = fract(pUv) - 0.5;
  float pHash = hash21(pId);
  float pY = fract(pHash + time * 0.08);
  float pDist = length(pGv - vec2(0.0, (pY - 0.5) * 1.2));
  
  float pSparkle = sin(time * 3.0 + pHash * 6.28) * 0.5 + 0.5;
  float particle = smoothstep(0.05, 0.0, pDist) * step(0.85, pHash) * pSparkle;
  
  // 4. カラー指定（RGB変換値）
  vec3 cyan = vec3(0.0, 0.702, 0.859);
  vec3 purple = vec3(0.635, 0.012, 0.847);
  
  // 流体ノイズに合わせて2色を混色
  vec3 flowCol = mix(cyan, purple, r.x);
  
  // 元写真の抽象色(baseColor)とメインカラー(#00b3db, #a203d8)を組み合わせる
  vec3 bgWithPhoto = mix(baseColor * 0.4, flowCol, 0.6);
  vec3 finalBg = bgWithPhoto * (0.3 + pulse * 0.2) + flowCol * energyFlow * 0.65 * pulse;
  
  // 微粒子（#00b3db寄りのハイライト光）
  finalBg += cyan * particle * 0.8;
  
  return finalBg;
}

void main(){
  vec2 uvA = coverUv(vUv, uAspect, uAspectA);
  vec2 uvB = coverUv(vUv, uAspect, uAspectB);
  vec4 a = texture2D(texA, uvA);
  vec4 b = texture2D(texB, uvB);

  // --- 写真の境界ぼかし（フェード）処理 ---
  float edgeWidth = 0.05;
  
  float maskA_x = smoothstep(0.0, edgeWidth, uvA.x) * smoothstep(1.0, 1.0 - edgeWidth, uvA.x);
  float maskA_y = smoothstep(0.0, edgeWidth, uvA.y) * smoothstep(1.0, 1.0 - edgeWidth, uvA.y);
  float inA = maskA_x * maskA_y;

  float maskB_x = smoothstep(0.0, edgeWidth, uvB.x) * smoothstep(1.0, 1.0 - edgeWidth, uvB.x);
  float maskB_y = smoothstep(0.0, edgeWidth, uvB.y) * smoothstep(1.0, 1.0 - edgeWidth, uvB.y);
  float inB = maskB_x * maskB_y;

  // 写真領域マスク（トランジションの進行に合わせて補間）
  float photoMask = mix(inA, inB, uProgress);

  // 元画像から形を消し「抽象的な色データ」のみを取得
  vec3 bgBaseA = extractAbstractColor(texA, vUv);
  vec3 bgBaseB = extractAbstractColor(texB, vUv);

  // 余白領域用エナジーフロー背景
  vec3 bgA = renderCyberBg(vUv, bgBaseA, uTime, uProgress);
  vec3 bgB = renderCyberBg(vUv, bgBaseB, uTime + 10.0, uProgress);

  // 写真と抽象背景をスムーズに合成
  a.rgb = mix(bgA, a.rgb, inA);
  b.rgb = mix(bgB, b.rgb, inB);

  // 1. 各エフェクト描画
  vec3 effectCol = effect(vUv, a, b, uProgress, uAspect, uSeed, uPersonSafe);

  // 【滑らかさの追求】極上のシネマティック・ブレンド
  // 単純な直線補間ではなく、極めて滑らかなS字曲線（Quintic interpolation）で接続
  float smoothBlend = uProgress * uProgress * uProgress * (uProgress * (uProgress * 6.0 - 15.0) + 10.0);
  vec3 rawImage = opticalDissolve(a.rgb, b.rgb, uProgress);
  
  // 各エフェクトと光学ディゾルブを滑らかに融合
  float effectWeight = sin(uProgress * 3.14159265);
  vec3 col = mix(rawImage, effectCol, effectWeight * 0.85);

  // ============================================================
  // 【調整】網掛けの間隔を「半分（2倍の細かさ）」に変更
  // ============================================================
  vec3 cyan = vec3(0.0, 0.702, 0.859);
  vec3 purple = vec3(0.635, 0.012, 0.847);

  // 1. すりガラス屈折
  vec2 glassNoiseUv = vUv * vec2(180.0, 420.0); 
  vec2 glassOffset = vec2(
    hash21(glassNoiseUv + uTime * 0.005) - 0.5,
    hash21(glassNoiseUv + 50.0) - 0.5
  ) * vec2(0.0015, 0.0004);
  
  col = mix(col, col + glassOffset.xyx * 1.5, 0.2);

  // 2. 横線スキャンライン（★間隔を半分＝周波数を320.0→640.0へ倍増）
  float lineY = abs(sin(vUv.y * 640.0));
  float horizLine = smoothstep(0.15, 0.85, lineY) * 0.03;

  vec3 lineCol = mix(cyan, purple, vUv.y);
  
  // (1.0 - photoMask) で写真領域を除外して背景だけに適用
  col += lineCol * horizLine * (1.0 - photoMask);

  // 3. 全体の極微小なザラつき（すりガラス質感）
  float frostGrain = hash21(floor(vUv * vec2(480.0, 270.0)) + vec2(uTime * 0.01));
  col += vec3(frostGrain) * 0.018;

  // 4. サイバーVignette（周辺減光）
  vec2 vigUv = vUv * (1.0 - vUv.yx);
  float vig = vigUv.x * vigUv.y * 15.0;
  vig = clamp(pow(vig, 0.25), 0.0, 1.0);
  col *= mix(0.75, 1.0, vig);

  gl_FragColor = vec4(col, 1.0);
}
`;

// 静止表示用（トランジション中でない間、負荷を最小に保つ）
const GLSL_IDENTITY_EFFECT = `
vec3 effect(vec2 uv, vec4 a, vec4 b, float p, float aspect, float seed, float personSafe){
  return b.rgb;
}
`;

/* ---------------------------------------------------------------------------
   WebGL ヘルパー
--------------------------------------------------------------------------- */
function compileShader(gl, type, src){
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if(!gl.getShaderParameter(s, gl.COMPILE_STATUS)){
    console.error("[shader compile error]", gl.getShaderInfoLog(s));
  }
  return s;
}

function buildProgram(gl, effectGlsl){
  const vert = compileShader(gl, gl.VERTEX_SHADER, GLSL_VERT);
  const fragSrc = GLSL_PRELUDE + effectGlsl + GLSL_MAIN;
  const frag = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  const program = gl.createProgram();
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program, gl.LINK_STATUS)){
    console.error("[program link error]", gl.getProgramInfoLog(program));
  }
  const locs = {
    aPos: gl.getAttribLocation(program, "aPos"),
    texA: gl.getUniformLocation(program, "texA"),
    texB: gl.getUniformLocation(program, "texB"),
    uTime: gl.getUniformLocation(program, "uTime"),
    uProgress: gl.getUniformLocation(program, "uProgress"),
    uAspect: gl.getUniformLocation(program, "uAspect"),
    uAspectA: gl.getUniformLocation(program, "uAspectA"),
    uAspectB: gl.getUniformLocation(program, "uAspectB"),
    uSeed: gl.getUniformLocation(program, "uSeed"),
    uPersonSafe: gl.getUniformLocation(program, "uPersonSafe"),
  };
  return { program, locs };
}

// 5次方程式イージング（非常に滑らかな加減速）
function easeInOutQuint(t) {
  return t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;
}

function isImageFile(name){
  return /\.(jpe?g|png|webp|gif|bmp)$/i.test(name);
}

/* ---------------------------------------------------------------------------
   IndexedDB（前回選択したフォルダの handle を保存するだけ。通信は行わない）
--------------------------------------------------------------------------- */
function openDB(){
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(CONFIG.dbName, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(CONFIG.dbStore);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function saveHandleToDB(handle){
  try{
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(CONFIG.dbStore, "readwrite");
      tx.objectStore(CONFIG.dbStore).put(handle, "lastFolder");
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  }catch(e){ console.warn("handle save failed", e); }
}
async function loadHandleFromDB(){
  try{
    const db = await openDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(CONFIG.dbStore, "readonly");
      const req = tx.objectStore(CONFIG.dbStore).get("lastFolder");
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  }catch(e){ return null; }
}

/* ---------------------------------------------------------------------------
   PhotoFrameApp 本体
--------------------------------------------------------------------------- */
const PhotoFrameApp = (function(){

  let gl, canvas, quadBuf;
  let programs = {};          // id -> {program, locs}
  let lastEffectId = null;

  const state = {
    playlist: [],              // FileSystemFileHandle[] または File[]
    playlistKind: null,        // 'handles' | 'files'
    order: [],                 // シャッフル済みインデックス列
    orderPos: 0,
    curTex: null,               // {tex, aspect}
    nextTex: null,              // {tex, aspect} | null
    transitioning: false,
    transStart: 0,
    seed: 0,
    scheduledTimer: null,
    running: false,
  };

  function resize(){
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(window.innerWidth * dpr);
    const h = Math.round(window.innerHeight * dpr);
    if(canvas.width !== w || canvas.height !== h){
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
  }

  function setupGL(){
    canvas = document.getElementById("stage");
    gl = canvas.getContext("webgl", { antialias: true, alpha: false, preserveDrawingBuffer: false })
      || canvas.getContext("experimental-webgl");
    if(!gl){
      document.getElementById("hint").textContent = "このブラウザはWebGLに対応していません。";
      return false;
    }
    quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);

    // 各トランジションのプログラムを事前コンパイル（切替時のカクつきを防ぐ）
    const list = window.TRANSITIONS || [];
    list.sort((a,b) => a.id - b.id).forEach(t => {
      programs[t.id] = buildProgram(gl, t.glsl);
    });
    programs.identity = buildProgram(gl, GLSL_IDENTITY_EFFECT);

    resize();
    window.addEventListener("resize", resize);
    document.addEventListener("fullscreenchange", resize);
    return true;
  }

  function drawTexture(programInfo, texA, texB, aspectA, aspectB, progress, seed, time){
    const { program, locs } = programInfo;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.enableVertexAttribArray(locs.aPos);
    gl.vertexAttribPointer(locs.aPos, 2, gl.FLOAT, false, 0, 0);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texA);
    gl.uniform1i(locs.texA, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texB);
    gl.uniform1i(locs.texB, 1);

    gl.uniform1f(locs.uTime, time);
    gl.uniform1f(locs.uProgress, progress);
    gl.uniform1f(locs.uAspect, canvas.width / canvas.height);
    gl.uniform1f(locs.uAspectA, aspectA);
    gl.uniform1f(locs.uAspectB, aspectB);
    gl.uniform1f(locs.uSeed, seed);
    gl.uniform1f(locs.uPersonSafe, PERSON_SAFE ? 1.0 : 0.0);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function renderFrame(now){
    requestAnimationFrame(renderFrame);
    if(!state.curTex) return;
    const time = now * 0.001; // 秒単位の時間 
    if(state.transitioning && state.nextTex){
      const t = Math.min(1, (now - state.transStart) / CONFIG.transitionDurationMs);
      const p = easeInOutQuint(t); // 極上の滑らかさを持つイージング関数を適用
      const programInfo = programs[state.effectId] || programs.identity;
      drawTexture(programInfo, state.curTex.tex, state.nextTex.tex, state.curTex.aspect, state.nextTex.aspect, p, state.seed, time);
      if(t >= 1){
        completeTransition();
      }
    } else {
      drawTexture(programs.identity, state.curTex.tex, state.curTex.tex, state.curTex.aspect, state.curTex.aspect, 0, 0, time);
    }
  }

  function completeTransition(){
    state.transitioning = false;
    const oldTex = state.curTex;
    state.curTex = state.nextTex;
    state.nextTex = null;
    if(oldTex && oldTex.tex) gl.deleteTexture(oldTex.tex);
    preloadNext();
    scheduleNextTransition();
  }

  /* ------------------------- テクスチャ読み込み ------------------------- */
  async function bitmapFromEntry(entry){
    const file = (entry.getFile) ? await entry.getFile() : entry;
    return await createImageBitmap(file);
  }

  function uploadTexture(bitmap){
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);

    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);

    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const aspect = bitmap.width / bitmap.height;
    if(bitmap.close) bitmap.close();
    return { tex, aspect };
  }

  function nextPlaylistEntry(){
    if(state.order.length === 0) return null;
    if(state.orderPos >= state.order.length){
      shuffleOrder();
    }
    const idx = state.order[state.orderPos];
    state.orderPos++;
    return state.playlist[idx];
  }

  function shuffleOrder(){
    const n = state.playlist.length;
    const arr = Array.from({length:n}, (_,i)=>i);
    for(let i = n-1; i>0; i--){
      const j = Math.floor(Math.random()*(i+1));
      [arr[i],arr[j]] = [arr[j],arr[i]];
    }
    if(state.order.length && arr[0] === state.order[state.order.length-1] && n > 1){
      [arr[0], arr[1]] = [arr[1], arr[0]];
    }
    state.order = arr;
    state.orderPos = 0;
  }

  async function preloadNext(){
    const entry = nextPlaylistEntry();
    if(!entry) return;
    try{
      const bitmap = await bitmapFromEntry(entry);
      state.nextTex = uploadTexture(bitmap);
    }catch(e){
      console.warn("画像の読み込みに失敗しました。スキップします。", e);
      preloadNext();
    }
  }

  function scheduleNextTransition(){
    if(state.scheduledTimer) clearTimeout(state.scheduledTimer);
    if(state.playlist.length < 2) return;
    const wait = CONFIG.cycleMinMs + Math.random() * (CONFIG.cycleMaxMs - CONFIG.cycleMinMs);
    state.scheduledTimer = setTimeout(startTransition, wait);
  }

  function startTransition(){
    if(!state.nextTex){
      state.scheduledTimer = setTimeout(startTransition, 250);
      return;
    }
    const ids = (window.TRANSITIONS || []).map(t => t.id);
    if(ids.length === 0) return;
    let pick = ids[Math.floor(Math.random() * ids.length)];
    if(ids.length > 1 && pick === lastEffectId){
      pick = ids[(ids.indexOf(pick) + 1) % ids.length];
    }
    lastEffectId = pick;
    state.effectId = pick;
    state.seed = Math.random();
    state.transStart = performance.now();
    state.transitioning = true;
  }

  async function startPlaylist(entries, kind){
    state.playlist = entries;
    state.playlistKind = kind;
    shuffleOrder();

    document.getElementById("hint").classList.add("hidden");

    const first = nextPlaylistEntry();
    if(!first) return;
    const firstBitmap = await bitmapFromEntry(first);
    if(state.curTex && state.curTex.tex) gl.deleteTexture(state.curTex.tex);
    state.curTex = uploadTexture(firstBitmap);
    state.transitioning = false;

    await preloadNext();
    scheduleNextTransition();
    state.running = true;
  }

  /* ------------------------- フォルダ選択 ------------------------- */
  async function pickFolder(){
    if(window.showDirectoryPicker){
      try{
        const dirHandle = await window.showDirectoryPicker();
        const entries = [];
        for await (const [name, handle] of dirHandle.entries()){
          if(handle.kind === "file" && isImageFile(name)) entries.push(handle);
        }
        if(entries.length === 0){
          alert("このフォルダには対応する画像ファイルが見つかりませんでした。");
          return;
        }
        await saveHandleToDB(dirHandle);
        await startPlaylist(entries, "handles");
      }catch(err){
        if(err && err.name !== "AbortError") console.error(err);
      }
    } else {
      document.getElementById("folderInputFallback").click();
    }
  }

  async function tryRestoreLastFolder(){
    if(!window.showDirectoryPicker) return false;
    const dirHandle = await loadHandleFromDB();
    if(!dirHandle) return false;
    try{
      const perm = await dirHandle.queryPermission({ mode: "read" });
      if(perm !== "granted") return false;
      const entries = [];
      for await (const [name, handle] of dirHandle.entries()){
        if(handle.kind === "file" && isImageFile(name)) entries.push(handle);
      }
      if(entries.length === 0) return false;
      await startPlaylist(entries, "handles");
      return true;
    }catch(e){
      return false;
    }
  }

  function wireFallbackInput(){
    document.getElementById("folderInputFallback").addEventListener("change", async (e) => {
      const files = Array.from(e.target.files || []).filter(f => isImageFile(f.name));
      if(files.length === 0){
        alert("このフォルダには対応する画像ファイルが見つかりませんでした。");
        return;
      }
      await startPlaylist(files, "files");
    });
  }

  /* ------------------------- 時計 ------------------------- */
  function setupClock(){
    const el = document.getElementById("clock");
    const btn = document.getElementById("btnClock");

    function tick(){
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      el.textContent = `${hh}:${mm}`;
    }
    tick();
    setInterval(tick, 1000);

    const saved = localStorage.getItem(CONFIG.clockStorageKey);
    const clockOn = saved === null ? true : saved === "1";
    applyClockState(clockOn, el, btn);

    btn.addEventListener("click", () => {
      const isOn = !el.classList.contains("hidden");
      applyClockState(!isOn, el, btn);
      localStorage.setItem(CONFIG.clockStorageKey, !isOn ? "1" : "0");
    });
  }
  function applyClockState(on, el, btn){
    el.classList.toggle("hidden", !on);
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-pressed", String(on));
  }

  /* ------------------------- フルスクリーン ------------------------- */
  function setupFullscreen(){
    const btn = document.getElementById("btnFullscreen");
    btn.addEventListener("click", () => {
      if(!document.fullscreenElement){
        document.documentElement.requestFullscreen().catch(() => {});
      } else {
        document.exitFullscreen().catch(() => {});
      }
    });
    document.addEventListener("fullscreenchange", () => {
      btn.classList.toggle("active", !!document.fullscreenElement);
    });
  }

  /* ------------------------- Service Worker ------------------------- */
  function registerServiceWorker(){
    if("serviceWorker" in navigator){
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("./sw.js").catch((e) => console.warn("SW registration failed", e));
      });
    }
  }

  /* ------------------------- init ------------------------- */
  async function init(){
    if(!setupGL()) return;
    requestAnimationFrame(renderFrame);

    document.getElementById("btnFolder").addEventListener("click", pickFolder);
    wireFallbackInput();
    setupClock();
    setupFullscreen();
    registerServiceWorker();

    const restored = await tryRestoreLastFolder();
    if(!restored){
      document.getElementById("hint").classList.remove("hidden");
    }
  }

  return { init };
})();

window.PhotoFrameApp = PhotoFrameApp;