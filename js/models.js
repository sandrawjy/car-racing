// Procedural 3D Models for Karts, Characters, Items, and Track Props (Three.js)

window.Models = (() => {
  const matCache = {};

  function stdMat(color, roughness = 0.55, metalness = 0.15, emissive = 0x000000, emissiveIntensity = 0) {
    const key = `${color}_${roughness}_${metalness}_${emissive}_${emissiveIntensity}`;
    if (!matCache[key]) {
      matCache[key] = new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        emissive,
        emissiveIntensity
      });
    }
    return matCache[key];
  }

  function makeWheel(radius, width, rimColor = 0xd97706) {
    const g = new THREE.Group();
    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, width, 16),
      stdMat(0x1e293b, 0.85, 0.05)
    );
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    g.add(tire);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.03, 12),
      stdMat(rimColor, 0.35, 0.55)
    );
    rim.rotation.z = Math.PI / 2;
    g.add(rim);

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width + 0.06, 8),
      stdMat(0xf8fafc, 0.3, 0.7)
    );
    hub.rotation.z = Math.PI / 2;
    g.add(hub);
    return g;
  }

  function buildCharacter(charDef) {
    const charGroup = new THREE.Group();
    const mainColor = new THREE.Color(charDef.color);
    const accentColor = new THREE.Color(charDef.accent);

    // Torso
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.38, 0.65, 10),
      stdMat(charDef.id === 'cortexa' ? accentColor : mainColor, 0.6, 0.1)
    );
    torso.position.y = 0.35;
    torso.castShadow = true;
    charGroup.add(torso);

    // Hands gripping wheel
    [-0.36, 0.36].forEach((x) => {
      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.16, 0.42),
        stdMat(charDef.id === 'bandi' ? 0xef4444 : mainColor, 0.55, 0.1)
      );
      arm.position.set(x, 0.48, 0.28);
      arm.rotation.x = 0.25;
      charGroup.add(arm);
    });

    // Head group (rotates slightly when steering)
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.85, 0.02);

    const headGeo = charDef.id === 'cortexa'
      ? new THREE.BoxGeometry(0.58, 0.64, 0.56)
      : new THREE.SphereGeometry(0.35, 14, 12);
    const head = new THREE.Mesh(headGeo, stdMat(mainColor, 0.5, 0.08));
    head.castShadow = true;
    headGroup.add(head);

    // Eyes
    [-0.12, 0.12].forEach((ex) => {
      const eyeWhite = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 8, 8),
        stdMat(0xffffff, 0.2, 0)
      );
      eyeWhite.position.set(ex, 0.08, 0.29);
      headGroup.add(eyeWhite);

      const pupil = new THREE.Mesh(
        new THREE.SphereGeometry(0.045, 8, 8),
        stdMat(charDef.id === 'pura' ? 0x16a34a : 0x0f172a, 0.1, 0)
      );
      pupil.position.set(ex, 0.08, 0.35);
      headGroup.add(pupil);
    });

    // Character-specific details (very visible from chase cam too!)
    if (charDef.id === 'bandi') {
      // Snout
      const snout = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.3, 10),
        stdMat(0xfdba74, 0.6, 0.05)
      );
      snout.rotation.x = Math.PI / 2;
      snout.position.set(0, -0.04, 0.36);
      headGroup.add(snout);
      // Brown spiky mohawk
      for (let i = 0; i < 4; i++) {
        const spike = new THREE.Mesh(
          new THREE.ConeGeometry(0.11, 0.32, 6),
          stdMat(0x5c2c0e, 0.7, 0.05)
        );
        spike.position.set(0, 0.34 - i * 0.04, 0.08 - i * 0.14);
        spike.rotation.x = -0.35 - i * 0.28;
        headGroup.add(spike);
      }
      // Big ears
      [-0.3, 0.3].forEach((ex) => {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 7), stdMat(mainColor));
        ear.position.set(ex, 0.26, -0.05);
        ear.rotation.z = ex > 0 ? -0.45 : 0.45;
        headGroup.add(ear);
      });
    } else if (charDef.id === 'koko') {
      // Ponytail + Pink Goggles
      const ponytail = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 0.45, 8),
        stdMat(0xfde047, 0.5, 0.1)
      );
      ponytail.position.set(0, 0.2, -0.34);
      ponytail.rotation.x = -1.1;
      headGroup.add(ponytail);

      const goggles = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.14, 0.2),
        stdMat(0xec4899, 0.3, 0.4)
      );
      goggles.position.set(0, 0.22, 0.22);
      headGroup.add(goggles);

      const flower = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.12, 0),
        stdMat(0xf43f5e, 0.4, 0.1)
      );
      flower.position.set(0.26, 0.3, -0.05);
      headGroup.add(flower);
    } else if (charDef.id === 'cortexa') {
      // Tall flat hair + N badge + goatee
      const hair = new THREE.Mesh(
        new THREE.BoxGeometry(0.66, 0.16, 0.56),
        stdMat(0x1e1b4b, 0.7, 0.1)
      );
      hair.position.set(0, 0.35, -0.04);
      headGroup.add(hair);

      const nBadge = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.18, 0.06),
        stdMat(0x94a3b8, 0.2, 0.8)
      );
      nBadge.position.set(0, 0.18, 0.29);
      headGroup.add(nBadge);

      const capeCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.46, 0.22, 10, 1, true, Math.PI * 0.65, Math.PI * 1.7),
        stdMat(0x7c3aed, 0.5, 0.2)
      );
      capeCollar.position.set(0, 0.56, -0.06);
      charGroup.add(capeCollar);
    } else if (charDef.id === 'dingo') {
      // Croc snout + Flamethrower tank backpack!
      const snout = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.18, 0.38),
        stdMat(0x22c55e, 0.5, 0.1)
      );
      snout.position.set(0, -0.06, 0.34);
      headGroup.add(snout);

      const tank = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 0.55, 10),
        stdMat(0xf97316, 0.35, 0.45)
      );
      tank.position.set(0, 0.42, -0.36);
      charGroup.add(tank);
    } else if (charDef.id === 'pura') {
      // Tiger ears + trailing red ninja scarf
      [-0.24, 0.24].forEach((ex) => {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 6), stdMat(0xf59e0b));
        ear.position.set(ex, 0.32, 0);
        headGroup.add(ear);
      });
      const headband = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.36, 0.11, 12),
        stdMat(0xef4444, 0.5, 0.1)
      );
      headGroup.add(headband);

      const scarf = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.12, 0.62),
        stdMat(0xef4444, 0.5, 0.1)
      );
      scarf.position.set(0.12, 0.62, -0.35);
      scarf.rotation.x = 0.25;
      scarf.rotation.y = -0.2;
      charGroup.add(scarf);
    }

    charGroup.add(headGroup);
    return { charGroup, headGroup };
  }

  function createKartAssembly(charDef, kartDef) {
    const root = new THREE.Group();
    const chassis = new THREE.Group();
    root.add(chassis);

    const bodyCol = new THREE.Color(kartDef.bodyColor);
    const trimCol = new THREE.Color(kartDef.trimColor);
    const wr = kartDef.wheelRadius;
    const isMonster = kartDef.id === 'monster';
    const chassisY = isMonster ? 0.48 : 0.32;

    // Base floor pan
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.22, 2.5),
      stdMat(0x0f172a, 0.7, 0.3)
    );
    floor.position.y = chassisY;
    floor.castShadow = true;
    chassis.add(floor);

    if (kartDef.id === 'buggy') {
      // Classic CTR kart nose & side pods
      const nose = new THREE.Mesh(
        new THREE.BoxGeometry(1.05, 0.38, 1.35),
        stdMat(bodyCol, 0.35, 0.25)
      );
      nose.position.set(0, chassisY + 0.22, 0.55);
      nose.castShadow = true;
      chassis.add(nose);

      const hoodStripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.4, 1.38),
        stdMat(trimCol, 0.3, 0.2)
      );
      hoodStripe.position.set(0, chassisY + 0.23, 0.55);
      chassis.add(hoodStripe);

      [-0.78, 0.78].forEach((sx) => {
        const pod = new THREE.Mesh(
          new THREE.BoxGeometry(0.38, 0.32, 1.45),
          stdMat(bodyCol, 0.4, 0.2)
        );
        pod.position.set(sx, chassisY + 0.16, -0.05);
        pod.castShadow = true;
        chassis.add(pod);
      });

      // Spoiler
      const wing = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 0.1, 0.42),
        stdMat(trimCol, 0.3, 0.4)
      );
      wing.position.set(0, chassisY + 0.85, -1.15);
      wing.rotation.x = 0.2;
      chassis.add(wing);

      [-0.5, 0.5].forEach((px) => {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.55, 0.16), stdMat(0x334155));
        strut.position.set(px, chassisY + 0.56, -1.1);
        chassis.add(strut);
      });
    } else if (kartDef.id === 'rocket') {
      // Sleek aero fuselage + twin jet turbines
      const hull = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.62, 2.7, 10),
        stdMat(bodyCol, 0.25, 0.55)
      );
      hull.rotation.x = Math.PI / 2;
      hull.position.set(0, chassisY + 0.26, 0.1);
      hull.castShadow = true;
      chassis.add(hull);

      [-0.75, 0.75].forEach((sx) => {
        const jet = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.28, 1.4, 12),
          stdMat(0x334155, 0.3, 0.75)
        );
        jet.rotation.x = Math.PI / 2;
        jet.position.set(sx, chassisY + 0.28, -0.35);
        chassis.add(jet);

        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.25, 0.04, 8, 14),
          stdMat(trimCol, 0.2, 0.5, trimCol, 0.7)
        );
        ring.position.set(sx, chassisY + 0.28, 0.35);
        chassis.add(ring);
      });

      const fin = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.7, 0.8),
        stdMat(trimCol, 0.3, 0.4)
      );
      fin.position.set(0, chassisY + 0.68, -0.95);
      chassis.add(fin);
    } else if (kartDef.id === 'monster') {
      // Lifted rugged 4x4 truck body + bullbar
      const truckBody = new THREE.Mesh(
        new THREE.BoxGeometry(1.55, 0.55, 2.35),
        stdMat(bodyCol, 0.5, 0.2)
      );
      truckBody.position.set(0, chassisY + 0.32, 0);
      truckBody.castShadow = true;
      chassis.add(truckBody);

      const bullbar = new THREE.Mesh(
        new THREE.BoxGeometry(1.65, 0.28, 0.22),
        stdMat(trimCol, 0.3, 0.7)
      );
      bullbar.position.set(0, chassisY + 0.24, 1.28);
      chassis.add(bullbar);

      const rollbar = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.07, 8, 14, Math.PI),
        stdMat(0xfacc15, 0.3, 0.6)
      );
      rollbar.position.set(0, chassisY + 0.6, -0.65);
      chassis.add(rollbar);
    } else {
      // Cyber Drift Hyper: futuristic wedge + glowing neon trim
      const wedge = new THREE.Mesh(
        new THREE.BoxGeometry(1.55, 0.28, 2.55),
        stdMat(bodyCol, 0.2, 0.6)
      );
      wedge.position.set(0, chassisY + 0.2, 0.05);
      wedge.castShadow = true;
      chassis.add(wedge);

      const neonStrip = new THREE.Mesh(
        new THREE.BoxGeometry(1.66, 0.09, 2.45),
        stdMat(trimCol, 0.2, 0.2, trimCol, 1.1)
      );
      neonStrip.position.set(0, chassisY + 0.04, 0.02);
      chassis.add(neonStrip);

      const rearWing = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, 0.08, 0.38),
        stdMat(0x0f172a, 0.2, 0.8)
      );
      rearWing.position.set(0, chassisY + 0.68, -1.18);
      chassis.add(rearWing);
    }

    // Steering wheel
    const swGroup = new THREE.Group();
    swGroup.position.set(0, chassisY + 0.52, 0.35);
    const sw = new THREE.Mesh(
      new THREE.TorusGeometry(0.2, 0.04, 8, 12),
      stdMat(0x111827, 0.5, 0.4)
    );
    sw.rotation.x = 0.45;
    swGroup.add(sw);
    chassis.add(swGroup);

    // Dual Exhaust Pipes + Boost Flame Cones
    const flames = [];
    [-0.4, 0.4].forEach((ex) => {
      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.14, 0.45, 10),
        stdMat(0x94a3b8, 0.25, 0.85)
      );
      pipe.rotation.x = Math.PI / 2 - 0.2;
      pipe.position.set(ex, chassisY + 0.26, -1.25);
      chassis.add(pipe);

      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.2, 0.9, 8),
        new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.9 })
      );
      flame.rotation.x = -Math.PI / 2;
      flame.position.set(ex, chassisY + 0.28, -1.75);
      flame.visible = false;
      chassis.add(flame);
      flames.push(flame);
    });

    // Character seated inside
    const { charGroup, headGroup } = buildCharacter(charDef);
    charGroup.position.set(0, chassisY + 0.14, -0.15);
    chassis.add(charGroup);

    // Wheels (FL, FR, RL, RR)
    const wheelW = isMonster ? 0.52 : 0.36;
    const wheelX = isMonster ? 1.05 : 0.92;
    const wheelPositions = [
      [-wheelX, wr, 0.92],
      [wheelX, wr, 0.92],
      [-wheelX, wr, -0.88],
      [wheelX, wr, -0.88]
    ];
    const wheels = wheelPositions.map(([x, y, z], idx) => {
      const wPivot = new THREE.Group();
      wPivot.position.set(x, y, z);
      const wMesh = makeWheel(wr, wheelW, idx < 2 ? 0xf59e0b : 0xd97706);
      wPivot.add(wMesh);
      root.add(wPivot);
      return { pivot: wPivot, mesh: wMesh };
    });

    // Protective Aku-Totem Shield Bubble + Floating Mask
    const shieldGroup = new THREE.Group();
    const bubble = new THREE.Mesh(
      new THREE.SphereGeometry(1.75, 16, 12),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        wireframe: true,
        transparent: true,
        opacity: 0.45
      })
    );
    shieldGroup.add(bubble);
    const mask = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.65, 0.16),
      stdMat(0xf59e0b, 0.4, 0.3, 0xff9500, 0.5)
    );
    mask.position.set(1.5, 1.0, 0);
    shieldGroup.add(mask);
    shieldGroup.position.y = 0.95;
    shieldGroup.visible = false;
    root.add(shieldGroup);

    return {
      group: root,
      chassis,
      wheels,
      flames,
      headGroup,
      swGroup,
      shieldGroup
    };
  }

  function createWumpaMesh() {
    const g = new THREE.Group();
    const fruit = new THREE.Mesh(
      new THREE.SphereGeometry(0.52, 12, 10),
      stdMat(0xff7a18, 0.35, 0.1, 0xff4500, 0.35)
    );
    fruit.scale.set(1, 1.15, 1);
    g.add(fruit);

    const topFlush = new THREE.Mesh(
      new THREE.SphereGeometry(0.44, 10, 8),
      stdMat(0x9333ea, 0.4, 0.1)
    );
    topFlush.position.y = 0.22;
    g.add(topFlush);

    const leaf = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.4, 5),
      stdMat(0x22c55e, 0.5, 0.1)
    );
    leaf.position.set(0.12, 0.68, 0);
    leaf.rotation.z = -0.5;
    g.add(leaf);
    return g;
  }

  function createItemBoxMesh() {
    const g = new THREE.Group();
    const outer = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 1.45, 1.45),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        roughness: 0.25,
        metalness: 0.3,
        emissive: 0xd97706,
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.88
      })
    );
    g.add(outer);

    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.52, 0),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff })
    );
    g.add(core);
    return g;
  }

  function createPropMesh(type, idx = 0) {
    const g = new THREE.Group();
    if (type === 'beach') {
      if (idx % 3 === 0) {
        // Palm Tree
        for (let i = 0; i < 5; i++) {
          const seg = new THREE.Mesh(
            new THREE.CylinderGeometry(0.32 - i * 0.04, 0.38 - i * 0.04, 1.8, 7),
            stdMat(0x92400e, 0.9, 0)
          );
          seg.position.set(i * 0.18, i * 1.65 + 0.9, 0);
          seg.rotation.z = -0.08 * i;
          seg.castShadow = true;
          g.add(seg);
        }
        const top = new THREE.Group();
        top.position.set(0.75, 8.6, 0);
        for (let a = 0; a < 6; a++) {
          const frondPivot = new THREE.Group();
          frondPivot.rotation.y = (a / 6) * Math.PI * 2;
          const frond = new THREE.Mesh(
            new THREE.ConeGeometry(0.65, 3.6, 5),
            stdMat(0x16a34a, 0.65, 0.05)
          );
          // Cone tip (+Y) rotates to +Z (outward) and droops slightly downward
          frond.rotation.x = Math.PI / 2 + 0.35;
          frond.position.set(0, -0.25, 1.75);
          frondPivot.add(frond);
          top.add(frondPivot);
        }
        g.add(top);
      } else {
        // Tiki Totem
        const totem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.75, 0.85, 4.5, 8),
          stdMat(0x78350f, 0.85, 0.05)
        );
        totem.position.y = 2.25;
        totem.castShadow = true;
        g.add(totem);
        const eyes = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 0.32, 0.9),
          stdMat(0xfacc15, 0.3, 0.2, 0xff9500, 0.5)
        );
        eyes.position.y = 3.2;
        g.add(eyes);
      }
    } else if (type === 'lava') {
      if (idx % 2 === 0) {
        // Volcanic spire + glowing lava crystal
        const rock = new THREE.Mesh(
          new THREE.ConeGeometry(2.2, 7.5, 6),
          stdMat(0x291512, 0.9, 0.1)
        );
        rock.position.y = 3.6;
        rock.castShadow = true;
        g.add(rock);

        const crystal = new THREE.Mesh(
          new THREE.OctahedronGeometry(1.1, 0),
          stdMat(0xff4500, 0.2, 0.2, 0xff3c00, 0.9)
        );
        crystal.position.set(1.2, 1.5, 0.6);
        g.add(crystal);
      } else {
        // Giant Dino Rib Bone (centered arch with both ends grounded)
        const bone = new THREE.Mesh(
          new THREE.TorusGeometry(3.8, 0.42, 7, 12, Math.PI * 0.72),
          stdMat(0xe7e5e4, 0.75, 0.05)
        );
        bone.rotation.z = 0.44;
        bone.position.y = -1.1;
        bone.castShadow = true;
        g.add(bone);
      }
    } else if (type === 'snow') {
      if (idx % 3 === 0) {
        // Ice Crystal
        const crystal = new THREE.Mesh(
          new THREE.ConeGeometry(1.2, 5.2, 6),
          stdMat(0x38bdf8, 0.15, 0.4, 0x0284c7, 0.5)
        );
        crystal.position.y = 2.6;
        g.add(crystal);
      } else {
        // Snowy Pine Tree
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 2.0, 6), stdMat(0x5c2c0e));
        trunk.position.y = 1.0;
        g.add(trunk);
        for (let i = 0; i < 3; i++) {
          const cone = new THREE.Mesh(
            new THREE.ConeGeometry(2.1 - i * 0.45, 2.8, 7),
            stdMat(i === 2 ? 0xf8fafc : 0x0f766e, 0.7, 0.05)
          );
          cone.position.y = 2.4 + i * 1.5;
          cone.castShadow = true;
          g.add(cone);
        }
      }
    } else if (type === 'galaxy') {
      if (idx % 3 === 0) {
        // Floating Mini Ringed Planet
        const planetColors = [0x38bdf8, 0xf472b6, 0xfacc15, 0xa855f7];
        const pCol = planetColors[idx % planetColors.length];
        const planet = new THREE.Mesh(
          new THREE.SphereGeometry(2.1, 14, 12),
          stdMat(pCol, 0.4, 0.2, pCol, 0.35)
        );
        planet.position.y = 6.2;
        g.add(planet);

        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(3.5, 0.22, 6, 24),
          stdMat(0xfde047, 0.3, 0.4, 0xf59e0b, 0.55)
        );
        ring.position.y = 6.2;
        ring.rotation.x = Math.PI / 2 - 0.35;
        ring.rotation.y = 0.25;
        g.add(ring);
      } else if (idx % 3 === 1) {
        // Cosmic Nebula Crystal Spire
        const crystalCol = idx % 2 === 0 ? 0xe879f9 : 0x22d3ee;
        const crystal = new THREE.Mesh(
          new THREE.OctahedronGeometry(1.8, 0),
          stdMat(crystalCol, 0.2, 0.4, crystalCol, 0.85)
        );
        crystal.scale.set(0.9, 2.2, 0.9);
        crystal.position.y = 4.8;
        g.add(crystal);

        const baseRing = new THREE.Mesh(
          new THREE.TorusGeometry(2.2, 0.16, 8, 20),
          stdMat(0x38bdf8, 0.2, 0.5, 0x38bdf8, 0.8)
        );
        baseRing.rotation.x = Math.PI / 2;
        baseRing.position.y = 1.4;
        g.add(baseRing);
      } else {
        // Galactic Monolith with Hovering Star
        const pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.6, 1.1, 6.5, 6),
          stdMat(0x1e1b4b, 0.3, 0.7)
        );
        pillar.position.y = 3.25;
        g.add(pillar);

        const star = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.95, 0),
          stdMat(0xfacc15, 0.2, 0.3, 0xfde047, 1.1)
        );
        star.position.y = 7.6;
        g.add(star);
      }
    } else {
      // Neon Cyber Towers
      const h = 8 + (idx % 4) * 4;
      const tower = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, h, 3.2),
        stdMat(0x0f172a, 0.3, 0.8)
      );
      tower.position.y = h / 2;
      g.add(tower);

      const neonCol = idx % 2 === 0 ? 0x00f5ff : 0xe879f9;
      for (let y = 2; y < h; y += 2.5) {
        const ring = new THREE.Mesh(
          new THREE.BoxGeometry(3.35, 0.25, 3.35),
          stdMat(neonCol, 0.2, 0.2, neonCol, 1.2)
        );
        ring.position.y = y;
        g.add(ring);
      }
    }
    return g;
  }

  function createProjectileMesh(type, juiced = false) {
    const g = new THREE.Group();
    if (type === 'rocket') {
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.35, 1.6, 10),
        stdMat(juiced ? 0x00e5ff : 0xef4444, 0.3, 0.5, juiced ? 0x00e5ff : 0xef4444, 0.5)
      );
      body.rotation.x = Math.PI / 2;
      g.add(body);

      const nose = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 0.55, 10),
        stdMat(0xfacc15, 0.3, 0.5)
      );
      nose.rotation.x = Math.PI / 2;
      nose.position.z = 1.05;
      g.add(nose);
    } else {
      // TNT or Nitro Crate
      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(1.45, 1.45, 1.45),
        stdMat(juiced ? 0x22c55e : 0xdc2626, 0.45, 0.2, juiced ? 0x16a34a : 0x991b1b, 0.45)
      );
      crate.position.y = 0.72;
      crate.castShadow = true;
      g.add(crate);

      const band = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.42, 1.5),
        stdMat(0xfef08a, 0.5, 0.1)
      );
      band.position.y = 0.72;
      g.add(band);
    }
    return g;
  }

  return {
    createKartAssembly,
    createWumpaMesh,
    createItemBoxMesh,
    createPropMesh,
    createProjectileMesh
  };
})();
