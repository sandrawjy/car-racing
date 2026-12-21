// 3D Track Builder & Spatial Track Query System

window.TrackSystem = (() => {
  const SAMPLES = 480;

  function buildTrack(scene, trackDef) {
    const group = new THREE.Group();
    const controlPts = trackDef.points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    const curve = new THREE.CatmullRomCurve3(controlPts, true, 'catmullrom', 0.45);
    const totalLength = curve.getLength();

    // Sample frames along the curve
    const frames = [];
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < SAMPLES; i++) {
      const t = i / SAMPLES;
      const point = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t).normalize();
      // Keep lateral axis horizontal so the road doesn't twist awkwardly
      const flatTan = new THREE.Vector3(tangent.x, 0, tangent.z).normalize();
      const right = new THREE.Vector3().crossVectors(flatTan, up).normalize();
      frames.push({ t, point, tangent, flatTan, right });
    }

    const halfW = trackDef.roadWidth * 0.5;
    const kerbW = 1.35;
    const wallOffset = halfW + kerbW + 2.2;

    // 1. Build Road Ribbon Mesh
    const roadPositions = [];
    const roadColors = [];
    const roadIndices = [];
    const cRoad = new THREE.Color(trackDef.roadColor);
    const cLine = new THREE.Color(trackDef.roadLineColor);

    // 2. Build Kerbs & Guardrails
    const kerbPositions = [];
    const kerbColors = [];
    const kerbIndices = [];
    const cKerbA = new THREE.Color(trackDef.kerbA);
    const cKerbB = new THREE.Color(trackDef.kerbB);

    const railPositions = [];
    const railIndices = [];

    for (let i = 0; i <= SAMPLES; i++) {
      const f = frames[i % SAMPLES];
      const p = f.point;
      const r = f.right;

      // 6 verts across road width so center dash never bleeds across whole lane:
      // [leftEdge, centerLeft(road), centerLeft(dash), centerRight(dash), centerRight(road), rightEdge]
      const pL = p.clone().addScaledVector(r, -halfW);
      const pCLRoad = p.clone().addScaledVector(r, -0.34);
      const pCLDash = p.clone().addScaledVector(r, -0.32);
      const pCRDash = p.clone().addScaledVector(r, 0.32);
      const pCRRoad = p.clone().addScaledVector(r, 0.34);
      const pR = p.clone().addScaledVector(r, halfW);

      const isDash = (i % 6) < 3;
      const centerCol = isDash ? cLine : cRoad;

      [pL, pCLRoad, pCLDash, pCRDash, pCRRoad, pR].forEach((v, idx) => {
        roadPositions.push(v.x, v.y + (idx === 2 || idx === 3 ? 0.015 : 0), v.z);
        const col = (idx === 2 || idx === 3) ? centerCol : cRoad;
        roadColors.push(col.r, col.g, col.b);
      });

      // Left & Right Kerb verts
      const kLOut = p.clone().addScaledVector(r, -(halfW + kerbW));
      const kLIn = pL.clone();
      const kRIn = pR.clone();
      const kROut = p.clone().addScaledVector(r, halfW + kerbW);
      const kerbCol = (Math.floor(i / 2) % 2 === 0) ? cKerbA : cKerbB;

      [kLOut, kLIn, kRIn, kROut].forEach((v) => {
        kerbPositions.push(v.x, v.y + 0.03, v.z);
        kerbColors.push(kerbCol.r, kerbCol.g, kerbCol.b);
      });

      // Outer Guardrail ribbon (low bright wall)
      const wL = p.clone().addScaledVector(r, -wallOffset);
      const wR = p.clone().addScaledVector(r, wallOffset);
      railPositions.push(wL.x, wL.y - 0.5, wL.z);
      railPositions.push(wL.x, wL.y + 1.15, wL.z);
      railPositions.push(wR.x, wR.y - 0.5, wR.z);
      railPositions.push(wR.x, wR.y + 1.15, wR.z);

      if (i < SAMPLES) {
        const rb = i * 6;
        const rnb = (i + 1) * 6;
        for (let s = 0; s < 5; s++) {
          if (s === 1 || s === 3) continue; // zero-gap separator
          roadIndices.push(rb + s, rnb + s, rb + s + 1);
          roadIndices.push(rb + s + 1, rnb + s, rnb + s + 1);
        }
        const b = i * 4;
        const nb = (i + 1) * 4;
        // Left kerb & Right kerb
        kerbIndices.push(b, nb, b + 1, b + 1, nb, nb + 1);
        kerbIndices.push(b + 2, nb + 2, b + 3, b + 3, nb + 2, nb + 3);
        // Guardrails
        railIndices.push(b, nb, b + 1, b + 1, nb, nb + 1);
        railIndices.push(b + 2, b + 3, nb + 2, b + 3, nb + 3, nb + 2);
      }
    }

    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
    roadGeo.setAttribute('color', new THREE.Float32BufferAttribute(roadColors, 3));
    roadGeo.setIndex(roadIndices);
    roadGeo.computeVertexNormals();
    const roadMesh = new THREE.Mesh(
      roadGeo,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: trackDef.id === 'snow' ? 0.25 : 0.75,
        metalness: trackDef.id === 'neon' ? 0.35 : 0.08,
        side: THREE.DoubleSide
      })
    );
    roadMesh.receiveShadow = true;
    group.add(roadMesh);

    const kerbGeo = new THREE.BufferGeometry();
    kerbGeo.setAttribute('position', new THREE.Float32BufferAttribute(kerbPositions, 3));
    kerbGeo.setAttribute('color', new THREE.Float32BufferAttribute(kerbColors, 3));
    kerbGeo.setIndex(kerbIndices);
    kerbGeo.computeVertexNormals();
    group.add(new THREE.Mesh(
      kerbGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide })
    ));

    const railGeo = new THREE.BufferGeometry();
    railGeo.setAttribute('position', new THREE.Float32BufferAttribute(railPositions, 3));
    railGeo.setIndex(railIndices);
    railGeo.computeVertexNormals();
    group.add(new THREE.Mesh(
      railGeo,
      new THREE.MeshStandardMaterial({
        color: trackDef.railColor,
        roughness: 0.45,
        emissive: trackDef.id === 'neon' ? 0x9333ea : 0x000000,
        emissiveIntensity: trackDef.id === 'neon' ? 0.55 : 0,
        side: THREE.DoubleSide
      })
    ));

    // 3. Track Shoulder / Ground & Water/Lava Plane
    const seaGeo = new THREE.PlaneGeometry(1400, 1400);
    seaGeo.rotateX(-Math.PI / 2);
    const seaMat = new THREE.MeshStandardMaterial({
      color: trackDef.waterColor,
      roughness: trackDef.id === 'lava' ? 0.3 : 0.2,
      metalness: 0.15,
      emissive: trackDef.id === 'lava' ? 0xff3300 : 0x000000,
      emissiveIntensity: trackDef.id === 'lava' ? 0.55 : 0
    });
    const sea = new THREE.Mesh(seaGeo, seaMat);
    sea.position.y = -2.2;
    sea.receiveShadow = true;
    group.add(sea);

    // Track Skirt (connects track edges down to sea level so hills look solid)
    const skirtPos = [];
    const skirtIdx = [];
    for (let i = 0; i <= SAMPLES; i++) {
      const f = frames[i % SAMPLES];
      const pL = f.point.clone().addScaledVector(f.right, -(wallOffset + 0.5));
      const pR = f.point.clone().addScaledVector(f.right, wallOffset + 0.5);
      skirtPos.push(pL.x, pL.y, pL.z);
      skirtPos.push(pL.x, -4, pL.z);
      skirtPos.push(pR.x, pR.y, pR.z);
      skirtPos.push(pR.x, -4, pR.z);
      if (i < SAMPLES) {
        const b = i * 4;
        const nb = (i + 1) * 4;
        skirtIdx.push(b, b + 1, nb, b + 1, nb + 1, nb);
        skirtIdx.push(b + 2, nb + 2, b + 3, b + 3, nb + 2, nb + 3);
      }
    }
    const skirtGeo = new THREE.BufferGeometry();
    skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPos, 3));
    skirtGeo.setIndex(skirtIdx);
    skirtGeo.computeVertexNormals();
    group.add(new THREE.Mesh(
      skirtGeo,
      new THREE.MeshStandardMaterial({ color: trackDef.groundColor, roughness: 0.9, side: THREE.DoubleSide })
    ));

    // 4. Start/Finish Gantry Arch at t = 0
    const startFrame = frames[0];
    const startGantry = new THREE.Group();
    startGantry.position.copy(startFrame.point);
    const startAngle = Math.atan2(startFrame.flatTan.x, startFrame.flatTan.z);
    startGantry.rotation.y = startAngle;

    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.4, roughness: 0.4 });
    [-halfW - 1.0, halfW + 1.0].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 8.2, 1.1), pillarMat);
      pillar.position.set(px, 4.1, 0);
      pillar.castShadow = true;
      startGantry.add(pillar);
    });

    // Checkerboard Banner
    const bannerCanvas = document.createElement('canvas');
    bannerCanvas.width = 256;
    bannerCanvas.height = 64;
    const bctx = bannerCanvas.getContext('2d');
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 16; x++) {
        bctx.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#111827';
        bctx.fillRect(x * 16, y * 16, 16, 16);
      }
    }
    const bannerTex = new THREE.CanvasTexture(bannerCanvas);
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(trackDef.roadWidth + 2.4, 2.2, 0.8),
      new THREE.MeshBasicMaterial({ map: bannerTex })
    );
    banner.position.set(0, 7.6, 0);
    startGantry.add(banner);

    // Checkerboard Strip on Floor
    const lineStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(trackDef.roadWidth, 2.6),
      new THREE.MeshBasicMaterial({ map: bannerTex, side: THREE.DoubleSide })
    );
    lineStrip.rotation.x = -Math.PI / 2;
    lineStrip.position.y = 0.05;
    startGantry.add(lineStrip);
    group.add(startGantry);

    // 5. Turbo Pads (with forward chevron arrows)
    const turboPads = [];
    const arrowCanvas = document.createElement('canvas');
    arrowCanvas.width = 128;
    arrowCanvas.height = 192;
    const actx = arrowCanvas.getContext('2d');
    actx.fillStyle = '#064e3b';
    actx.fillRect(0, 0, 128, 192);
    actx.strokeStyle = '#00ff99';
    actx.lineWidth = 18;
    actx.lineCap = 'round';
    actx.lineJoin = 'round';
    // Chevrons pointing DOWN on canvas (y increases -> UV v=0 -> local -Y -> after rotX(-PI/2) points +Z forward!)
    [24, 84, 144].forEach((cy) => {
      actx.beginPath();
      actx.moveTo(22, cy);
      actx.lineTo(64, cy + 34);
      actx.lineTo(106, cy);
      actx.stroke();
    });
    const arrowTex = new THREE.CanvasTexture(arrowCanvas);

    trackDef.turboPads.forEach((tVal) => {
      const idx = Math.floor(tVal * SAMPLES) % SAMPLES;
      const f = frames[idx];
      const padGroup = new THREE.Group();
      padGroup.position.copy(f.point);
      padGroup.position.y += 0.08;
      padGroup.rotation.y = Math.atan2(f.flatTan.x, f.flatTan.z);

      const padMat = new THREE.MeshBasicMaterial({ map: arrowTex, side: THREE.DoubleSide });
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 7.2), padMat);
      pad.rotation.x = -Math.PI / 2;
      padGroup.add(pad);

      const glow = new THREE.Mesh(
        new THREE.PlaneGeometry(4.9, 7.5),
        new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
      );
      glow.rotation.x = -Math.PI / 2;
      glow.position.y = -0.01;
      padGroup.add(glow);

      group.add(padGroup);
      turboPads.push({ pos: f.point.clone(), t: tVal, radius: 4.5, mesh: glow });
    });

    // 6. Jump Ramps (true 3D wedge mesh, always slopes UP along track forward +Z)
    const ramps = [];
    function createWedgeGeometry(width, height, length) {
      const hw = width * 0.5;
      const hl = length * 0.5;
      // 6 vertices of a triangular prism wedge:
      // Back bottom (-hl, 0), Front bottom (+hl, 0), Front top (+hl, height)
      const verts = new Float32Array([
        // Slope face
        -hw, 0.04, -hl,   hw, 0.04, -hl,   hw, height, hl,
        -hw, 0.04, -hl,   hw, height, hl, -hw, height, hl,
        // Front vertical lip
        -hw, 0.04, hl,    hw, 0.04, hl,    hw, height, hl,
        -hw, 0.04, hl,    hw, height, hl, -hw, height, hl,
        // Left side triangle
        -hw, 0.04, -hl,  -hw, height, hl, -hw, 0.04, hl,
        // Right side triangle
         hw, 0.04, -hl,   hw, 0.04, hl,   hw, height, hl
      ]);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      geo.computeVertexNormals();
      return geo;
    }

    const sharedWedgeGeo = createWedgeGeometry(6.8, 1.75, 8.0);
    const rampMat = new THREE.MeshStandardMaterial({
      color: 0xff7a18,
      roughness: 0.35,
      emissive: 0xff4500,
      emissiveIntensity: 0.35,
      side: THREE.DoubleSide
    });
    const rampStripeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide });

    trackDef.ramps.forEach((tVal) => {
      const idx = Math.floor(tVal * SAMPLES) % SAMPLES;
      const f = frames[idx];
      const rampGroup = new THREE.Group();
      rampGroup.position.copy(f.point);
      rampGroup.rotation.y = Math.atan2(f.flatTan.x, f.flatTan.z);

      const rampMesh = new THREE.Mesh(sharedWedgeGeo, rampMat);
      rampGroup.add(rampMesh);

      // Glowing yellow launch strip at top edge (+Z)
      const lip = new THREE.Mesh(new THREE.BoxGeometry(6.9, 0.16, 0.55), rampStripeMat);
      lip.position.set(0, 1.72, 3.75);
      rampGroup.add(lip);

      group.add(rampGroup);

      ramps.push({
        pos: f.point.clone(),
        tan: f.flatTan.clone(),
        radius: 4.6
      });
    });

    // 6b. Track Obstacles (themed upright hazards on lane sides/corners to dodge)
    const obstacles = [];
    [0.27, 0.49, 0.69, 0.84].forEach((tVal, oIdx) => {
      const idx = Math.floor(tVal * SAMPLES) % SAMPLES;
      const f = frames[idx];
      const lat = (oIdx % 2 === 0 ? -1 : 1) * (halfW * 0.45);
      const pos = f.point.clone().addScaledVector(f.right, lat);

      const obsGroup = new THREE.Group();
      obsGroup.position.copy(pos);

      if (trackDef.propType === 'beach') {
        // Upright striped wooden hazard barrel
        const barrel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.95, 1.0, 2.0, 12),
          new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.7 })
        );
        barrel.position.y = 1.0;
        barrel.castShadow = true;
        obsGroup.add(barrel);
        const band = new THREE.Mesh(
          new THREE.CylinderGeometry(1.02, 1.02, 0.45, 12),
          new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.35 })
        );
        band.position.y = 1.05;
        obsGroup.add(band);
      } else if (trackDef.propType === 'lava') {
        // Glowing magma boulder
        const boulder = new THREE.Mesh(
          new THREE.DodecahedronGeometry(1.15, 0),
          new THREE.MeshStandardMaterial({ color: 0x291512, emissive: 0xff4500, emissiveIntensity: 0.45, roughness: 0.7 })
        );
        boulder.position.y = 1.05;
        boulder.castShadow = true;
        obsGroup.add(boulder);
      } else if (trackDef.propType === 'snow') {
        // Cute Snowman obstacle (upright!)
        const bot = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
        bot.position.y = 0.85;
        obsGroup.add(bot);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
        head.position.y = 2.1;
        obsGroup.add(head);
        const nose = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.5, 7), new THREE.MeshStandardMaterial({ color: 0xf97316 }));
        nose.rotation.x = Math.PI / 2;
        nose.position.set(0, 2.1, 0.7);
        obsGroup.add(nose);
      } else if (trackDef.propType === 'galaxy') {
        // Cosmic Star Mine / Floating Asteroid Hazard (upright!)
        const pad = new THREE.Mesh(
          new THREE.CylinderGeometry(1.25, 1.4, 0.24, 12),
          new THREE.MeshStandardMaterial({ color: 0x1e1b4b, emissive: 0x38bdf8, emissiveIntensity: 0.5 })
        );
        pad.position.y = 0.12;
        obsGroup.add(pad);

        const core = new THREE.Mesh(
          new THREE.DodecahedronGeometry(1.05, 0),
          new THREE.MeshStandardMaterial({ color: 0x4c1d95, emissive: 0xd946ef, emissiveIntensity: 0.65, roughness: 0.4 })
        );
        core.position.y = 1.35;
        obsGroup.add(core);

        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.35, 0.12, 8, 18),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.85 })
        );
        ring.rotation.x = Math.PI / 2 - 0.3;
        ring.position.y = 1.35;
        obsGroup.add(ring);
      } else {
        // Neon laser pylon
        const pylon = new THREE.Mesh(
          new THREE.ConeGeometry(0.85, 2.6, 8),
          new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 0.65, roughness: 0.3 })
        );
        pylon.position.y = 1.3;
        obsGroup.add(pylon);
      }

      group.add(obsGroup);
      obstacles.push({ pos, radius: 1.85, mesh: obsGroup });
    });

    // 7. Item Boxes (rows of 3 across track at 5 points)
    const itemBoxes = [];
    [0.18, 0.35, 0.55, 0.74, 0.93].forEach((tVal) => {
      const idx = Math.floor(tVal * SAMPLES) % SAMPLES;
      const f = frames[idx];
      [-4.2, 0, 4.2].forEach((lat) => {
        const pos = f.point.clone().addScaledVector(f.right, lat);
        pos.y += 1.25;
        const mesh = Models.createItemBoxMesh();
        mesh.position.copy(pos);
        group.add(mesh);
        itemBoxes.push({
          mesh,
          pos,
          active: true,
          respawnTimer: 0
        });
      });
    });

    // 8. Wumpa Fruits (clusters along curves & straights)
    const wumpas = [];
    for (let c = 0; c < 14; c++) {
      const baseT = (c * 0.068 + 0.05) % 1;
      const latSign = c % 2 === 0 ? -3.4 : 3.4;
      for (let k = 0; k < 4; k++) {
        const idx = Math.floor(((baseT + k * 0.008) % 1) * SAMPLES) % SAMPLES;
        const f = frames[idx];
        const pos = f.point.clone().addScaledVector(f.right, latSign);
        pos.y += 1.05;
        const mesh = Models.createWumpaMesh();
        mesh.position.copy(pos);
        group.add(mesh);
        wumpas.push({
          mesh,
          pos,
          active: true,
          respawnTimer: 0
        });
      }
    }

    // 9. Scenery Props outside guardrails
    for (let i = 0; i < SAMPLES; i += 9) {
      const f = frames[i];
      const side = (i % 18 === 0) ? -1 : 1;
      const dist = wallOffset + 5.5 + ((i * 7) % 14);
      const pos = f.point.clone().addScaledVector(f.right, side * dist);
      // Avoid placing props too close to other track segments
      let tooClose = false;
      for (let j = 0; j < SAMPLES; j += 10) {
        if (Math.abs(j - i) < 16) continue;
        if (pos.distanceTo(frames[j].point) < wallOffset + 3.5) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) {
        const prop = Models.createPropMesh(trackDef.propType, i);
        prop.position.copy(pos);
        // Place scenery firmly at water/ground base or on a solid pedestal mound
        const baseY = Math.max(pos.y - 0.5, -2.0);
        prop.position.y = baseY;
        if (baseY > -1.8 && trackDef.propType !== 'galaxy') {
          const moundH = baseY + 3.0;
          const mound = new THREE.Mesh(
            new THREE.CylinderGeometry(3.2, 4.6, moundH, 8),
            new THREE.MeshStandardMaterial({ color: trackDef.groundColor, roughness: 0.9 })
          );
          mound.position.y = -moundH * 0.5;
          prop.add(mound);
        }
        prop.rotation.y = (i * 1.37) % (Math.PI * 2);
        group.add(prop);
      }
    }

    // 10. Milky Way / Galaxy Skybox: Starfield, Milky Way Band & Giant Ringed Planets
    const galaxySpinners = [];
    if (trackDef.propType === 'galaxy') {
      const starCount = 1600;
      const starPos = new Float32Array(starCount * 3);
      const starCol = new Float32Array(starCount * 3);
      const palette = [
        new THREE.Color(0xffffff),
        new THREE.Color(0x93c5fd),
        new THREE.Color(0xfde047),
        new THREE.Color(0xf472b6),
        new THREE.Color(0xc084fc)
      ];

      for (let s = 0; s < starCount; s++) {
        let sx, sy, sz;
        if (s < 1000) {
          // Full sky dome stars
          const theta = Math.random() * Math.PI * 2;
          const phi = Math.acos(Math.random() * 0.92 + 0.05);
          const rad = 260 + Math.random() * 220;
          sx = rad * Math.sin(phi) * Math.cos(theta);
          sy = rad * Math.cos(phi) - 20;
          sz = rad * Math.sin(phi) * Math.sin(theta);
        } else {
          // Dense diagonal Milky Way band across the sky
          const tBand = Math.random() * Math.PI * 2;
          const spread = (Math.random() - 0.5) * 38;
          const rad = 320 + Math.random() * 60;
          sx = Math.cos(tBand) * rad;
          sy = Math.sin(tBand) * rad * 0.55 + spread + 60;
          sz = Math.sin(tBand) * rad * 0.85 - 70;
        }
        starPos[s * 3] = sx;
        starPos[s * 3 + 1] = sy;
        starPos[s * 3 + 2] = sz;

        const c = palette[s % palette.length];
        starCol[s * 3] = c.r;
        starCol[s * 3 + 1] = c.g;
        starCol[s * 3 + 2] = c.b;
      }

      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
      const starMat = new THREE.PointsMaterial({
        size: 3.0,
        vertexColors: true,
        transparent: true,
        opacity: 0.95,
        fog: false
      });
      group.add(new THREE.Points(starGeo, starMat));

      // Giant Saturn-like Ringed Planet in the sky
      const giantPlanet = new THREE.Group();
      giantPlanet.position.set(70, 95, -240);
      const gSphere = new THREE.Mesh(
        new THREE.SphereGeometry(28, 24, 20),
        new THREE.MeshStandardMaterial({
          color: 0x7c3aed,
          emissive: 0x4c1d95,
          emissiveIntensity: 0.65,
          roughness: 0.5,
          fog: false
        })
      );
      giantPlanet.add(gSphere);

      const gRing = new THREE.Mesh(
        new THREE.TorusGeometry(48, 3.6, 8, 48),
        new THREE.MeshBasicMaterial({ color: 0xf472b6, transparent: true, opacity: 0.85, fog: false })
      );
      gRing.rotation.x = Math.PI / 2 - 0.38;
      gRing.rotation.y = 0.22;
      giantPlanet.add(gRing);

      const gRingOuter = new THREE.Mesh(
        new THREE.TorusGeometry(58, 1.8, 8, 48),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.7, fog: false })
      );
      gRingOuter.rotation.x = Math.PI / 2 - 0.38;
      gRingOuter.rotation.y = 0.22;
      giantPlanet.add(gRingOuter);

      group.add(giantPlanet);
      galaxySpinners.push(giantPlanet);

      // Glowing Nebula Moon on opposite horizon
      const moon = new THREE.Mesh(
        new THREE.SphereGeometry(18, 20, 16),
        new THREE.MeshStandardMaterial({
          color: 0xfde047,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.8,
          roughness: 0.4,
          fog: false
        })
      );
      moon.position.set(-165, 76, -180);
      group.add(moon);
    }

    scene.add(group);

    // Spatial Lookup Helper
    function getTrackInfo(pos, hintIdx = -1) {
      let bestIdx = 0;
      let bestDistSq = Infinity;

      if (hintIdx >= 0 && hintIdx < SAMPLES) {
        // Local search window +/- 32 samples first
        for (let offset = -32; offset <= 32; offset++) {
          const idx = (hintIdx + offset + SAMPLES) % SAMPLES;
          const d = pos.distanceToSquared(frames[idx].point);
          if (d < bestDistSq) {
            bestDistSq = d;
            bestIdx = idx;
          }
        }
        // Fallback to global search if kart teleported or drifted far
        if (bestDistSq > 900) {
          for (let i = 0; i < SAMPLES; i++) {
            const d = pos.distanceToSquared(frames[i].point);
            if (d < bestDistSq) {
              bestDistSq = d;
              bestIdx = i;
            }
          }
        }
      } else {
        for (let i = 0; i < SAMPLES; i++) {
          const d = pos.distanceToSquared(frames[i].point);
          if (d < bestDistSq) {
            bestDistSq = d;
            bestIdx = i;
          }
        }
      }

      const f = frames[bestIdx];
      const delta = new THREE.Vector3().subVectors(pos, f.point);
      // Project onto tangent for smoother interpolated height/t
      const along = delta.dot(f.flatTan);
      const nextF = frames[(bestIdx + 1) % SAMPLES];
      const segLen = f.point.distanceTo(nextF.point) || 1;
      const frac = Math.max(-0.5, Math.min(0.95, along / segLen));

      const interpPoint = f.point.clone().addScaledVector(f.flatTan, along);
      interpPoint.y = f.point.y + (nextF.point.y - f.point.y) * Math.max(0, frac);

      const lateralOffset = delta.dot(f.right);
      const isOnRoad = Math.abs(lateralOffset) <= halfW + 0.8;

      return {
        idx: bestIdx,
        t: ((bestIdx + Math.max(0, frac)) / SAMPLES) % 1,
        point: interpPoint,
        tangent: f.flatTan,
        right: f.right,
        lateralOffset,
        isOnRoad,
        wallLimit: wallOffset - 1.2,
        groundY: interpPoint.y
      };
    }

    return {
      group,
      curve,
      frames,
      totalLength,
      turboPads,
      ramps,
      obstacles,
      galaxySpinners,
      itemBoxes,
      wumpas,
      getTrackInfo
    };
  }

  // Generate normalized 2D points for Minimap / Track Card SVG
  function get2DTrackOutline(trackDef, steps = 90) {
    const pts = trackDef.points.map((p) => new THREE.Vector3(p[0], 0, p[2]));
    const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.45);
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    const raw = [];
    for (let i = 0; i < steps; i++) {
      const p = curve.getPointAt(i / steps);
      raw.push(p);
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    const span = Math.max(maxX - minX, maxZ - minZ) || 1;
    return raw.map((p) => ({
      x: (p.x - minX) / span,
      y: (p.z - minZ) / span,
      rawX: p.x,
      rawZ: p.z,
      minX,
      minZ,
      span
    }));
  }

  return {
    SAMPLES,
    buildTrack,
    get2DTrackOutline
  };
})();
