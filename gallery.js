(function() {
  const canvas = document.getElementById('hero-canvas');
  const container = canvas.parentElement;
  let W = container.clientWidth;
  let H = container.clientHeight;

  // Lead photo from each of the 8 series — defined in data.js
  const photos = window.EN_DATA.leadPhotos.map((p, i) => ({
    title: p.title,
    series: p.seriesName,
    meta: p.location + ' · ' + p.lens + ' · ' + p.year,
    byline: p.byline,
    url: p.photoUrl,
    thumbUrl: p.thumbUrl,
    palette: window.EN_SERIES[i].palette,
    path: p.path
  }));

  // --- Procedural fallback texture (used until Unsplash loads, or if it fails) ---
  function createFallbackTexture(photo) {
    const c = document.createElement('canvas');
    c.width = 600; c.height = 900;
    const ctx = c.getContext('2d');
    const [c1, c2, c3] = photo.palette;
    const g = ctx.createLinearGradient(0, 0, 0, 900);
    g.addColorStop(0, c1); g.addColorStop(0.55, c2); g.addColorStop(1, c3);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 600, 900);
    for (let i = 0; i < 6; i++) {
      const x = Math.random() * 600, y = Math.random() * 900, r = 180 + Math.random() * 220;
      const gd = ctx.createRadialGradient(x, y, 0, x, y, r);
      gd.addColorStop(0, c3 + '60'); gd.addColorStop(1, c3 + '00');
      ctx.fillStyle = gd; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI*2); ctx.fill();
    }
    const d = ctx.getImageData(0, 0, 600, 900); const arr = d.data;
    for (let i = 0; i < arr.length; i += 4) {
      const n = (Math.random() - 0.5) * 16;
      arr[i] = Math.max(0, Math.min(255, arr[i] + n));
      arr[i+1] = Math.max(0, Math.min(255, arr[i+1] + n));
      arr[i+2] = Math.max(0, Math.min(255, arr[i+2] + n));
    }
    ctx.putImageData(d, 0, 0);
    const v = ctx.createRadialGradient(300, 450, 220, 300, 450, 560);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, 600, 900);
    const tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
    return tex;
  }

  // --- Displacement (noise) texture for the morph shader ---
  function createDispTexture() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 80; i++) {
      const x = Math.random() * 512, y = Math.random() * 512, r = 30 + Math.random() * 140;
      const v = Math.random() < 0.5 ? 20 : 235;
      const gd = ctx.createRadialGradient(x, y, 0, x, y, r);
      gd.addColorStop(0, 'rgba(' + v + ',' + v + ',' + v + ',0.4)');
      gd.addColorStop(1, 'rgba(' + v + ',' + v + ',' + v + ',0)');
      ctx.fillStyle = gd; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI*2); ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
    return tex;
  }

  // Initialize textures (procedural now, swap to Unsplash when loaded)
  const textures = photos.map(p => createFallbackTexture(p));
  const dispTex = createDispTexture();
  const loader = new THREE.TextureLoader();
  loader.crossOrigin = 'anonymous';

  // --- Three.js scene ---
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, W / H, 0.1, 100);
  camera.position.z = 5;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setSize(W, H);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);

  // --- Custom morph shader ---
  const vertexShader = `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;
  const fragmentShader = `
    precision highp float;
    uniform sampler2D uTex1;
    uniform sampler2D uTex2;
    uniform sampler2D uDisp;
    uniform float uProgress;
    uniform float uIntensity;
    uniform vec2 uMouse;
    uniform float uTime;
    uniform float uHover;
    varying vec2 vUv;

    void main() {
      // Mouse-driven ripple (very subtle)
      vec2 toMouse = vUv - uMouse;
      float distM = length(toMouse);
      float ripple = sin(distM * 28.0 - uTime * 2.6) * smoothstep(0.45, 0.0, distM) * uHover * 0.006;
      vec2 baseUv = vUv + normalize(toMouse + 0.0001) * ripple;

      // Liquid morph between current and next
      vec4 disp = texture2D(uDisp, vUv + vec2(uTime * 0.02, 0.0));
      float d = (disp.r - 0.5) * 2.0;
      vec2 dir = vec2(1.0, 0.25);
      vec2 off1 = dir * d * uIntensity * uProgress;
      vec2 off2 = dir * d * uIntensity * (1.0 - uProgress);

      vec4 c1 = texture2D(uTex1, baseUv + off1);
      vec4 c2 = texture2D(uTex2, baseUv - off2);

      float p = smoothstep(0.0, 1.0, uProgress);
      vec4 col = mix(c1, c2, p);

      // Soft vignette on the photo
      vec2 q = vUv - 0.5;
      col.rgb *= 1.0 - dot(q, q) * 0.55;

      // Subtle scanline / film texture
      col.rgb += (fract(sin(vUv.y * 1800.0) * 43758.5453) - 0.5) * 0.015;

      gl_FragColor = col;
    }
  `;

  const shader = new THREE.ShaderMaterial({
    uniforms: {
      uTex1: { value: textures[0] },
      uTex2: { value: textures[1] },
      uDisp: { value: dispTex },
      uProgress: { value: 0 },
      uIntensity: { value: 0.35 },
      uMouse: { value: new THREE.Vector2(0.5, 0.5) },
      uTime: { value: 0 },
      uHover: { value: 0 }
    },
    vertexShader,
    fragmentShader,
    transparent: true
  });

  const PLANE_W = 2.0;
  const PLANE_H = 3.0;
  const geo = new THREE.PlaneGeometry(PLANE_W, PLANE_H, 32, 32);
  const mesh = new THREE.Mesh(geo, shader);
  scene.add(mesh);

  function fitCamera() {
    camera.aspect = W / H;
    const fov = camera.fov * Math.PI / 180;
    const distH = (PLANE_H * 0.55) / Math.tan(fov / 2);
    const distW = (PLANE_W * 0.55) / Math.tan(fov / 2) / camera.aspect;
    camera.position.z = Math.max(distH, distW, 4.2);
    camera.updateProjectionMatrix();
  }
  fitCamera();

  // --- Load Unsplash photos asynchronously and swap textures in ---
  photos.forEach((p, i) => {
    loader.load(p.url, (tex) => {
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      textures[i] = tex;
      if (i === currentIdx) shader.uniforms.uTex1.value = tex;
      if (i === nextIdx)    shader.uniforms.uTex2.value = tex;
      // Thumbnails already use thumbUrl — no swap needed here.
    }, undefined, () => {});
  });

  // --- State ---
  let currentIdx = 0;
  let nextIdx = 0;
  let isTransitioning = false;
  let transitionStart = 0;
  const TRANSITION_MS = 1200;
  const AUTO_INTERVAL = 6500;
  let autoTimer = AUTO_INTERVAL;
  let mouseNX = 0, mouseNY = 0;
  let targetRotX = 0, targetRotY = 0, curRotX = 0, curRotY = 0;
  let targetHover = 0, curHover = 0;
  let isPointerDown = false;
  let dragStartX = 0;
  let dragMoved = 0;
  let lastFrame = performance.now();

  // --- UI elements ---
  const elTitle = document.getElementById('hero-title');
  const elEyebrow = document.getElementById('hero-eyebrow');
  const elByline = document.getElementById('hero-byline');
  const elMeta = document.getElementById('hero-meta');
  const elBigNum = document.getElementById('big-num');
  const elCur = document.getElementById('hero-cur');
  const elProgress = document.getElementById('hero-progress');
  const elThumbs = document.getElementById('hero-thumbs');
  const elHint = document.getElementById('hero-hint');
  const elLoader = document.getElementById('en-loader');

  // Build thumbnails
  photos.forEach((p, i) => {
    const b = document.createElement('button');
    b.className = 'thumb' + (i === 0 ? ' active' : '');
    b.setAttribute('data-i', i);
    b.setAttribute('aria-label', 'Show ' + p.title);
    b.style.backgroundImage = 'url(' + (p.thumbUrl || p.url) + ')';
    b.addEventListener('click', () => { goTo(i); });
    elThumbs.appendChild(b);
  });

  // --- Kinetic typography (per-word, per-character animation) ---
  function setKineticTitle(text) {
    const oldWords = Array.from(elTitle.querySelectorAll('.k-word'));
    oldWords.forEach((w, wi) => {
      Array.from(w.querySelectorAll('.k-char')).forEach((ch, ci) => {
        ch.style.transitionDelay = (wi * 0.05 + ci * 0.015) + 's';
        ch.style.opacity = '0';
        ch.style.transform = 'translateY(-110%) rotate(-4deg)';
      });
    });
    const exitDur = 350 + oldWords.length * 60;
    setTimeout(() => {
      elTitle.innerHTML = '';
      const words = text.split(' ');
      let globalIdx = 0;
      words.forEach((word, wi) => {
        const wDiv = document.createElement('span');
        wDiv.className = 'k-word';
        Array.from(word).forEach((c) => {
          const span = document.createElement('span');
          span.className = 'k-char';
          span.textContent = c;
          span.style.opacity = '0';
          span.style.transform = 'translateY(110%) rotate(4deg)';
          span.style.transitionDelay = (globalIdx * 0.025) + 's';
          wDiv.appendChild(span);
          globalIdx++;
        });
        elTitle.appendChild(wDiv);
        if (wi < words.length - 1) {
          const sp = document.createElement('span');
          sp.className = 'k-space';
          sp.innerHTML = '&nbsp;';
          elTitle.appendChild(sp);
        }
      });
      requestAnimationFrame(() => requestAnimationFrame(() => {
        elTitle.querySelectorAll('.k-char').forEach((ch) => {
          ch.style.opacity = '1';
          ch.style.transform = 'translateY(0) rotate(0)';
        });
      }));
    }, exitDur);
  }

  function updateInfo(i) {
    const p = photos[i];
    setKineticTitle(p.title);
    // Fade swap on small text
    [elEyebrow, elByline, elMeta].forEach(el => { el.style.opacity = '0'; el.style.transform = 'translateY(8px)'; });
    setTimeout(() => {
      const seriesSlug = p.path.split('/')[0];
      elEyebrow.innerHTML = 'Series — <a href="series.html?s=' + seriesSlug + '" class="eyebrow-link">' + p.series + '</a> · ' + String(i+1).padStart(2,'0') + ' / ' + String(photos.length).padStart(2,'0');
      elByline.textContent = p.byline;
      elMeta.textContent = p.meta;
      [elEyebrow, elByline, elMeta].forEach(el => { el.style.opacity = '1'; el.style.transform = 'translateY(0)'; });
    }, 350);
    elCur.textContent = String(i+1).padStart(2,'0');
    // Big background number: animate
    elBigNum.style.opacity = '0';
    elBigNum.style.transform = 'translateY(40px)';
    setTimeout(() => {
      elBigNum.textContent = String(i+1).padStart(2,'0');
      elBigNum.style.opacity = '1';
      elBigNum.style.transform = 'translateY(0)';
    }, 450);
    // Thumbs
    Array.from(elThumbs.querySelectorAll('.thumb')).forEach((t, ti) => {
      t.classList.toggle('active', ti === i);
    });
  }

  // --- Navigation ---
  function goTo(i) {
    if (isTransitioning || i === currentIdx) return;
    const idx = ((i % photos.length) + photos.length) % photos.length;
    nextIdx = idx;
    shader.uniforms.uTex2.value = textures[idx];
    shader.uniforms.uProgress.value = 0;
    isTransitioning = true;
    transitionStart = performance.now();
    autoTimer = AUTO_INTERVAL;
    fadeHint();
    updateInfo(idx);
  }
  function advance(dir) { goTo(currentIdx + dir); }

  function fadeHint() {
    if (elHint && !elHint.dataset.faded) {
      elHint.dataset.faded = '1';
      elHint.style.opacity = '0';
    }
  }

  // --- Input ---
  window.addEventListener('mousemove', (e) => {
    mouseNX = (e.clientX / window.innerWidth - 0.5) * 2;
    mouseNY = (e.clientY / window.innerHeight - 0.5) * 2;
    targetRotY = mouseNX * 0.16;
    targetRotX = -mouseNY * 0.09;
    // Mouse in canvas local space for ripple
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = 1 - (e.clientY - rect.top) / rect.height;
    if (x >= 0 && x <= 1 && y >= 0 && y <= 1) {
      shader.uniforms.uMouse.value.set(x, y);
      targetHover = 1;
    } else {
      targetHover = 0;
    }
  });

  canvas.addEventListener('pointerdown', (e) => {
    isPointerDown = true; dragStartX = e.clientX; dragMoved = 0;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!isPointerDown) return;
    dragMoved = e.clientX - dragStartX;
  });
  canvas.addEventListener('pointerup', (e) => {
    isPointerDown = false;
    if (Math.abs(dragMoved) < 6) {
      advance(1); // click anywhere on the photo → next
    } else if (Math.abs(dragMoved) > 50) {
      advance(dragMoved > 0 ? -1 : 1);
    }
    dragMoved = 0;
  });

  let wheelAccum = 0; let wheelLock = false;
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    wheelAccum += e.deltaY;
    if (!wheelLock && Math.abs(wheelAccum) > 60) {
      advance(wheelAccum > 0 ? 1 : -1);
      wheelAccum = 0; wheelLock = true;
      setTimeout(() => { wheelLock = false; }, 700);
    }
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ') { advance(1); e.preventDefault(); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { advance(-1); e.preventDefault(); }
  });

  document.getElementById('hero-prev').addEventListener('click', () => advance(-1));
  document.getElementById('hero-next').addEventListener('click', () => advance(1));
  document.getElementById('hero-action').addEventListener('click', () => {
    window.location.href = window.EN_DATA.print(photos[currentIdx].path);
  });

  // --- Render loop ---
  setKineticTitle(photos[0].title);
  updateInfo(0);
  setTimeout(() => { if (elLoader) elLoader.classList.add('hidden'); }, 700);

  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min(100, now - lastFrame);
    lastFrame = now;
    shader.uniforms.uTime.value = now * 0.001;

    // Parallax tilt
    curRotX += (targetRotX - curRotX) * 0.06;
    curRotY += (targetRotY - curRotY) * 0.06;
    mesh.rotation.x = curRotX;
    mesh.rotation.y = curRotY;
    mesh.position.x = -curRotY * 0.2;
    mesh.position.y = curRotX * 0.2;

    // Hover ripple intensity
    curHover += (targetHover - curHover) * 0.08;
    shader.uniforms.uHover.value = curHover;

    // Transition progress
    if (isTransitioning) {
      const t = (now - transitionStart) / TRANSITION_MS;
      if (t >= 1) {
        shader.uniforms.uProgress.value = 0;
        shader.uniforms.uTex1.value = textures[nextIdx];
        currentIdx = nextIdx;
        isTransitioning = false;
      } else {
        const e = t < 0.5 ? 4*t*t*t : 1 - Math.pow(-2*t+2, 3)/2;
        shader.uniforms.uProgress.value = e;
      }
    } else {
      // Auto-advance
      autoTimer -= dt;
      if (autoTimer <= 0) { advance(1); autoTimer = AUTO_INTERVAL; }
      if (elProgress) elProgress.style.transform = 'scaleX(' + (1 - autoTimer / AUTO_INTERVAL) + ')';
    }

    renderer.render(scene, camera);
  }
  requestAnimationFrame(tick);

  window.addEventListener('resize', () => {
    W = container.clientWidth; H = container.clientHeight;
    renderer.setSize(W, H);
    fitCamera();
  });
})();
