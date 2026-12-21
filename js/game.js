// Main Game Engine: 3D Garage, Race Loop, AI, Projectiles, HUD, Minimap, FX

(() => {
  const DATA = window.GAME_DATA;

  // App State
  let selectedCharId = DATA.characters[0].id;
  let selectedKartId = DATA.karts[0].id;
  let selectedTrackId = DATA.tracks[0].id;
  let raceMode = 'race'; // 'race' | 'timetrial'
  let aiDifficulty = 'normal';

  let screenState = 'menu'; // 'menu' | 'countdown' | 'racing' | 'paused' | 'finished'
  let cameraMode = 0; // 0: Chase, 1: Wide, 2: Bumper

  // Three.js Globals
  const canvas = document.getElementById('game-canvas');
  const fxCanvas = document.getElementById('fx-canvas');
  const fxCtx = fxCanvas.getContext('2d');
  const minimapCanvas = document.getElementById('minimap-canvas');
  const mmCtx = minimapCanvas.getContext('2d');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 900);

  // Garage Preview Objects
  let garageGroup = null;
  let garageTurntable = null;
  let garageKartObj = null;
  let garageYaw = 0.55;
  let isDraggingGarage = false;
  let dragLastX = 0;

  // Race Objects
  let raceWorldGroup = null;
  let currentTrack = null;
  let currentTrackDef = null;
  let racers = [];
  let playerRacer = null;
  let projectiles = []; // rockets & tnt crates
  let minimapOutline = [];
  let countdownTimer = 0;
  let lastCountdownBeep = 4;
  let raceTime = 0;
  let toastTimer = 0;
  let skyMesh = null;

  // Input State
  const keys = {};
  const justPressed = {};
  const touchState = { left: false, right: false, gas: false, drift: false, boost: false, item: false };

  // ==================== STORAGE ====================
  function getBestRecord(trackId) {
    try {
      const val = localStorage.getItem(`wumpa_best_${trackId}`);
      return val ? parseFloat(val) : null;
    } catch { return null; }
  }

  function saveBestRecord(trackId, timeSec) {
    try {
      const prev = getBestRecord(trackId);
      if (prev === null || timeSec < prev) {
        localStorage.setItem(`wumpa_best_${trackId}`, timeSec.toFixed(3));
        return true;
      }
    } catch {}
    return false;
  }

  function formatTime(sec) {
    if (!isFinite(sec) || sec < 0) return '--:--.--';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    const ms = Math.floor((sec % 1) * 100);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
  }

  // ==================== UI INITIALIZATION ====================
  function initUI() {
    renderCharacterCards();
    renderKartCards();
    renderTrackCards();
    updateComboStats();

    // Tabs
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach((c) => c.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
      });
    });

    // Mode Toggle
    document.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        raceMode = btn.dataset.mode;
      });
    });

    // Difficulty
    document.getElementById('ai-difficulty').addEventListener('change', (e) => {
      aiDifficulty = e.target.value;
    });

    // Audio Buttons
    const syncAudioButtons = () => {
      const on = soundEngine.enabled;
      document.getElementById('btn-audio-menu').textContent = on ? '🔊 Suara: ON' : '🔇 Suara: OFF';
      document.getElementById('btn-audio-hud').textContent = on ? '🔊' : '🔇';
    };
    document.getElementById('btn-audio-menu').addEventListener('click', () => {
      soundEngine.init();
      soundEngine.toggle();
      syncAudioButtons();
    });
    document.getElementById('btn-audio-hud').addEventListener('click', () => {
      soundEngine.toggle();
      syncAudioButtons();
    });

    // How-to Modal
    document.getElementById('btn-how-to').addEventListener('click', () => {
      document.getElementById('howto-modal').classList.remove('hidden');
    });
    document.getElementById('btn-close-howto').addEventListener('click', () => {
      document.getElementById('howto-modal').classList.add('hidden');
    });

    // Start Race
    document.getElementById('btn-start-race').addEventListener('click', () => {
      soundEngine.init();
      soundEngine.playBeep(660, 0.14, 'triangle', 0.15);
      startRace();
    });

    // HUD & Modal Actions
    document.getElementById('btn-cam').addEventListener('click', () => {
      cameraMode = (cameraMode + 1) % 3;
      const names = ['Kamera Dekat', 'Kamera Lebar', 'Kamera Kap Mesin'];
      showToast(names[cameraMode]);
    });
    document.getElementById('btn-pause').addEventListener('click', togglePause);
    document.getElementById('btn-resume').addEventListener('click', togglePause);
    document.getElementById('btn-restart').addEventListener('click', () => {
      document.getElementById('pause-modal').classList.add('hidden');
      startRace();
    });
    document.getElementById('btn-quit').addEventListener('click', returnToGarage);
    document.getElementById('btn-race-again').addEventListener('click', () => {
      document.getElementById('finish-modal').classList.add('hidden');
      startRace();
    });
    document.getElementById('btn-back-garage').addEventListener('click', () => {
      document.getElementById('finish-modal').classList.add('hidden');
      returnToGarage();
    });

    // Garage Drag Rotation
    canvas.addEventListener('pointerdown', (e) => {
      if (screenState !== 'menu') return;
      isDraggingGarage = true;
      dragLastX = e.clientX;
    });
    window.addEventListener('pointermove', (e) => {
      if (!isDraggingGarage || screenState !== 'menu') return;
      const dx = e.clientX - dragLastX;
      dragLastX = e.clientX;
      garageYaw += dx * 0.012;
    });
    window.addEventListener('pointerup', () => { isDraggingGarage = false; });

    // Keyboard Listeners
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
        e.preventDefault();
      }
      if (!keys[code]) {
        justPressed[code] = true;
      }
      keys[code] = true;

      if (code === 'Escape' && (screenState === 'racing' || screenState === 'paused')) {
        togglePause();
      }
      if (code === 'KeyC' && screenState === 'racing') {
        cameraMode = (cameraMode + 1) % 3;
        const names = ['Kamera Dekat', 'Kamera Lebar', 'Kamera Kap Mesin'];
        showToast(names[cameraMode]);
      }
      if (code === 'KeyR' && screenState === 'racing' && playerRacer) {
        respawnPlayerOnTrack();
      }
    });

    window.addEventListener('keyup', (e) => {
      keys[e.code] = false;
    });

    // Touch Controls Setup
    const bindTouch = (id, keyName) => {
      const el = document.getElementById(id);
      if (!el) return;
      const start = (e) => {
        e.preventDefault();
        if (!touchState[keyName]) justPressed[`TC_${keyName}`] = true;
        touchState[keyName] = true;
      };
      const end = (e) => {
        e.preventDefault();
        touchState[keyName] = false;
      };
      el.addEventListener('touchstart', start, { passive: false });
      el.addEventListener('touchend', end, { passive: false });
      el.addEventListener('mousedown', start);
      el.addEventListener('mouseup', end);
      el.addEventListener('mouseleave', end);
    };
    bindTouch('tc-left', 'left');
    bindTouch('tc-right', 'right');
    bindTouch('tc-gas', 'gas');
    bindTouch('tc-drift', 'drift');
    bindTouch('tc-boost', 'boost');
    bindTouch('tc-item', 'item');

    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
      document.getElementById('touch-controls').classList.remove('hidden');
    }
  }

  function renderCharacterCards() {
    const grid = document.getElementById('character-grid');
    grid.innerHTML = '';
    DATA.characters.forEach((ch) => {
      const card = document.createElement('button');
      card.className = `select-card ${ch.id === selectedCharId ? 'selected' : ''}`;
      card.innerHTML = `
        <div class="card-avatar" style="background: linear-gradient(135deg, ${ch.color}, ${ch.accent})">${ch.emoji}</div>
        <div class="card-info">
          <div class="card-title">${ch.name}</div>
          <div class="card-sub">${ch.species}</div>
        </div>
        <span class="card-badge">${ch.perk}</span>
      `;
      card.addEventListener('click', () => {
        selectedCharId = ch.id;
        soundEngine.playBeep(520, 0.08, 'triangle', 0.1);
        renderCharacterCards();
        updateComboStats();
        rebuildGarageKart();
      });
      grid.appendChild(card);
    });
  }

  function renderKartCards() {
    const grid = document.getElementById('kart-grid');
    grid.innerHTML = '';
    DATA.karts.forEach((k) => {
      const card = document.createElement('button');
      card.className = `select-card ${k.id === selectedKartId ? 'selected' : ''}`;
      card.innerHTML = `
        <div class="card-avatar" style="background: linear-gradient(135deg, ${k.bodyColor}, ${k.trimColor})">${k.emoji}</div>
        <div class="card-info">
          <div class="card-title">${k.name}</div>
          <div class="card-sub">${k.desc}</div>
        </div>
        <span class="card-badge">${k.type.split(' ')[0]}</span>
      `;
      card.addEventListener('click', () => {
        selectedKartId = k.id;
        soundEngine.playBeep(580, 0.08, 'triangle', 0.1);
        renderKartCards();
        updateComboStats();
        rebuildGarageKart();
      });
      grid.appendChild(card);
    });
  }

  function renderTrackCards() {
    const list = document.getElementById('track-list');
    list.innerHTML = '';
    DATA.tracks.forEach((t) => {
      const best = getBestRecord(t.id);
      const pts = TrackSystem.get2DTrackOutline(t, 48);
      const svgPath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${(8 + p.x * 42).toFixed(1)} ${(6 + p.y * 40).toFixed(1)}`).join(' ') + ' Z';

      const card = document.createElement('div');
      card.className = `track-card ${t.id === selectedTrackId ? 'selected' : ''}`;
      card.innerHTML = `
        <div class="track-thumb" style="background: linear-gradient(135deg, ${t.skyTop}, ${t.themeColor})">
          <svg width="58" height="52" viewBox="0 0 58 52">
            <path d="${svgPath}" fill="none" stroke="rgba(255,255,255,0.9)" stroke-width="3.2" stroke-linejoin="round" />
          </svg>
        </div>
        <div class="track-info">
          <div class="track-name">${t.name}</div>
          <div class="track-desc">${t.subtitle}</div>
          <div class="track-meta">
            <span class="diff-pill" style="color:${t.themeColor}">${t.difficulty}</span>
            <span class="record-pill">🏆 Best Lap: ${best ? formatTime(best) : '--:--.--'}</span>
          </div>
        </div>
      `;
      card.addEventListener('click', () => {
        selectedTrackId = t.id;
        soundEngine.playBeep(460, 0.08, 'triangle', 0.1);
        renderTrackCards();
      });
      list.appendChild(card);
    });
  }

  function updateComboStats() {
    const ch = DATA.characters.find((c) => c.id === selectedCharId);
    const kt = DATA.karts.find((k) => k.id === selectedKartId);
    document.getElementById('combo-name').textContent = `${ch.name} + ${kt.name}`;
    document.getElementById('combo-perk').textContent = ch.perk;
    document.getElementById('selected-char-desc').textContent = `${ch.emoji} ${ch.quote}`;

    const avg = (a, b) => Math.min(100, Math.round((a + b) / 2));
    document.getElementById('stat-speed').style.width = `${avg(ch.stats.speed, kt.stats.speed)}%`;
    document.getElementById('stat-accel').style.width = `${avg(ch.stats.accel, kt.stats.accel)}%`;
    document.getElementById('stat-handling').style.width = `${avg(ch.stats.handling, kt.stats.handling)}%`;
    document.getElementById('stat-drift').style.width = `${avg(ch.stats.drift, kt.stats.drift)}%`;
  }

  // ==================== GARAGE 3D SCENE ====================
  function setupLighting(bgTopColor, fogColor) {
    // Clear existing lights
    scene.children.filter((c) => c.isLight).forEach((l) => scene.remove(l));

    const hemi = new THREE.HemisphereLight(0xffffff, 0x334155, 0.9);
    scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xfff7ed, 1.15);
    dir.position.set(55, 95, 45);
    dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.near = 5;
    dir.shadow.camera.far = 260;
    const d = 140;
    dir.shadow.camera.left = -d;
    dir.shadow.camera.right = d;
    dir.shadow.camera.top = d;
    dir.shadow.camera.bottom = -d;
    scene.add(dir);

    scene.background = new THREE.Color(bgTopColor);
    scene.fog = fogColor ? new THREE.FogExp2(fogColor, 0.0032) : null;
  }

  function enterGarageScene() {
    clearRaceScene();
    screenState = 'menu';
    soundEngine.inRace = false;
    soundEngine.stopEngine();
    soundEngine.stopBGM();

    setupLighting(0x161b3a, null);

    garageGroup = new THREE.Group();
    // Glowing Pedestal
    const pedGeo = new THREE.CylinderGeometry(2.8, 3.3, 0.45, 32);
    const pedMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.25 });
    const ped = new THREE.Mesh(pedGeo, pedMat);
    ped.position.y = -0.22;
    ped.receiveShadow = true;
    garageGroup.add(ped);

    const ringGeo = new THREE.TorusGeometry(2.85, 0.06, 8, 40);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.02;
    garageGroup.add(ring);

    garageTurntable = new THREE.Group();
    garageGroup.add(garageTurntable);
    scene.add(garageGroup);

    rebuildGarageKart();
    camera.fov = 48;
    camera.updateProjectionMatrix();
    camera.position.set(0, 2.3, 5.4);
    camera.lookAt(0, 0.7, 0);

    document.getElementById('menu-screen').classList.add('active');
    document.getElementById('hud-screen').classList.add('hidden');
  }

  function rebuildGarageKart() {
    if (!garageTurntable) return;
    while (garageTurntable.children.length > 0) {
      garageTurntable.remove(garageTurntable.children[0]);
    }
    const ch = DATA.characters.find((c) => c.id === selectedCharId);
    const kt = DATA.karts.find((k) => k.id === selectedKartId);
    garageKartObj = Models.createKartAssembly(ch, kt);
    garageTurntable.add(garageKartObj.group);
  }

  function clearGarageScene() {
    if (garageGroup) {
      scene.remove(garageGroup);
      garageGroup = null;
      garageTurntable = null;
      garageKartObj = null;
    }
  }

  function clearRaceScene() {
    if (raceWorldGroup) {
      scene.remove(raceWorldGroup);
      raceWorldGroup = null;
    }
    projectiles = [];
    racers = [];
    playerRacer = null;
    currentTrack = null;
  }

  // ==================== RACE SETUP ====================
  function startRace() {
    clearGarageScene();
    clearRaceScene();

    currentTrackDef = DATA.tracks.find((t) => t.id === selectedTrackId);
    setupLighting(currentTrackDef.skyBottom, currentTrackDef.fogColor);

    raceWorldGroup = new THREE.Group();
    scene.add(raceWorldGroup);

    currentTrack = TrackSystem.buildTrack(raceWorldGroup, currentTrackDef);
    minimapOutline = TrackSystem.get2DTrackOutline(currentTrackDef, 100);

    // Build Racers
    const playerChar = DATA.characters.find((c) => c.id === selectedCharId);
    const playerKart = DATA.karts.find((k) => k.id === selectedKartId);

    const gridEntries = [{
      id: 'player',
      name: playerChar.name,
      isPlayer: true,
      charDef: playerChar,
      kartDef: playerKart
    }];

    if (raceMode === 'race') {
      const otherChars = DATA.characters.filter((c) => c.id !== selectedCharId);
      const extraChar = playerChar; // 5th AI reuses another kart
      const aiChars = [...otherChars, extraChar].slice(0, 5);
      aiChars.forEach((ch, idx) => {
        const kt = DATA.karts[(idx + 1) % DATA.karts.length];
        gridEntries.push({
          id: `ai_${idx}`,
          name: ch.name,
          isPlayer: false,
          charDef: ch,
          kartDef: kt
        });
      });
    }

    // Place player at the back of grid in Grand Prix for exciting overtakes!
    const ordered = raceMode === 'race' ? [...gridEntries.slice(1), gridEntries[0]] : gridEntries;

    const diffScale = aiDifficulty === 'easy' ? 0.85 : aiDifficulty === 'hard' ? 1.03 : 0.94;

    ordered.forEach((entry, idx) => {
      const model = Models.createKartAssembly(entry.charDef, entry.kartDef);
      raceWorldGroup.add(model.group);
      const racer = new KartPhysics.KartRacer({
        ...entry,
        model,
        track: currentTrack
      });
      racer.aiSkill = diffScale + (idx * 0.015);
      racer.placeOnGrid(idx, ordered.length);
      racers.push(racer);
      if (racer.isPlayer) playerRacer = racer;
    });

    // Switch Screens
    document.getElementById('menu-screen').classList.remove('active');
    document.getElementById('hud-screen').classList.remove('hidden');
    document.getElementById('pause-modal').classList.add('hidden');
    document.getElementById('finish-modal').classList.add('hidden');
    document.getElementById('hud-track-name').textContent = currentTrackDef.name;
    document.getElementById('hud-pos-total').textContent = `/ ${racers.length}`;

    // Countdown State
    screenState = 'countdown';
    countdownTimer = 3.2;
    lastCountdownBeep = 4;
    raceTime = 0;
    soundEngine.inRace = true;
    updateCountdownUI();
  }

  function returnToGarage() {
    document.getElementById('pause-modal').classList.add('hidden');
    document.getElementById('finish-modal').classList.add('hidden');
    renderTrackCards();
    enterGarageScene();
  }

  function togglePause() {
    if (screenState === 'racing') {
      screenState = 'paused';
      soundEngine.inRace = false;
      soundEngine.stopEngine();
      document.getElementById('pause-track-info').textContent = `${currentTrackDef.name} • Lap ${Math.min(playerRacer.lap, currentTrackDef.laps)}/${currentTrackDef.laps}`;
      document.getElementById('pause-modal').classList.remove('hidden');
    } else if (screenState === 'paused') {
      screenState = 'racing';
      soundEngine.inRace = true;
      document.getElementById('pause-modal').classList.add('hidden');
    }
  }

  function respawnPlayerOnTrack() {
    if (!playerRacer || !currentTrack) return;
    const f = currentTrack.frames[playerRacer.trackIdx];
    playerRacer.pos.copy(f.point);
    playerRacer.pos.y += 0.4;
    playerRacer.heading = Math.atan2(f.flatTan.x, f.flatTan.z);
    playerRacer.speed = 10;
    playerRacer.vy = 0;
    playerRacer.grounded = true;
    showToast('🔄 Kembali ke Lintasan!');
  }

  function showToast(msg) {
    const el = document.getElementById('hud-toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    toastTimer = 2.0;
  }

  function updateCountdownUI() {
    const overlay = document.getElementById('countdown-overlay');
    if (screenState === 'countdown') {
      overlay.classList.remove('hidden');
      const sec = Math.ceil(countdownTimer);
      if (sec !== lastCountdownBeep && sec >= 1 && sec <= 3) {
        lastCountdownBeep = sec;
        overlay.textContent = String(sec);
        soundEngine.playBeep(440, 0.16, 'triangle', 0.16);
      }
    } else {
      overlay.classList.add('hidden');
    }
  }

  // ==================== ITEM SYSTEM ====================
  function rollRandomItem(racer) {
    const rank = racer.rank;
    const total = racers.length;
    let pool = ['turbo', 'rocket', 'tnt', 'shield'];
    if (total > 1) {
      if (rank === 1) {
        pool = ['tnt', 'shield', 'turbo', 'tnt'];
      } else if (rank >= total - 1) {
        pool = ['turbo', 'rocket', 'shock', 'turbo', 'shield'];
      } else {
        pool = ['turbo', 'rocket', 'tnt', 'shield', 'shock'];
      }
    } else {
      // Time trial only has turbo!
      pool = ['turbo'];
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function handleItemUse(user, itemId) {
    const juiced = user.wumpa >= 10;
    if (user.isPlayer) {
      const def = DATA.items[itemId];
      showToast(`${def.icon} ${juiced ? def.juicedName : def.name}!`);
    }

    if (itemId === 'turbo') {
      user.giveBoost(juiced ? 2.6 : 1.75, juiced ? 22 : 18, juiced ? 3 : 2);
    } else if (itemId === 'shield') {
      user.shieldTimer = juiced ? 10.0 : 7.0;
      if (user.isPlayer) soundEngine.playBeep(740, 0.2, 'sine', 0.14);
    } else if (itemId === 'shock') {
      if (user.isPlayer) soundEngine.playBeep(220, 0.28, 'sawtooth', 0.16);
      racers.forEach((other) => {
        if (other !== user && other.totalProgress > user.totalProgress) {
          other.triggerSpinout();
        }
      });
    } else if (itemId === 'rocket') {
      // Find closest racer ahead
      let target = null;
      let bestAhead = Infinity;
      racers.forEach((r) => {
        if (r !== user && r.totalProgress > user.totalProgress) {
          const diff = r.totalProgress - user.totalProgress;
          if (diff < bestAhead) {
            bestAhead = diff;
            target = r;
          }
        }
      });
      if (!target && racers.length > 1) {
        target = racers.find((r) => r !== user);
      }

      const mesh = Models.createProjectileMesh('rocket', juiced);
      const spawnPos = user.pos.clone().add(new THREE.Vector3(Math.sin(user.heading) * 2.5, 0.9, Math.cos(user.heading) * 2.5));
      mesh.position.copy(spawnPos);
      raceWorldGroup.add(mesh);
      projectiles.push({
        type: 'rocket',
        owner: user,
        target,
        mesh,
        pos: spawnPos,
        heading: user.heading,
        speed: juiced ? 88 : 74,
        life: 6.5,
        juiced
      });
      if (user.isPlayer) soundEngine.playBoost(1);
    } else if (itemId === 'tnt') {
      const mesh = Models.createProjectileMesh('tnt', juiced);
      const dropPos = user.pos.clone().add(new THREE.Vector3(-Math.sin(user.heading) * 2.8, 0, -Math.cos(user.heading) * 2.8));
      mesh.position.copy(dropPos);
      raceWorldGroup.add(mesh);
      projectiles.push({
        type: 'tnt',
        owner: user,
        mesh,
        pos: dropPos,
        grace: 0.85,
        life: 26.0,
        juiced
      });
      if (user.isPlayer) soundEngine.playBeep(300, 0.1, 'square', 0.12);
    }
  }

  // ==================== AI DRIVER ====================
  function computeAIInput(racer, dt) {
    racer.aiOffsetTimer -= dt;
    if (racer.aiOffsetTimer <= 0) {
      racer.aiOffsetTimer = 1.8 + Math.random() * 2.4;
      racer.aiTargetOffset = (Math.random() - 0.5) * (currentTrackDef.roadWidth * 0.52);
    }

    // Look ahead 12 samples on track
    const lookIdx = (racer.trackIdx + 12) % TrackSystem.SAMPLES;
    const f = currentTrack.frames[lookIdx];
    const targetPos = f.point.clone().addScaledVector(f.right, racer.aiTargetOffset);

    const dx = targetPos.x - racer.pos.x;
    const dz = targetPos.z - racer.pos.z;
    const desiredHeading = Math.atan2(dx, dz);

    let angleDiff = desiredHeading - racer.heading;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

    const steer = Math.max(-1, Math.min(1, angleDiff * 2.1));

    // Gentle rubber-banding relative to player
    let rubberMod = 1.0;
    if (playerRacer) {
      const gap = racer.totalProgress - playerRacer.totalProgress;
      if (gap > 0.25) rubberMod = 0.92;
      else if (gap < -0.25) rubberMod = 1.06;
    }

    // Use AI item occasionally
    let useItem = false;
    if (racer.item && racer.itemRouletteTimer <= 0) {
      racer.aiItemCooldown -= dt;
      if (racer.aiItemCooldown <= 0) {
        useItem = true;
        racer.aiItemCooldown = 2.5 + Math.random() * 3.5;
      }
    }

    // AI occasionally drifts on sharp turns
    const sharpTurn = Math.abs(angleDiff) > 0.52 && racer.speed > 26;

    return {
      throttle: rubberMod,
      steer,
      hopJustPressed: false,
      driftHeld: sharpTurn,
      boostTriggerJustPressed: sharpTurn && racer.driftCharge > 0.72,
      useItemJustPressed: useItem
    };
  }

  function getPlayerInput() {
    const up = keys['KeyW'] || keys['ArrowUp'] || touchState.gas;
    const down = keys['KeyS'] || keys['ArrowDown'];
    const left = keys['KeyA'] || keys['ArrowLeft'] || touchState.left;
    const right = keys['KeyD'] || keys['ArrowRight'] || touchState.right;

    const driftHeld = !!(keys['Space'] || touchState.drift);
    const hopJustPressed = !!(justPressed['Space'] || justPressed['TC_drift']);
    const boostTriggerJustPressed = !!(
      justPressed['KeyE'] ||
      justPressed['ShiftLeft'] ||
      justPressed['ShiftRight'] ||
      justPressed['Enter'] ||
      justPressed['TC_boost']
    );
    const useItemJustPressed = !!(
      justPressed['KeyF'] ||
      justPressed['ControlLeft'] ||
      justPressed['ControlRight'] ||
      justPressed['TC_item']
    );

    return {
      throttle: up ? 1 : down ? -1 : 0,
      steer: (left ? 1 : 0) - (right ? 1 : 0),
      hopJustPressed,
      driftHeld,
      boostTriggerJustPressed,
      useItemJustPressed
    };
  }

  // ==================== RACE LOOP STEP ====================
  function updateRace(dt) {
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) {
        document.getElementById('hud-toast').classList.add('hidden');
      }
    }

    // Animate collectibles & turbo pads
    const nowSec = performance.now() * 0.001;
    currentTrack.wumpas.forEach((w) => {
      if (w.active) {
        w.mesh.rotation.y += dt * 2.6;
        w.mesh.position.y = w.pos.y + Math.sin(nowSec * 3.5 + w.pos.x) * 0.16;
      } else {
        w.respawnTimer -= dt;
        if (w.respawnTimer <= 0) {
          w.active = true;
          w.mesh.visible = true;
        }
      }
    });

    currentTrack.itemBoxes.forEach((b) => {
      if (b.active) {
        b.mesh.rotation.y += dt * 1.8;
        b.mesh.rotation.x += dt * 0.9;
      } else {
        b.respawnTimer -= dt;
        if (b.respawnTimer <= 0) {
          b.active = true;
          b.mesh.visible = true;
        }
      }
    });

    currentTrack.turboPads.forEach((p, idx) => {
      const pulse = 0.75 + Math.sin(nowSec * 8 + idx) * 0.25;
      p.mesh.scale.set(pulse, pulse, 1);
    });

    if (currentTrack.galaxySpinners) {
      currentTrack.galaxySpinners.forEach((gs) => {
        gs.rotation.y += dt * 0.08;
      });
    }

    // Countdown handling
    if (screenState === 'countdown') {
      countdownTimer -= dt;
      if (countdownTimer <= 0) {
        screenState = 'racing';
        updateCountdownUI();
        soundEngine.playBeep(880, 0.28, 'triangle', 0.2);
        soundEngine.startBGM();
        showToast('🔥 GAS POL!!');
        // Rocket start bonus if holding gas right on GO!
        if (keys['KeyW'] || keys['ArrowUp'] || touchState.gas) {
          playerRacer.giveBoost(1.2, 16, 2);
          showToast('⚡ START TURBO!');
        }
        racers.forEach((r) => { r.lapStartTime = 0; });
      } else {
        updateCountdownUI();
      }
      updateChaseCamera(dt);
      updateHUD();
      return;
    }

    if (screenState !== 'racing') return;

    raceTime += dt;

    // Update all racers
    racers.forEach((r) => {
      const inp = r.isPlayer && !r.finished ? getPlayerInput() : computeAIInput(r, dt);
      r.update(
        dt,
        inp,
        currentTrackDef,
        raceTime,
        (completedRacer) => {
          if (completedRacer.isPlayer) {
            if (completedRacer.lap > currentTrackDef.laps) {
              completedRacer.finished = true;
              completedRacer.finishTime = raceTime;
              soundEngine.playLapFanfare(true);
              finishRace();
            } else {
              soundEngine.playLapFanfare(false);
              showToast(completedRacer.lap === currentTrackDef.laps ? '🏁 FINAL LAP!' : `🏁 LAP ${completedRacer.lap} / ${currentTrackDef.laps}`);
            }
          } else if (completedRacer.lap > currentTrackDef.laps && !completedRacer.finished) {
            completedRacer.finished = true;
            completedRacer.finishTime = raceTime;
          }
        },
        handleItemUse
      );

      // Check Wumpa Pickups
      for (const w of currentTrack.wumpas) {
        if (w.active && r.pos.distanceToSquared(w.pos) < 5.2) {
          w.active = false;
          w.mesh.visible = false;
          w.respawnTimer = 8.0;
          r.wumpa = Math.min(10, r.wumpa + 1);
          if (r.isPlayer) {
            soundEngine.playWumpa();
            if (r.wumpa === 10) showToast('⚡ 10 WUMPA! SENJATA JUICED UP!');
          }
        }
      }

      // Check Item Box Pickups
      for (const box of currentTrack.itemBoxes) {
        if (box.active && r.pos.distanceToSquared(box.pos) < 6.2) {
          box.active = false;
          box.mesh.visible = false;
          box.respawnTimer = 4.5;
          if (!r.item) {
            r.item = rollRandomItem(r);
            r.itemRouletteTimer = r.isPlayer ? 0.85 : 0.4;
            if (r.isPlayer) soundEngine.playCrateBreak();
          }
        }
      }
    });

    // Kart-to-Kart Collisions
    for (let i = 0; i < racers.length; i++) {
      for (let j = i + 1; j < racers.length; j++) {
        const a = racers[i];
        const b = racers[j];
        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const distSq = dx * dx + dz * dz;
        const minDist = 2.35;
        if (distSq > 0.001 && distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq);
          const overlap = (minDist - dist) * 0.5;
          const nx = dx / dist;
          const nz = dz / dist;
          a.pos.x -= nx * overlap;
          a.pos.z -= nz * overlap;
          b.pos.x += nx * overlap;
          b.pos.z += nz * overlap;

          if (a.shieldTimer > 0 && b.shieldTimer <= 0) b.triggerSpinout();
          else if (b.shieldTimer > 0 && a.shieldTimer <= 0) a.triggerSpinout();
        }
      }
    }

    // Update Projectiles (Rockets & TNTs)
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.life -= dt;
      let remove = p.life <= 0;

      if (p.type === 'rocket' && !remove) {
        if (p.target) {
          const toTarget = new THREE.Vector3().subVectors(p.target.pos, p.pos);
          const targetYaw = Math.atan2(toTarget.x, toTarget.z);
          let diff = targetYaw - p.heading;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          p.heading += Math.max(-3.6 * dt, Math.min(3.6 * dt, diff));
        }
        p.pos.x += Math.sin(p.heading) * p.speed * dt;
        p.pos.z += Math.cos(p.heading) * p.speed * dt;
        const tInfo = currentTrack.getTrackInfo(p.pos, -1);
        p.pos.y = tInfo.groundY + 0.9;
        p.mesh.position.copy(p.pos);
        p.mesh.rotation.y = p.heading;

        for (const r of racers) {
          if (r !== p.owner && r.pos.distanceTo(p.pos) < 2.6) {
            r.triggerSpinout();
            if (p.owner.isPlayer) showToast(`🎯 Rudal mengenai ${r.name}!`);
            remove = true;
            break;
          }
        }
      } else if (p.type === 'tnt' && !remove) {
        if (p.grace > 0) p.grace -= dt;
        p.mesh.rotation.y += dt * 1.5;
        for (const r of racers) {
          if ((r !== p.owner || p.grace <= 0) && r.pos.distanceTo(p.pos) < 2.4) {
            r.triggerSpinout();
            remove = true;
            break;
          }
        }
      }

      if (remove) {
        raceWorldGroup.remove(p.mesh);
        projectiles.splice(i, 1);
      }
    }

    // Compute Standings
    const sorted = [...racers].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalProgress - a.totalProgress;
    });
    sorted.forEach((r, idx) => { r.rank = idx + 1; });

    // Engine Audio
    if (playerRacer) {
      soundEngine.updateEngine(
        Math.min(1, Math.abs(playerRacer.speed) / playerRacer.maxSpeed),
        playerRacer.boostTimer > 0,
        playerRacer.drifting
      );
    }

    updateChaseCamera(dt);
    updateHUD();
    drawMinimap();
    drawSpeedFX(dt);
  }

  function updateChaseCamera(dt) {
    if (!playerRacer) return;
    const p = playerRacer;
    const fwdX = Math.sin(p.heading);
    const fwdZ = Math.cos(p.heading);

    let dist = 8.2;
    let height = 3.8;
    let lookAhead = 7.0;
    let baseFov = 62;

    if (cameraMode === 1) {
      dist = 11.4;
      height = 5.2;
      lookAhead = 9.0;
      baseFov = 66;
    } else if (cameraMode === 2) {
      dist = -0.35;
      height = 1.65;
      lookAhead = 14.0;
      baseFov = 72;
    }

    const boostExtra = p.boostTimer > 0 ? 11 : 0;
    camera.fov += (baseFov + boostExtra - camera.fov) * Math.min(1, dt * 8);
    camera.updateProjectionMatrix();

    const targetCamPos = new THREE.Vector3(
      p.pos.x - fwdX * dist,
      p.pos.y + height,
      p.pos.z - fwdZ * dist
    );

    camera.position.lerp(targetCamPos, Math.min(1, dt * (cameraMode === 2 ? 25 : 10)));
    const lookPos = new THREE.Vector3(
      p.pos.x + fwdX * lookAhead,
      p.pos.y + 1.35,
      p.pos.z + fwdZ * lookAhead
    );
    camera.lookAt(lookPos);
  }

  function updateHUD() {
    if (!playerRacer) return;
    const r = playerRacer;

    // Position
    const suffixes = ['th', 'st', 'nd', 'rd'];
    const s = suffixes[(r.rank <= 3) ? r.rank : 0];
    document.getElementById('hud-pos-num').textContent = String(r.rank);
    document.getElementById('hud-pos-suffix').textContent = s;

    // Lap & Timers
    const dispLap = Math.min(r.lap, currentTrackDef.laps);
    document.getElementById('hud-lap').textContent = `${dispLap} / ${currentTrackDef.laps}`;
    document.getElementById('hud-timer').textContent = formatTime(raceTime);
    document.getElementById('hud-best-lap').textContent = `Best: ${formatTime(r.bestLap)}`;

    // Wumpa & Juiced Up
    document.getElementById('hud-wumpa').textContent = String(r.wumpa);
    document.getElementById('hud-juiced-badge').classList.toggle('hidden', r.wumpa < 10);

    // Item Frame
    const frame = document.getElementById('hud-item-frame');
    const iconEl = document.getElementById('hud-item-icon');
    const nameEl = document.getElementById('hud-item-name');
    if (r.itemRouletteTimer > 0) {
      frame.classList.add('spinning');
      const keysArr = Object.keys(DATA.items);
      const randItem = DATA.items[keysArr[Math.floor(performance.now() / 65) % keysArr.length]];
      iconEl.textContent = randItem.icon;
      nameEl.textContent = 'MENGACAK...';
    } else if (r.item) {
      frame.classList.remove('spinning');
      const itemDef = DATA.items[r.item];
      iconEl.textContent = itemDef.icon;
      nameEl.textContent = r.wumpa >= 10 ? itemDef.juicedName : itemDef.name;
    } else {
      frame.classList.remove('spinning');
      iconEl.textContent = '—';
      nameEl.textContent = 'KOSONG';
    }

    // Drift Meter
    const driftWrap = document.getElementById('drift-meter-wrap');
    driftWrap.classList.toggle('active', r.drifting);
    document.getElementById('drift-bar-fill').style.width = `${Math.min(100, r.driftCharge * 100)}%`;
    document.getElementById('drift-chain-label').textContent = r.driftChain > 0 ? `x${r.driftChain} BOOST!` : '';

    // Speedo & Turbo
    const kmh = Math.max(0, Math.round(Math.abs(r.speed) * 3.1));
    document.getElementById('hud-speed').textContent = String(kmh);
    const turboPct = Math.min(100, (r.boostTimer / 2.2) * 100);
    document.getElementById('hud-turbo-bar').style.width = `${turboPct}%`;
    document.getElementById('hud-boost-tag').classList.toggle('hidden', r.boostTimer <= 0);
  }

  function drawMinimap() {
    if (!minimapOutline.length) return;
    const w = minimapCanvas.width;
    const h = minimapCanvas.height;
    mmCtx.clearRect(0, 0, w, h);

    const pad = 16;
    const size = w - pad * 2;
    const meta = minimapOutline[0];

    // Draw road outline
    mmCtx.beginPath();
    minimapOutline.forEach((pt, idx) => {
      const x = pad + pt.x * size;
      const y = pad + pt.y * size;
      if (idx === 0) mmCtx.moveTo(x, y);
      else mmCtx.lineTo(x, y);
    });
    mmCtx.closePath();
    mmCtx.lineWidth = 7;
    mmCtx.strokeStyle = 'rgba(255,255,255,0.28)';
    mmCtx.stroke();
    mmCtx.lineWidth = 3;
    mmCtx.strokeStyle = currentTrackDef.themeColor;
    mmCtx.stroke();

    // Draw racers
    racers.forEach((r) => {
      const nx = (r.pos.x - meta.minX) / meta.span;
      const nz = (r.pos.z - meta.minZ) / meta.span;
      const px = pad + nx * size;
      const py = pad + nz * size;
      mmCtx.beginPath();
      mmCtx.arc(px, py, r.isPlayer ? 5.5 : 3.5, 0, Math.PI * 2);
      mmCtx.fillStyle = r.isPlayer ? '#ffd000' : r.charDef.color;
      mmCtx.fill();
      if (r.isPlayer) {
        mmCtx.lineWidth = 2;
        mmCtx.strokeStyle = '#ffffff';
        mmCtx.stroke();
      }
    });
  }

  function drawSpeedFX() {
    const w = fxCanvas.width;
    const h = fxCanvas.height;
    fxCtx.clearRect(0, 0, w, h);
    if (!playerRacer || screenState !== 'racing') return;

    if (playerRacer.boostTimer > 0) {
      const cx = w * 0.5;
      const cy = h * 0.5;
      const maxR = Math.hypot(cx, cy);
      fxCtx.strokeStyle = playerRacer.driftChain >= 2
        ? 'rgba(255, 160, 0, 0.32)'
        : 'rgba(0, 229, 255, 0.28)';
      fxCtx.lineWidth = 2.5;
      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2 + Math.random() * 0.12;
        const r1 = maxR * (0.48 + Math.random() * 0.16);
        const r2 = maxR * 0.98;
        fxCtx.beginPath();
        fxCtx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
        fxCtx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
        fxCtx.stroke();
      }
    }
  }

  function finishRace() {
    screenState = 'finished';
    soundEngine.inRace = false;
    soundEngine.stopEngine();
    soundEngine.stopBGM();

    const bestLapSaved = isFinite(playerRacer.bestLap) && saveBestRecord(currentTrackDef.id, playerRacer.bestLap);

    // Fill estimated finish times for unfinished AI racers
    const sorted = [...racers].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalProgress - a.totalProgress;
    });

    const trophyMap = { 1: '🏆', 2: '🥈', 3: '🥉' };
    document.getElementById('finish-trophy').textContent = trophyMap[playerRacer.rank] || '🏁';
    document.getElementById('finish-title').textContent = raceMode === 'timetrial'
      ? (bestLapSaved ? 'REKOR LAP BARU!' : 'TIME TRIAL SELESAI!')
      : (playerRacer.rank === 1 ? 'JUARA 1! LUAR BIASA!' : `POSISI KE-${playerRacer.rank}!`);
    document.getElementById('finish-subtitle').textContent = `${currentTrackDef.name} • ${currentTrackDef.laps} Lap`;

    document.getElementById('finish-stats').innerHTML = `
      <div class="f-stat"><small>Total Waktu</small><strong>${formatTime(playerRacer.finishTime)}</strong></div>
      <div class="f-stat"><small>Best Lap</small><strong>${formatTime(playerRacer.bestLap)}</strong></div>
      <div class="f-stat"><small>Buah Wumpa</small><strong>🥭 ${playerRacer.wumpa}/10</strong></div>
    `;

    const standingsEl = document.getElementById('finish-standings');
    standingsEl.innerHTML = '';
    sorted.forEach((r, idx) => {
      const estTime = r.finished
        ? formatTime(r.finishTime)
        : formatTime(raceTime + Math.max(0.4, (currentTrackDef.laps - r.totalProgress) * 26));
      const row = document.createElement('div');
      row.className = `standing-row ${r.isPlayer ? 'is-player' : ''}`;
      row.innerHTML = `
        <span>#${idx + 1} ${r.charDef.emoji} ${r.name} <small style="opacity:.7">(${r.kartDef.name})</small></span>
        <span class="mono">${estTime}</span>
      `;
      standingsEl.appendChild(row);
    });

    document.getElementById('finish-modal').classList.remove('hidden');
  }

  // ==================== MAIN ANIMATION LOOP ====================
  function onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h);
    fxCanvas.width = w;
    fxCanvas.height = h;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', onResize);

  let lastTime = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (screenState === 'menu') {
      if (garageTurntable) {
        if (!isDraggingGarage) garageYaw += dt * 0.55;
        garageTurntable.rotation.y = garageYaw;
        if (garageKartObj) {
          garageKartObj.group.position.y = Math.sin(now * 0.003) * 0.04;
          garageKartObj.wheels.forEach((w) => { w.mesh.rotation.x += dt * 2.2; });
        }
      }
    } else {
      updateRace(dt);
    }

    renderer.render(scene, camera);

    // Clear per-frame justPressed flags
    for (const k in justPressed) {
      justPressed[k] = false;
    }
  }

  // Boot
  onResize();
  initUI();
  enterGarageScene();
  requestAnimationFrame(animate);
})();
