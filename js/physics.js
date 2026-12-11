// CTR-Inspired Kart Physics, Power-Slide Drift Boosts, & Item Combat

window.KartPhysics = (() => {
  const BASE_TOP_SPEED = 48.0; // world units/sec (~145 km/h on speedo)
  const GRAVITY = 28.0;

  class KartRacer {
    constructor({ id, name, isPlayer, charDef, kartDef, model, track }) {
      this.id = id;
      this.name = name;
      this.isPlayer = isPlayer;
      this.charDef = charDef;
      this.kartDef = kartDef;
      this.model = model;
      this.track = track;

      // Combined stats
      const cm = charDef.modifiers;
      const km = kartDef.modifiers;
      this.maxSpeed = BASE_TOP_SPEED * cm.speed * km.speed;
      this.accel = 32.0 * cm.accel * km.accel;
      this.turnRate = 2.15 * cm.handling * km.handling;
      this.driftChargeRate = 0.88 * cm.driftCharge * km.driftCharge;
      this.boostDurMult = cm.boostDur || 1.0;
      this.offroadGrip = km.offroadGrip || 1.0;

      // Spatial State
      this.pos = new THREE.Vector3();
      this.vel = new THREE.Vector3();
      this.heading = 0;
      this.speed = 0;
      this.vy = 0;
      this.grounded = true;
      this.hopTimer = 0;

      // Drift State (CTR Style)
      this.drifting = false;
      this.driftDir = 0; // +1 left, -1 right
      this.driftCharge = 0; // 0..1
      this.driftChain = 0; // 0..3
      this.visualSlip = 0;
      this.wheelSpin = 0;

      // Boost / Status
      this.boostTimer = 0;
      this.boostPower = 0;
      this.spinoutTimer = 0;
      this.shieldTimer = 0;
      this.wumpa = 0;
      this.item = null;
      this.itemRouletteTimer = 0;
      this.invulnTimer = 0;

      // Race Progress
      this.trackIdx = 0;
      this.trackT = 0;
      this.lap = 1;
      this.maxTThisLap = 0;
      this.totalProgress = 0;
      this.finished = false;
      this.finishTime = 0;
      this.lapStartTime = 0;
      this.bestLap = Infinity;
      this.rank = 1;

      // AI State
      this.aiTargetOffset = (Math.random() - 0.5) * 7.0;
      this.aiOffsetTimer = 1 + Math.random() * 2;
      this.aiSkill = 1.0;
      this.aiItemCooldown = 2 + Math.random() * 3;
    }

    placeOnGrid(gridIndex, totalRacers) {
      const cols = 2;
      const row = Math.floor(gridIndex / cols);
      const col = gridIndex % cols;
      // Start slightly behind t=0 line
      const sampleOffset = (TrackSystem.SAMPLES - 6 - row * 5 + TrackSystem.SAMPLES) % TrackSystem.SAMPLES;
      const f = this.track.frames[sampleOffset];
      const lat = (col === 0 ? -3.4 : 3.4);

      this.pos.copy(f.point).addScaledVector(f.right, lat);
      this.pos.y += 0.1;
      this.heading = Math.atan2(f.flatTan.x, f.flatTan.z);
      this.trackIdx = sampleOffset;
      this.trackT = sampleOffset / TrackSystem.SAMPLES;
      // Before crossing start line on lap 1, progress is slightly negative so standings work right at launch
      this.totalProgress = (this.trackT - 1.0);
      this.maxTThisLap = 0;
      this.model.group.position.copy(this.pos);
      this.model.group.rotation.y = this.heading;
    }

    giveBoost(duration, power = 16.0, tier = 1) {
      this.boostTimer = Math.max(this.boostTimer, duration * this.boostDurMult);
      this.boostPower = Math.max(this.boostPower, power);
      if (this.isPlayer && window.soundEngine) {
        soundEngine.playBoost(tier);
      }
    }

    triggerSpinout() {
      if (this.shieldTimer > 0) {
        this.shieldTimer = 0;
        if (this.isPlayer) soundEngine.playCrateBreak();
        return false;
      }
      if (this.invulnTimer > 0) return false;
      this.spinoutTimer = 1.05;
      this.invulnTimer = 1.8;
      this.speed *= 0.35;
      this.drifting = false;
      this.driftCharge = 0;
      this.driftChain = 0;
      this.boostTimer = 0;
      if (this.isPlayer) soundEngine.playExplosion();
      return true;
    }

    update(dt, input, trackDef, raceTime, onLapComplete, onItemTrigger) {
      // Timers
      if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);
      if (this.shieldTimer > 0) this.shieldTimer = Math.max(0, this.shieldTimer - dt);
      if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      if (this.itemRouletteTimer > 0) this.itemRouletteTimer = Math.max(0, this.itemRouletteTimer - dt);

      const info = this.track.getTrackInfo(this.pos, this.trackIdx);
      this.trackIdx = info.idx;
      this.trackT = info.t;

      // Spinout stun state
      if (this.spinoutTimer > 0) {
        this.spinoutTimer = Math.max(0, this.spinoutTimer - dt);
        this.speed *= Math.pow(0.25, dt);
        this.pos.x += Math.sin(this.heading) * this.speed * dt;
        this.pos.z += Math.cos(this.heading) * this.speed * dt;
        this.pos.y = Math.max(info.groundY, this.pos.y);
        this.model.group.position.copy(this.pos);
        this.model.group.rotation.y = this.heading + this.spinoutTimer * 12.0;
        this.model.shieldGroup.visible = false;
        this.model.flames.forEach((f) => { f.visible = false; });
        return;
      }

      // Wumpa speed bonus (+0.8% per Wumpa, up to +8%)
      const wumpaBonus = 1.0 + Math.min(10, this.wumpa) * 0.008;
      const offroadPenalty = info.isOnRoad ? 1.0 : Math.min(1.0, trackDef.offroadSlowdown * this.offroadGrip);
      const effectiveMaxSpeed = (this.maxSpeed * wumpaBonus * (this.isPlayer ? 1.0 : this.aiSkill)) * offroadPenalty + (this.boostTimer > 0 ? this.boostPower : 0);

      // Steering & Gas
      const throttle = input.throttle; // -1..1
      const steer = input.steer; // +1 left, -1 right

      // Hop / Drift entry
      if (input.hopJustPressed && this.grounded) {
        this.vy = 6.2;
        this.grounded = false;
        if (this.isPlayer) soundEngine.playHop();
        if (Math.abs(steer) > 0.15 && this.speed > 12) {
          this.drifting = true;
          this.driftDir = steer > 0 ? 1 : -1;
          this.driftCharge = 0;
          this.driftChain = 0;
        }
      }

      // Start drift if holding drift + steer while moving
      if (input.driftHeld && !this.drifting && Math.abs(steer) > 0.25 && this.speed > 14 && this.grounded) {
        this.drifting = true;
        this.driftDir = steer > 0 ? 1 : -1;
        this.driftCharge = 0;
        this.driftChain = 0;
      }

      // Drift charging & CTR Boost Trigger
      if (this.drifting) {
        if (!input.driftHeld || this.speed < 10) {
          // Releasing drift inside sweet zone awards final mini-boost
          if (this.driftCharge >= 0.62 && this.driftCharge <= 0.98) {
            this.driftChain = Math.min(3, this.driftChain + 1);
            this.giveBoost(0.95 + this.driftChain * 0.25, 14 + this.driftChain * 2, this.driftChain);
          }
          this.drifting = false;
          this.driftCharge = 0;
          this.driftChain = 0;
        } else {
          const chargeBoost = Math.abs(steer) > 0.2 ? 1.15 : 0.85;
          this.driftCharge += this.driftChargeRate * chargeBoost * dt;

          if (input.boostTriggerJustPressed) {
            if (this.driftCharge >= 0.60 && this.driftCharge <= 0.99 && this.driftChain < 3) {
              this.driftChain++;
              this.giveBoost(1.05 + this.driftChain * 0.25, 15 + this.driftChain * 2.5, this.driftChain);
              this.driftCharge = 0;
            } else {
              // Early / misfire
              this.driftCharge = 0;
              if (this.isPlayer) soundEngine.playBeep(140, 0.08, 'sawtooth', 0.09);
            }
          }

          if (this.driftCharge >= 1.0) {
            // Overcharged misfire
            this.driftCharge = 0;
            if (this.isPlayer) soundEngine.playBeep(120, 0.09, 'sawtooth', 0.08);
          }
        }
      }

      // Acceleration / Braking
      if (this.boostTimer > 0) {
        this.speed += (effectiveMaxSpeed - this.speed) * Math.min(1, dt * 6.5);
      } else if (throttle > 0) {
        if (this.speed < effectiveMaxSpeed) {
          this.speed = Math.min(effectiveMaxSpeed, this.speed + this.accel * throttle * dt);
        } else {
          this.speed += (effectiveMaxSpeed - this.speed) * Math.min(1, dt * 3.0);
        }
      } else if (throttle < 0) {
        this.speed = Math.max(-16, this.speed + this.accel * 1.3 * throttle * dt);
      } else {
        // Coasting drag
        this.speed *= Math.pow(0.45, dt);
        if (Math.abs(this.speed) < 0.2) this.speed = 0;
      }

      // Turning
      const speedFactor = Math.min(1, Math.abs(this.speed) / 14);
      const gripMod = this.drifting ? 1.12 : (trackDef.grip || 1.0);
      let turnAmount = 0;
      if (this.drifting) {
        // Base drift turn + counter/tighten steer
        turnAmount = (this.driftDir * 0.72 + steer * 0.45) * this.turnRate * gripMod * dt;
      } else {
        const revSign = this.speed >= -0.5 ? 1 : -1;
        turnAmount = steer * this.turnRate * speedFactor * gripMod * revSign * dt;
      }
      this.heading += turnAmount;

      // Move horizontally
      const moveX = Math.sin(this.heading) * this.speed * dt;
      const moveZ = Math.cos(this.heading) * this.speed * dt;
      this.pos.x += moveX;
      this.pos.z += moveZ;

      // Vertical & Gravity
      const postInfo = this.track.getTrackInfo(this.pos, this.trackIdx);
      if (!this.grounded) {
        this.vy -= GRAVITY * dt;
        this.pos.y += this.vy * dt;
        if (this.pos.y <= postInfo.groundY) {
          this.pos.y = postInfo.groundY;
          if (this.vy < -10) {
            // Landing boost from big ramp jump!
            this.giveBoost(0.85, 13, 1);
          }
          this.vy = 0;
          this.grounded = true;
        }
      } else {
        // Stick smoothly to slope
        this.pos.y += (postInfo.groundY - this.pos.y) * Math.min(1, dt * 16);
      }

      // Guardrail Boundary Clamp & Gentle Deflection
      if (Math.abs(postInfo.lateralOffset) > postInfo.wallLimit) {
        const sign = Math.sign(postInfo.lateralOffset);
        const clampedPoint = postInfo.point.clone().addScaledVector(postInfo.right, sign * postInfo.wallLimit);
        this.pos.x = clampedPoint.x;
        this.pos.z = clampedPoint.z;
        this.speed *= 0.88;
        // Align heading slightly toward track tangent so player never gets stuck on walls
        const tanHeading = Math.atan2(postInfo.tangent.x, postInfo.tangent.z);
        let diff = tanHeading - this.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.heading += diff * Math.min(1, dt * 5.0);
      }

      // Check Turbo Pads
      for (const pad of this.track.turboPads) {
        if (this.pos.distanceTo(pad.pos) < pad.radius && this.grounded) {
          this.giveBoost(1.35, 19.0, 2);
        }
      }

      // Check Jump Ramps
      for (const ramp of this.track.ramps) {
        if (this.pos.distanceTo(ramp.pos) < ramp.radius && this.grounded && this.speed > 16) {
          this.vy = 11.8;
          this.grounded = false;
          if (this.isPlayer) soundEngine.playHop();
        }
      }

      // Check Track Obstacles
      if (this.track.obstacles) {
        for (const obs of this.track.obstacles) {
          if (this.pos.distanceTo(obs.pos) < obs.radius) {
            this.triggerSpinout();
          }
        }
      }

      // Check Item Trigger
      if (input.useItemJustPressed && this.item && this.itemRouletteTimer <= 0) {
        const usedItem = this.item;
        this.item = null;
        if (onItemTrigger) onItemTrigger(this, usedItem);
      }

      // Lap Progression & Wrap-around
      const prevT = this.trackT;
      this.trackIdx = postInfo.idx;
      this.trackT = postInfo.t;

      // Track highest progress within valid forward direction
      if (this.trackT > this.maxTThisLap && this.trackT < 0.95) {
        // Prevent counting backwards jumps across 0->0.99
        if (this.trackT - this.maxTThisLap < 0.4) {
          this.maxTThisLap = this.trackT;
        }
      }

      // Crossing start/finish line forward (prevT > 0.82 -> trackT < 0.18)
      if (prevT > 0.82 && this.trackT < 0.18) {
        if (this.maxTThisLap > 0.62) {
          const lapTime = raceTime - this.lapStartTime;
          if (lapTime > 4 && lapTime < this.bestLap) this.bestLap = lapTime;
          this.lapStartTime = raceTime;
          this.lap++;
          this.maxTThisLap = 0;
          if (onLapComplete) onLapComplete(this);
        }
      }

      // Smooth totalProgress
      if (this.lap === 1 && this.trackT > 0.78 && this.maxTThisLap < 0.25) {
        this.totalProgress = this.trackT - 1.0;
      } else {
        this.totalProgress = (this.lap - 1) + this.trackT;
      }

      // Update Visual 3D Kart Transform & Animations
      const targetSlip = this.drifting ? this.driftDir * 0.30 : steer * 0.06;
      this.visualSlip += (targetSlip - this.visualSlip) * Math.min(1, dt * 10);

      this.model.group.position.copy(this.pos);
      this.model.group.rotation.y = this.heading + this.visualSlip;

      // Pitch along track slope
      const nextF = this.track.frames[(postInfo.idx + 3) % TrackSystem.SAMPLES];
      const slope = Math.atan2(nextF.point.y - postInfo.point.y, nextF.point.distanceTo(postInfo.point) || 1);
      this.model.chassis.rotation.x = -slope * 0.75 + (this.boostTimer > 0 ? -0.05 : 0);
      this.model.chassis.rotation.z = -steer * 0.08 - (this.drifting ? this.driftDir * 0.08 : 0);

      // Wheel spin & front steering
      this.wheelSpin += this.speed * dt * 1.4;
      this.model.wheels.forEach((w, idx) => {
        if (idx < 2) w.pivot.rotation.y = steer * 0.42;
        w.mesh.rotation.x = this.wheelSpin;
      });
      this.model.swGroup.rotation.z = -steer * 0.6;
      this.model.headGroup.rotation.y = steer * 0.35;

      // Boost flames
      const showFlame = this.boostTimer > 0;
      this.model.flames.forEach((f) => {
        f.visible = showFlame;
        if (showFlame) {
          const pulse = 0.8 + Math.random() * 0.65;
          f.scale.set(1, pulse, 1);
          f.material.color.setHex(this.driftChain >= 2 ? 0xff4500 : 0x00e5ff);
        }
      });

      // Shield bubble
      this.model.shieldGroup.visible = this.shieldTimer > 0;
      if (this.shieldTimer > 0) {
        this.model.shieldGroup.rotation.y += dt * 4.5;
      }
    }
  }

  return { KartRacer };
})();
