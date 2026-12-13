/* ==========================================================================
   VERDANT RACK — 2:1 Isometric Math & Handcrafted SVG SpriteRenderer
   ========================================================================== */
(function (V) {
  "use strict";
  const { CONFIG, PALETTE } = V;

  /* ------------------------------------------------------------------------
     3. IsoMath (True 2:1 Isometric Projection & 4-Way Rotated Geometry)
     ------------------------------------------------------------------------ */
  const IsoMath = {
    gridToScreen(gx, gy) {
      return {
        x: (gx - gy) * (CONFIG.TILE_W / 2),
        y: (gx + gy) * (CONFIG.TILE_H / 2),
      };
    },

    tileCenter(gx, gy) {
      const p = this.gridToScreen(gx, gy);
      return { x: p.x, y: p.y + CONFIG.TILE_H / 2 };
    },

    screenToGrid(sx, sy) {
      const halfW = CONFIG.TILE_W / 2;
      const halfH = CONFIG.TILE_H / 2;
      const gx = Math.floor((sx / halfW + sy / halfH) / 2);
      const gy = Math.floor((sy / halfH - sx / halfW) / 2);
      return { gx, gy };
    },

    rotateUV(u, v, rot) {
      const r = ((rot % 4) + 4) % 4;
      if (r === 0) return [u, v];
      if (r === 1) return [v, -u];
      if (r === 2) return [-u, -v];
      return [-v, u];
    },

    // Projects local tile coords u,v in [-0.5..0.5], z in px upward from tile center
    projectLocal(u, v, z, rot = 0) {
      const [ru, rv] = this.rotateUV(u, v, rot);
      return [
        (ru - rv) * (CONFIG.TILE_W / 2),
        (ru + rv) * (CONFIG.TILE_H / 2) - z,
      ];
    },

    ptsStr(pts) {
      return pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
    },
  };

  /* ------------------------------------------------------------------------
     4. SVG Helper & Handcrafted Isometric SpriteRenderer
     ------------------------------------------------------------------------ */
  const SVG_NS = "http://www.w3.org/2000/svg";

  function el(tag, attrs = {}, children = []) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v !== undefined && v !== null) node.setAttribute(k, String(v));
    }
    for (const c of children) {
      if (c) node.appendChild(c);
    }
    return node;
  }

  /**
   * Builds an oriented isometric 3D box in local tile coordinates.
   * u, v range in [-0.5..0.5]; z0..z1 in px height.
   * Automatically selects visible top, SW (+v), and SE (+u) faces after rotation.
   */
  function isoBox(u0, v0, u1, v1, z0, z1, colors, rot = 0) {
    const g = el("g");
    const c1 = IsoMath.rotateUV(u0, v0, rot);
    const c2 = IsoMath.rotateUV(u1, v1, rot);
    const minU = Math.min(c1[0], c2[0]);
    const maxU = Math.max(c1[0], c2[0]);
    const minV = Math.min(c1[1], c2[1]);
    const maxV = Math.max(c1[1], c2[1]);

    const p = (u, v, z) => [
      (u - v) * (CONFIG.TILE_W / 2),
      (u + v) * (CONFIG.TILE_H / 2) - z,
    ];

    // Left visible face (v = maxV, facing SW)
    const leftPts = [
      p(minU, maxV, z1),
      p(maxU, maxV, z1),
      p(maxU, maxV, z0),
      p(minU, maxV, z0),
    ];
    // Right visible face (u = maxU, facing SE)
    const rightPts = [
      p(maxU, minV, z1),
      p(maxU, maxV, z1),
      p(maxU, maxV, z0),
      p(maxU, minV, z0),
    ];
    // Top face (z = z1)
    const topPts = [
      p(minU, minV, z1),
      p(maxU, minV, z1),
      p(maxU, maxV, z1),
      p(minU, maxV, z1),
    ];

    g.appendChild(
      el("polygon", {
        points: IsoMath.ptsStr(leftPts),
        fill: colors.left,
        stroke: colors.stroke || "rgba(18,22,26,0.55)",
        "stroke-width": colors.strokeWidth ?? 0.9,
        "stroke-linejoin": "round",
      })
    );
    g.appendChild(
      el("polygon", {
        points: IsoMath.ptsStr(rightPts),
        fill: colors.right,
        stroke: colors.stroke || "rgba(18,22,26,0.55)",
        "stroke-width": colors.strokeWidth ?? 0.9,
        "stroke-linejoin": "round",
      })
    );
    g.appendChild(
      el("polygon", {
        points: IsoMath.ptsStr(topPts),
        fill: colors.top,
        stroke: colors.stroke || "rgba(18,22,26,0.55)",
        "stroke-width": colors.strokeWidth ?? 0.9,
        "stroke-linejoin": "round",
      })
    );
    return g;
  }

  /**
   * Projects a 3D polygon defined in unrotated local space (u, v, z)
   * ONLY if its outward face normal points toward the camera after rotation.
   */
  function isoFace(pts3d, normal3d, rot, attrs) {
    const [rnu, rnv] = IsoMath.rotateUV(normal3d[0], normal3d[1], rot);
    const rnz = normal3d[2];
    if (rnu <= 0.01 && rnv <= 0.01 && rnz <= 0.01) return null;
    const pts2d = pts3d.map(([u, v, z]) => IsoMath.projectLocal(u, v, z, rot));
    return el("polygon", {
      points: IsoMath.ptsStr(pts2d),
      ...attrs,
    });
  }

  function isoLine(p1, p2, normal3d, rot, attrs) {
    const [rnu, rnv] = IsoMath.rotateUV(normal3d[0], normal3d[1], rot);
    const rnz = normal3d[2];
    if (rnu <= 0.01 && rnv <= 0.01 && rnz <= 0.01) return null;
    const a = IsoMath.projectLocal(p1[0], p1[1], p1[2], rot);
    const b = IsoMath.projectLocal(p2[0], p2[1], p2[2], rot);
    return el("line", {
      x1: a[0].toFixed(1),
      y1: a[1].toFixed(1),
      x2: b[0].toFixed(1),
      y2: b[1].toFixed(1),
      ...attrs,
    });
  }

  const SpriteRenderer = {
    render(spriteType, rot = 0, options = {}) {
      const g = el("g", { class: "sprite-body" });
      const level = options.level || 1;
      const isOff = options.isOff || false;
      const topPlant = options.topPlant || null;

      // Ground contact shadow
      g.appendChild(
        el("ellipse", {
          cx: 0,
          cy: 3,
          rx: spriteType === "furn_rug" ? 32 : 25,
          ry: spriteType === "furn_rug" ? 16 : 12,
          fill: "rgba(12, 16, 20, 0.42)",
        })
      );

      switch (spriteType) {
        case "server_blade":
          this._serverRack(g, rot, level, isOff, "blade", topPlant);
          break;
        case "server_storage":
          this._serverRack(g, rot, level, isOff, "storage", topPlant);
          break;
        case "server_ai":
          this._serverRack(g, rot, level, isOff, "ai", topPlant);
          break;
        case "net_core":
          this._networkRack(g, rot, level, isOff, "core");
          break;
        case "net_uplink":
          this._networkRack(g, rot, level, isOff, "uplink");
          break;
        case "cool_unit":
          this._coolingUnit(g, rot, level, isOff);
          break;
        case "cool_moss":
          this._mossCooler(g, rot, level);
          break;
        case "pwr_pdu":
          this._powerPdu(g, rot, level);
          break;
        case "pwr_battery":
          this._powerBattery(g, rot, level);
          break;
        case "furn_desk":
          this._techDesk(g, rot);
          break;
        case "furn_bench":
          this._diagBench(g, rot);
          break;
        case "furn_rug":
          this._wovenRug(g, rot);
          break;
        case "plant_monstera":
          this._plantMonstera(g, rot);
          break;
        case "plant_fiddle":
          this._plantFiddle(g, rot);
          break;
        case "plant_snake":
          this._plantSnake(g, rot);
          break;
        case "decor_lamp":
          this._brassLamp(g, rot);
          break;
        case "decor_terrarium":
          this._terrarium(g, rot);
          break;
        case "wire_copper":
          this._wireIcon(g, false);
          break;
        case "wire_heavy":
          this._wireIcon(g, true);
          break;
        case "wall_socket":
          this._wallSocket(g, rot);
          break;
        default:
          g.appendChild(
            isoBox(-0.3, -0.3, 0.3, 0.3, 0, 32, {
              top: PALETTE.wood,
              left: PALETTE.charcoalMid,
              right: PALETTE.charcoal,
            }, rot)
          );
      }
      return g;
    },

    _serverRack(g, rot, level, isOff, variant, topPlant = null) {
      const h = variant === "ai" ? 68 : variant === "storage" ? 60 : 64;
      const topTrim =
        variant === "ai"
          ? PALETTE.tealDark
          : variant === "storage"
          ? PALETTE.wood
          : PALETTE.charcoalLight;

      // Plinth
      g.appendChild(
        isoBox(-0.35, -0.35, 0.35, 0.35, 0, 4, {
          top: PALETTE.charcoalMid,
          left: "#1A2025",
          right: "#14181C",
        }, rot)
      );

      // Main chassis
      g.appendChild(
        isoBox(-0.33, -0.33, 0.33, 0.33, 4, h, {
          top: topTrim,
          left: "#262E35",
          right: "#1D242A",
        }, rot)
      );

      // Cozy wooden top accent trim / small plant pot on Lv3 or Storage
      g.appendChild(
        isoBox(-0.34, -0.34, 0.34, 0.34, h, h + 3, {
          top: variant === "storage" ? PALETTE.woodLight : PALETTE.wood,
          left: PALETTE.woodDark,
          right: "#58402C",
        }, rot)
      );

      // Front face (v = +0.331, normal [0, 1, 0])
      const fN = [0, 1, 0];
      const fV = 0.333;
      const recess = isoFace(
        [[-0.25, fV, 8], [0.25, fV, 8], [0.25, fV, h - 4], [-0.25, fV, h - 4]],
        fN,
        rot,
        { fill: "#13181C", stroke: "#36414B", "stroke-width": 0.7 }
      );
      if (recess) g.appendChild(recess);

      // Server blade horizontal slots + LEDs
      const slotCount = variant === "storage" ? 5 : 6;
      const ledColors =
        variant === "ai"
          ? [PALETTE.tealLight, PALETTE.amber, PALETTE.sageLight]
          : variant === "storage"
          ? [PALETTE.amber, PALETTE.sageLight, PALETTE.amberLight]
          : [PALETTE.sageLight, PALETTE.tealLight, PALETTE.amber];

      for (let i = 0; i < slotCount; i++) {
        const zBase = 11 + i * ((h - 19) / slotCount);
        const zTop = zBase + 5.2;
        const blade = isoFace(
          [[-0.22, fV + 0.002, zBase], [0.22, fV + 0.002, zBase], [0.22, fV + 0.002, zTop], [-0.22, fV + 0.002, zTop]],
          fN,
          rot,
          { fill: i % 2 === 0 ? "#20272E" : "#1A2127" }
        );
        if (blade) g.appendChild(blade);

        if (!isOff) {
          const c = ledColors[i % ledColors.length];
          const delayClass = `anim-led-delay-${i % 4}`;
          const blinkClass = i % 2 === 0 ? "anim-led-slow" : "anim-led-fast";
          const led = isoFace(
            [[-0.18, fV + 0.005, zBase + 1.8], [-0.11, fV + 0.005, zBase + 1.8], [-0.11, fV + 0.005, zBase + 3.6], [-0.18, fV + 0.005, zBase + 3.6]],
            fN,
            rot,
            { fill: c, class: `${blinkClass} ${delayClass}` }
          );
          if (led) g.appendChild(led);

          const led2 = isoFace(
            [[0.12, fV + 0.005, zBase + 1.8], [0.18, fV + 0.005, zBase + 1.8], [0.18, fV + 0.005, zBase + 3.6], [0.12, fV + 0.005, zBase + 3.6]],
            fN,
            rot,
            { fill: variant === "ai" ? PALETTE.teal : PALETTE.sage, opacity: 0.85 }
          );
          if (led2) g.appendChild(led2);
        }
      }

      // Rear service panel (v = -0.333, normal [0, -1, 0]) when rotated away
      const bN = [0, -1, 0];
      const bV = -0.333;
      const rearPanel = isoFace(
        [[-0.24, bV, 8], [0.24, bV, 8], [0.24, bV, h - 5], [-0.24, bV, h - 5]],
        bN,
        rot,
        { fill: "#171D22", stroke: "#333D46", "stroke-width": 0.7 }
      );
      if (rearPanel) g.appendChild(rearPanel);

      for (let k = 0; k < 4; k++) {
        const ventZ = 14 + k * 10;
        const vent = isoLine([-0.18, bV - 0.002, ventZ], [0.18, bV - 0.002, ventZ], bN, rot, {
          stroke: "#3C4852",
          "stroke-width": 1.6,
        });
        if (vent) g.appendChild(vent);
      }
      const rearCable = isoLine([0.1, bV - 0.004, 12], [0.1, bV - 0.004, 4], bN, rot, {
        stroke: PALETTE.amberDark,
        "stroke-width": 2,
      });
      if (rearCable) g.appendChild(rearCable);

      // Side ventilation louvers (both +u and -u)
      [1, -1].forEach((dir) => {
        const sN = [dir, 0, 0];
        const sU = dir * 0.333;
        const sideAccent = isoFace(
          [[sU, -0.22, 12], [sU, 0.22, 12], [sU, 0.22, h - 8], [sU, -0.22, h - 8]],
          sN,
          rot,
          { fill: variant === "ai" ? "#1C292D" : "#1B2228", stroke: "#313B44", "stroke-width": 0.6 }
        );
        if (sideAccent) g.appendChild(sideAccent);
        for (let lv = 0; lv < level; lv++) {
          const pip = isoFace(
            [[sU + dir * 0.003, -0.18 + lv * 0.09, h - 6], [sU + dir * 0.003, -0.12 + lv * 0.09, h - 6], [sU + dir * 0.003, -0.12 + lv * 0.09, h - 3], [sU + dir * 0.003, -0.18 + lv * 0.09, h - 3]],
            sN,
            rot,
            { fill: PALETTE.amber }
          );
          if (pip) g.appendChild(pip);
        }
      });

      // Rooftop Plant Topper Combo OR Level 2+ cozy mini succulent
      if (topPlant) {
        const pt = IsoMath.projectLocal(0, 0, h + 3, rot);
        const topper = el("g", {
          transform: `translate(${pt[0].toFixed(1)}, ${pt[1].toFixed(1)}) scale(0.56)`,
        });
        if (topPlant === "dec_monstera") this._plantMonstera(topper, rot);
        else if (topPlant === "dec_fiddle") this._plantFiddle(topper, rot);
        else if (topPlant === "dec_snake") this._plantSnake(topper, rot);
        else if (topPlant === "dec_terrarium") this._terrarium(topper, rot);
        g.appendChild(topper);
      } else if (level >= 2) {
        g.appendChild(
          isoBox(-0.22, -0.22, -0.04, -0.04, h + 3, h + 9, {
            top: PALETTE.terracotta,
            left: PALETTE.terracotta,
            right: PALETTE.terracottaDark,
          }, rot)
        );
        const topPt = IsoMath.projectLocal(-0.13, -0.13, h + 11, rot);
        g.appendChild(
          el("circle", {
            cx: topPt[0].toFixed(1),
            cy: topPt[1].toFixed(1),
            r: 4.5,
            fill: PALETTE.sage,
          })
        );
      }
    },

    _networkRack(g, rot, level, isOff, variant) {
      const h = variant === "core" ? 54 : 42;
      g.appendChild(
        isoBox(-0.32, -0.32, 0.32, 0.32, 0, h, {
          top: PALETTE.tealDark,
          left: "#243036",
          right: "#1B2429",
        }, rot)
      );
      g.appendChild(
        isoBox(-0.33, -0.33, 0.33, 0.33, h, h + 3, {
          top: PALETTE.woodLight,
          left: PALETTE.wood,
          right: PALETTE.woodDark,
        }, rot)
      );

      // Front fiber patch ports
      const fN = [0, 1, 0];
      const panel = isoFace(
        [[-0.24, 0.323, 10], [0.24, 0.323, 10], [0.24, 0.323, h - 5], [-0.24, 0.323, h - 5]],
        fN,
        rot,
        { fill: "#13191D" }
      );
      if (panel) g.appendChild(panel);

      const rows = variant === "core" ? 4 : 3;
      for (let r = 0; r < rows; r++) {
        const z = 14 + r * 8;
        const bar = isoLine([-0.19, 0.326, z], [0.19, 0.326, z], fN, rot, {
          stroke: r % 2 === 0 ? PALETTE.tealLight : PALETTE.amber,
          "stroke-width": 2,
          "stroke-dasharray": "3 3",
          class: isOff ? "" : "anim-led-fast",
        });
        if (bar) g.appendChild(bar);
      }

      // Top status dish / optical indicator
      const topCenter = IsoMath.projectLocal(0, 0, h + 6, rot);
      g.appendChild(
        el("ellipse", {
          cx: topCenter[0].toFixed(1),
          cy: topCenter[1].toFixed(1),
          rx: 9,
          ry: 4.5,
          fill: PALETTE.teal,
          stroke: PALETTE.cream,
          "stroke-width": 0.9,
        })
      );
      if (level >= 2) {
        g.appendChild(
          el("circle", {
            cx: topCenter[0].toFixed(1),
            cy: (topCenter[1] - 3).toFixed(1),
            r: 2.5,
            fill: PALETTE.amberLight,
          })
        );
      }
    },

    _coolingUnit(g, rot, level, isOff) {
      // Precision Air Handler: slate-teal body, wooden top rim, animated spinning fan
      g.appendChild(
        isoBox(-0.36, -0.36, 0.36, 0.36, 0, 52, {
          top: PALETTE.teal,
          left: "#2D4247",
          right: "#223338",
        }, rot)
      );
      g.appendChild(
        isoBox(-0.37, -0.37, 0.37, 0.37, 52, 56, {
          top: PALETTE.creamDark,
          left: PALETTE.wood,
          right: PALETTE.woodDark,
        }, rot)
      );

      // Top exhaust fan housing
      const tc = IsoMath.projectLocal(0, 0, 56, rot);
      g.appendChild(
        el("ellipse", {
          cx: tc[0].toFixed(1),
          cy: tc[1].toFixed(1),
          rx: 18,
          ry: 9,
          fill: "#162024",
          stroke: PALETTE.tealLight,
          "stroke-width": 1.2,
        })
      );

      // Spinning fan blades on top
      const fanGroup = el("g", {
        transform: `translate(${tc[0].toFixed(1)}, ${tc[1].toFixed(1)}) scale(1, 0.5)`,
      });
      const rotor = el("g", { class: isOff ? "" : "anim-fan" });
      for (let a = 0; a < 4; a++) {
        rotor.appendChild(
          el("rect", {
            x: -2.2,
            y: -14,
            width: 4.4,
            height: 28,
            rx: 2,
            fill: PALETTE.cream,
            opacity: 0.85,
            transform: `rotate(${a * 45})`,
          })
        );
      }
      rotor.appendChild(el("circle", { cx: 0, cy: 0, r: 4, fill: PALETTE.amber }));
      fanGroup.appendChild(rotor);
      g.appendChild(fanGroup);

      // Front intake grille & gauge
      const fN = [0, 1, 0];
      const grille = isoFace(
        [[-0.26, 0.363, 7], [0.26, 0.363, 7], [0.26, 0.363, 36], [-0.26, 0.363, 36]],
        fN,
        rot,
        { fill: "#172226", stroke: PALETTE.tealLight, "stroke-width": 0.8 }
      );
      if (grille) g.appendChild(grille);
      for (let i = 0; i < 5; i++) {
        const z = 11 + i * 5.2;
        const slat = isoLine([-0.22, 0.366, z], [0.22, 0.366, z], fN, rot, {
          stroke: PALETTE.tealLight,
          "stroke-width": 1.4,
          opacity: 0.75,
        });
        if (slat) g.appendChild(slat);
      }

      // Digital temp badge on upper front
      const badge = isoFace(
        [[-0.16, 0.364, 41], [0.16, 0.364, 41], [0.16, 0.364, 47], [-0.16, 0.364, 47]],
        fN,
        rot,
        { fill: "#11181B", stroke: PALETTE.sage, "stroke-width": 0.8 }
      );
      if (badge) g.appendChild(badge);
      if (level >= 2) {
        const pip = isoFace(
          [[0.18, 0.365, 42], [0.24, 0.365, 42], [0.24, 0.365, 46], [0.18, 0.365, 46]],
          fN,
          rot,
          { fill: PALETTE.amber }
        );
        if (pip) g.appendChild(pip);
      }
    },

    _mossCooler(g, rot) {
      // Timber-framed living moss evaporative wall tower
      g.appendChild(
        isoBox(-0.32, -0.32, 0.32, 0.32, 0, 10, {
          top: PALETTE.woodLight,
          left: PALETTE.wood,
          right: PALETTE.woodDark,
        }, rot)
      );
      g.appendChild(
        isoBox(-0.27, -0.27, 0.27, 0.27, 10, 48, {
          top: PALETTE.sageLight,
          left: PALETTE.sage,
          right: PALETTE.sageDark,
        }, rot)
      );
      // Wooden slats framing moss
      const fN = [0, 1, 0];
      for (let i = 0; i < 4; i++) {
        const z = 17 + i * 8;
        const slat = isoLine([-0.26, 0.274, z], [0.26, 0.274, z], fN, rot, {
          stroke: PALETTE.woodDark,
          "stroke-width": 1.6,
        });
        if (slat) g.appendChild(slat);
      }
      // Top mini ferns
      const tc = IsoMath.projectLocal(0, 0, 50, rot);
      g.appendChild(
        el("g", { class: "anim-plant" }, [
          el("ellipse", { cx: tc[0] - 5, cy: tc[1] - 2, rx: 7, ry: 4, fill: PALETTE.sageLight }),
          el("ellipse", { cx: tc[0] + 5, cy: tc[1] - 3, rx: 7, ry: 4, fill: PALETTE.sage }),
        ])
      );
    },

    _powerPdu(g, rot, level) {
      // Industrial Electrical Distribution Cabinet with copper bus & amber gauge
      g.appendChild(
        isoBox(-0.34, -0.34, 0.34, 0.34, 0, 56, {
          top: "#3B444D",
          left: "#293138",
          right: "#1F262C",
        }, rot)
      );
      // Warm amber warning cap
      g.appendChild(
        isoBox(-0.35, -0.35, 0.35, 0.35, 56, 60, {
          top: PALETTE.amber,
          left: PALETTE.amberDark,
          right: "#7F5B27",
        }, rot)
      );

      // Front door & analog voltmeter
      const fN = [0, 1, 0];
      const door = isoFace(
        [[-0.24, 0.343, 6], [0.24, 0.343, 6], [0.24, 0.343, 50], [-0.24, 0.343, 50]],
        fN,
        rot,
        { fill: "#20272D", stroke: "#46525D", "stroke-width": 0.9 }
      );
      if (door) g.appendChild(door);

      const meter = isoFace(
        [[-0.14, 0.346, 36], [0.14, 0.346, 36], [0.14, 0.346, 46], [-0.14, 0.346, 46]],
        fN,
        rot,
        { fill: PALETTE.cream, stroke: PALETTE.charcoalDeep, "stroke-width": 0.9 }
      );
      if (meter) g.appendChild(meter);

      // Copper breaker handle
      const breaker = isoFace(
        [[-0.08, 0.347, 20], [0.08, 0.347, 20], [0.08, 0.347, 27], [-0.08, 0.347, 27]],
        fN,
        rot,
        { fill: PALETTE.amber, class: "anim-led-slow" }
      );
      if (breaker) g.appendChild(breaker);

      // Copper conduit pipe on side
      const sN = [1, 0, 0];
      const pipe = isoLine([0.345, 0.1, 4], [0.345, 0.1, 52], sN, rot, {
        stroke: PALETTE.woodLight,
        "stroke-width": 3,
      });
      if (pipe) g.appendChild(pipe);

      if (level >= 2) {
        const cap = IsoMath.projectLocal(0, 0, 64, rot);
        g.appendChild(
          el("rect", {
            x: (cap[0] - 8).toFixed(1),
            y: (cap[1] - 4).toFixed(1),
            width: 16,
            height: 6,
            rx: 2,
            fill: PALETTE.amberLight,
          })
        );
      }
    },

    _powerBattery(g, rot) {
      // Timber-clad solid state UPS bank
      g.appendChild(
        isoBox(-0.35, -0.35, 0.35, 0.35, 0, 46, {
          top: PALETTE.woodLight,
          left: PALETTE.wood,
          right: PALETTE.woodDark,
        }, rot)
      );
      g.appendChild(
        isoBox(-0.29, -0.29, 0.29, 0.29, 46, 51, {
          top: PALETTE.charcoalLight,
          left: PALETTE.charcoal,
          right: PALETTE.charcoalDeep,
        }, rot)
      );
      const fN = [0, 1, 0];
      for (let i = 0; i < 3; i++) {
        const z = 12 + i * 10;
        const bar = isoFace(
          [[-0.18, 0.353, z], [0.18, 0.353, z], [0.18, 0.353, z + 4], [-0.18, 0.353, z + 4]],
          fN,
          rot,
          { fill: PALETTE.sageLight, class: `anim-led-slow anim-led-delay-${i}` }
        );
        if (bar) g.appendChild(bar);
      }
    },

    _techDesk(g, rot) {
      // Cozy oak workstation with dual glowing monitors, desk lamp & steaming coffee mug
      // Desk legs
      [[-0.34, -0.24], [0.28, -0.24], [-0.34, 0.22], [0.28, 0.22]].forEach(([lu, lv]) => {
        g.appendChild(
          isoBox(lu, lv, lu + 0.06, lv + 0.06, 0, 20, {
            top: PALETTE.charcoalMid,
            left: PALETTE.charcoal,
            right: PALETTE.charcoalDeep,
          }, rot)
        );
      });

      // Warm oak tabletop
      g.appendChild(
        isoBox(-0.38, -0.28, 0.38, 0.28, 20, 24, {
          top: PALETTE.woodLight,
          left: PALETTE.wood,
          right: PALETTE.woodDark,
        }, rot)
      );

      // Ergonomic chair tucked in front (+v side)
      g.appendChild(
        isoBox(-0.14, 0.22, 0.14, 0.42, 0, 13, {
          top: PALETTE.teal,
          left: PALETTE.tealDark,
          right: "#2A4E50",
        }, rot)
      );
      g.appendChild(
        isoBox(-0.13, 0.35, 0.13, 0.42, 13, 28, {
          top: PALETTE.tealLight,
          left: PALETTE.teal,
          right: PALETTE.tealDark,
        }, rot)
      );

      // Dual Monitors on back edge (-v side)
      g.appendChild(
        isoBox(-0.28, -0.2, -0.02, -0.14, 25, 40, {
          top: PALETTE.charcoalLight,
          left: PALETTE.charcoal,
          right: PALETTE.charcoalDeep,
        }, rot)
      );
      g.appendChild(
        isoBox(0.03, -0.2, 0.28, -0.14, 25, 40, {
          top: PALETTE.charcoalLight,
          left: PALETTE.charcoal,
          right: PALETTE.charcoalDeep,
        }, rot)
      );

      // Monitor screens (facing +v)
      const fN = [0, 1, 0];
      const scr1 = isoFace(
        [[-0.26, -0.138, 27], [-0.04, -0.138, 27], [-0.04, -0.138, 38], [-0.26, -0.138, 38]],
        fN,
        rot,
        { fill: "#284B4D" }
      );
      const scr2 = isoFace(
        [[0.05, -0.138, 27], [0.26, -0.138, 27], [0.26, -0.138, 38], [0.05, -0.138, 38]],
        fN,
        rot,
        { fill: "#2F4A36" }
      );
      if (scr1) g.appendChild(scr1);
      if (scr2) g.appendChild(scr2);

      // Tiny waveform line on screen
      const wave = isoLine([-0.23, -0.135, 32], [-0.07, -0.135, 34], fN, rot, {
        stroke: PALETTE.tealLight,
        "stroke-width": 1.3,
      });
      if (wave) g.appendChild(wave);

      // Ceramic coffee mug + rising steam
      const mugPos = IsoMath.projectLocal(0.24, 0.1, 24, rot);
      g.appendChild(
        el("rect", {
          x: (mugPos[0] - 2.5).toFixed(1),
          y: (mugPos[1] - 5).toFixed(1),
          width: 5,
          height: 5,
          rx: 1,
          fill: PALETTE.cream,
        })
      );
      g.appendChild(
        el("path", {
          d: `M ${(mugPos[0] - 1).toFixed(1)} ${(mugPos[1] - 7).toFixed(1)} q 2 -3 0 -6`,
          fill: "none",
          stroke: PALETTE.creamBright,
          "stroke-width": 1.2,
          class: "anim-steam",
        })
      );
    },

    _diagBench(g, rot) {
      g.appendChild(
        isoBox(-0.36, -0.28, 0.36, 0.28, 0, 21, {
          top: PALETTE.woodLight,
          left: PALETTE.wood,
          right: PALETTE.woodDark,
        }, rot)
      );
      // Oscilloscope & drive tester
      g.appendChild(
        isoBox(-0.26, -0.18, 0.04, 0.08, 21, 35, {
          top: PALETTE.creamDark,
          left: PALETTE.charcoalMid,
          right: PALETTE.charcoal,
        }, rot)
      );
      const scr = isoFace(
        [[-0.22, 0.082, 24], [0.0, 0.082, 24], [0.0, 0.082, 32], [-0.22, 0.082, 32]],
        [0, 1, 0],
        rot,
        { fill: PALETTE.sageDark }
      );
      if (scr) g.appendChild(scr);
      g.appendChild(
        isoBox(0.12, -0.12, 0.28, 0.1, 21, 26, {
          top: PALETTE.amber,
          left: PALETTE.amberDark,
          right: "#7F5B27",
        }, rot)
      );
    },

    _wovenRug(g, rot) {
      // Flush woven botanical rug with cozy low wooden pouf/crate
      g.appendChild(
        isoBox(-0.44, -0.44, 0.44, 0.44, 0, 2, {
          top: PALETTE.terracotta,
          left: PALETTE.terracottaDark,
          right: "#6F3E2D",
        }, rot)
      );
      g.appendChild(
        isoBox(-0.32, -0.32, 0.32, 0.32, 2, 2.6, {
          top: PALETTE.cream,
          left: PALETTE.creamDark,
          right: PALETTE.creamDark,
          stroke: "none",
        }, rot)
      );
      g.appendChild(
        isoBox(-0.22, -0.22, 0.22, 0.22, 2.6, 3.1, {
          top: PALETTE.sage,
          left: PALETTE.sageDark,
          right: PALETTE.sageDark,
          stroke: "none",
        }, rot)
      );
    },

    _plantMonstera(g, rot) {
      // Terracotta pot
      g.appendChild(
        isoBox(-0.2, -0.2, 0.2, 0.2, 0, 14, {
          top: "#5A4030",
          left: PALETTE.terracotta,
          right: PALETTE.terracottaDark,
        }, rot)
      );
      g.appendChild(
        isoBox(-0.22, -0.22, 0.22, 0.22, 14, 17, {
          top: "#C57C60",
          left: PALETTE.terracotta,
          right: PALETTE.terracottaDark,
        }, rot)
      );

      // Gently swaying foliage
      const base = IsoMath.projectLocal(0, 0, 16, rot);
      const leaves = el("g", {
        class: "anim-plant",
        transform: `translate(${base[0].toFixed(1)}, ${base[1].toFixed(1)})`,
      });
      const leafShapes = [
        { d: "M0,0 C-14,-10 -22,-22 -12,-30 C-2,-24 0,-12 0,0 Z", fill: PALETTE.sageDark },
        { d: "M0,0 C14,-9 23,-20 13,-29 C3,-23 0,-12 0,0 Z", fill: PALETTE.sage },
        { d: "M0,0 C-5,-16 -6,-30 2,-36 C10,-28 8,-14 0,0 Z", fill: PALETTE.sageLight },
        { d: "M0,2 C-16,-2 -24,4 -16,10 C-8,11 -2,6 0,2 Z", fill: PALETTE.sage },
        { d: "M0,2 C16,-2 24,4 16,10 C8,11 2,6 0,2 Z", fill: PALETTE.sageDark },
      ];
      leafShapes.forEach((l) => leaves.appendChild(el("path", { d: l.d, fill: l.fill, stroke: "#2F4231", "stroke-width": 0.7 })));
      g.appendChild(leaves);
    },

    _plantFiddle(g, rot) {
      // Stoneware sage planter with wooden stand
      g.appendChild(
        isoBox(-0.19, -0.19, 0.19, 0.19, 0, 6, {
          top: PALETTE.wood,
          left: PALETTE.woodDark,
          right: "#523A27",
        }, rot)
      );
      g.appendChild(
        isoBox(-0.18, -0.18, 0.18, 0.18, 6, 20, {
          top: "#5A4433",
          left: PALETTE.cream,
          right: PALETTE.creamDark,
        }, rot)
      );

      const base = IsoMath.projectLocal(0, 0, 19, rot);
      const tree = el("g", {
        class: "anim-plant anim-plant-alt",
        transform: `translate(${base[0].toFixed(1)}, ${base[1].toFixed(1)})`,
      });
      // Woody stem
      tree.appendChild(el("line", { x1: 0, y1: 0, x2: 0, y2: -36, stroke: PALETTE.woodDark, "stroke-width": 3, "stroke-linecap": "round" }));
      // Broad fiddle leaves
      [
        { cx: -10, cy: -22, rx: 9, ry: 5.5, rotA: -28, fill: PALETTE.sageDark },
        { cx: 10, cy: -25, rx: 9, ry: 5.5, rotA: 26, fill: PALETTE.sage },
        { cx: -8, cy: -34, rx: 8, ry: 5, rotA: -18, fill: PALETTE.sage },
        { cx: 8, cy: -36, rx: 8, ry: 5, rotA: 22, fill: PALETTE.sageLight },
        { cx: 0, cy: -42, rx: 7, ry: 5.5, rotA: 0, fill: PALETTE.sageLight },
      ].forEach((lf) => {
        tree.appendChild(
          el("ellipse", {
            cx: lf.cx,
            cy: lf.cy,
            rx: lf.rx,
            ry: lf.ry,
            fill: lf.fill,
            stroke: "#2C3D2D",
            "stroke-width": 0.7,
            transform: `rotate(${lf.rotA} ${lf.cx} ${lf.cy})`,
          })
        );
      });
      g.appendChild(tree);
    },

    _plantSnake(g, rot) {
      // Low rectangular wooden planter box
      g.appendChild(
        isoBox(-0.21, -0.21, 0.21, 0.21, 0, 13, {
          top: "#4C3728",
          left: PALETTE.wood,
          right: PALETTE.woodDark,
        }, rot)
      );
      const base = IsoMath.projectLocal(0, 0, 12, rot);
      const blades = el("g", {
        class: "anim-plant",
        transform: `translate(${base[0].toFixed(1)}, ${base[1].toFixed(1)})`,
      });
      [
        { x: -7, h: 25, tilt: -4, fill: PALETTE.sageDark },
        { x: -2, h: 32, tilt: -1, fill: PALETTE.sageLight },
        { x: 3, h: 28, tilt: 2, fill: PALETTE.sage },
        { x: 8, h: 22, tilt: 5, fill: PALETTE.sageDark },
      ].forEach((b) => {
        blades.appendChild(
          el("polygon", {
            points: `${b.x - 3},0 ${b.x + b.tilt},-${b.h} ${b.x + 3},0`,
            fill: b.fill,
            stroke: PALETTE.amberLight,
            "stroke-width": 0.5,
          })
        );
      });
      g.appendChild(blades);
    },

    _brassLamp(g, rot) {
      // Circular base + slender brass stem + warm cream-amber shade
      g.appendChild(
        isoBox(-0.16, -0.16, 0.16, 0.16, 0, 4, {
          top: PALETTE.amber,
          left: PALETTE.amberDark,
          right: "#7A5825",
        }, rot)
      );
      const base = IsoMath.projectLocal(0, 0, 4, rot);
      const top = IsoMath.projectLocal(0, 0, 50, rot);
      g.appendChild(
        el("circle", {
          cx: top[0].toFixed(1),
          cy: (top[1] + 6).toFixed(1),
          r: 36,
          fill: "url(#glow-amber)",
          class: "anim-lamp",
        })
      );
      g.appendChild(
        el("line", {
          x1: base[0].toFixed(1),
          y1: base[1].toFixed(1),
          x2: top[0].toFixed(1),
          y2: top[1].toFixed(1),
          stroke: PALETTE.amber,
          "stroke-width": 2.4,
        })
      );
      // Lampshade
      g.appendChild(
        el("polygon", {
          points: `${top[0] - 8},${top[1] - 6} ${top[0] + 8},${top[1] - 6} ${top[0] + 13},${top[1] + 6} ${top[0] - 13},${top[1] + 6}`,
          fill: PALETTE.creamBright,
          stroke: PALETTE.amberDark,
          "stroke-width": 1,
        })
      );
      g.appendChild(
        el("ellipse", {
          cx: top[0].toFixed(1),
          cy: (top[1] + 6).toFixed(1),
          rx: 12,
          ry: 4,
          fill: PALETTE.amberLight,
          opacity: 0.75,
        })
      );
    },

    _terrarium(g, rot) {
      // Oak stand + illuminated glass fern terrarium
      g.appendChild(
        isoBox(-0.28, -0.28, 0.28, 0.28, 0, 18, {
          top: PALETTE.woodLight,
          left: PALETTE.wood,
          right: PALETTE.woodDark,
        }, rot)
      );
      // Inner moss & ferns
      g.appendChild(
        isoBox(-0.22, -0.22, 0.22, 0.22, 18, 25, {
          top: PALETTE.sage,
          left: PALETTE.sageDark,
          right: "#3E5640",
        }, rot)
      );
      const mid = IsoMath.projectLocal(0, 0, 26, rot);
      g.appendChild(
        el("g", { class: "anim-plant" }, [
          el("ellipse", { cx: mid[0] - 4, cy: mid[1] - 3, rx: 6, ry: 3.5, fill: PALETTE.sageLight }),
          el("ellipse", { cx: mid[0] + 4, cy: mid[1] - 5, rx: 5, ry: 3.5, fill: PALETTE.sage }),
        ])
      );
      // Glass enclosure
      g.appendChild(
        isoBox(-0.25, -0.25, 0.25, 0.25, 18, 44, {
          top: "rgba(230, 217, 189, 0.25)",
          left: "rgba(118, 178, 181, 0.20)",
          right: "rgba(84, 142, 145, 0.16)",
          stroke: PALETTE.cream,
          strokeWidth: 1,
        }, rot)
      );
      // Warm grow-light strip on top
      g.appendChild(
        isoBox(-0.26, -0.26, 0.26, 0.26, 44, 47, {
          top: PALETTE.wood,
          left: PALETTE.woodDark,
          right: "#4D3725",
        }, rot)
      );
    },

    _wireIcon(g, isHeavy) {
      const color = isHeavy ? PALETTE.amber : PALETTE.woodLight;
      const accent = isHeavy ? PALETTE.tealLight : PALETTE.amberLight;
      g.appendChild(
        el("polyline", {
          points: "-24,-10 0,2 24,-10",
          fill: "none",
          stroke: "#151A1E",
          "stroke-width": isHeavy ? 8 : 5,
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
        })
      );
      g.appendChild(
        el("polyline", {
          points: "-24,-10 0,2 24,-10",
          fill: "none",
          stroke: color,
          "stroke-width": isHeavy ? 5 : 2.8,
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
        })
      );
      g.appendChild(
        el("line", {
          x1: 0,
          y1: 2,
          x2: 0,
          y2: -22,
          stroke: color,
          "stroke-width": isHeavy ? 4.5 : 2.6,
          "stroke-linecap": "round",
        })
      );
      g.appendChild(el("circle", { cx: 0, cy: 2, r: isHeavy ? 4.5 : 3, fill: accent, stroke: "#151A1E", "stroke-width": 1 }));
    },

    _wallSocket(g, rot) {
      // Wall-mounted brushed-brass & charcoal Utility Socket box along back-right wall (v = -0.45..-0.28)
      g.appendChild(
        isoBox(-0.24, -0.46, 0.24, -0.26, 22, 52, {
          top: PALETTE.amber,
          left: "#2B343B",
          right: "#1F262C",
        }, rot)
      );
      // Receptacle plate facing room (+v)
      const fN = [0, 1, 0];
      const plate = isoFace(
        [[-0.17, -0.256, 27], [0.17, -0.256, 27], [0.17, -0.256, 46], [-0.17, -0.256, 46]],
        fN,
        rot,
        { fill: PALETTE.cream, stroke: PALETTE.woodDark, "stroke-width": 1 }
      );
      if (plate) g.appendChild(plate);

      // Two dark outlet slots + amber live power LED
      [-0.08, 0.06].forEach((u) => {
        const slot = isoFace(
          [[u, -0.253, 32], [u + 0.04, -0.253, 32], [u + 0.04, -0.253, 38], [u, -0.253, 38]],
          fN,
          rot,
          { fill: "#181E23" }
        );
        if (slot) g.appendChild(slot);
      });
      const led = isoFace(
        [[-0.04, -0.253, 41], [0.04, -0.253, 41], [0.04, -0.253, 44], [-0.04, -0.253, 44]],
        fN,
        rot,
        { fill: PALETTE.sageLight, class: "anim-led-slow" }
      );
      if (led) g.appendChild(led);

      // Copper conduit drop down wall to floor junction box at tile center
      const pTop = IsoMath.projectLocal(0, -0.34, 22, rot);
      const pBot = IsoMath.projectLocal(0, -0.34, 2, rot);
      const pFloor = IsoMath.projectLocal(0, 0, 2, rot);
      g.appendChild(
        el("polyline", {
          points: `${pTop[0].toFixed(1)},${pTop[1].toFixed(1)} ${pBot[0].toFixed(1)},${pBot[1].toFixed(1)} ${pFloor[0].toFixed(1)},${pFloor[1].toFixed(1)}`,
          fill: "none",
          stroke: PALETTE.amber,
          "stroke-width": 3.2,
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
        })
      );
      // Floor socket terminal pad at center of tile (8, 0)
      g.appendChild(
        isoBox(-0.14, -0.14, 0.14, 0.14, 0, 4, {
          top: PALETTE.amber,
          left: PALETTE.woodDark,
          right: "#553D29",
        }, rot)
      );
    },
  };


  V.IsoMath = IsoMath;
  V.el = el;
  V.SpriteRenderer = SpriteRenderer;
})(window.Verdant);
