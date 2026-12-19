/* ==========================================================================
   VERDANT RACK — Isometric World, Thermal Heatmap, Adjacency & Lighting Renderer
   ========================================================================== */
(function (V) {
  "use strict";
  const {
    CONFIG,
    PALETTE,
    EQUIPMENT_CATALOG,
    WIRE_TYPES,
    getCircuitColor,
    IsoMath,
    el,
    SpriteRenderer,
    GameState,
    AdjacencySystem,
    PlacementSystem,
  } = V;

  /* ------------------------------------------------------------------------
     8. WorldRenderer (Cozy Botanical Architecture, Floor, Entities, Lighting)
     ------------------------------------------------------------------------ */
  const WorldRenderer = {
    layers: {},

    init() {
      this.layers = {
        backdrop: document.getElementById("layer-backdrop"),
        walls: document.getElementById("layer-walls"),
        floor: document.getElementById("layer-floor"),
        thermal: document.getElementById("layer-thermal"),
        cables: document.getElementById("layer-cables"),
        grid: document.getElementById("layer-grid-overlay"),
        entities: document.getElementById("layer-entities"),
        ghost: document.getElementById("layer-ghost"),
        adjacency: document.getElementById("layer-adjacency"),
        airflow: document.getElementById("layer-airflow"),
        lighting: document.getElementById("layer-lighting"),
      };
      this.renderStaticArchitecture();
      this.renderFloor();
      this.renderThermalOverlay();
      this.renderGridOverlay();
      this.renderCables();
      this.renderEntities();
      this.renderAdjacency();
      this.renderAirflow();
      this.renderLighting();
    },

    renderStaticArchitecture() {
      const { backdrop, walls } = this.layers;
      backdrop.innerHTML = "";
      walls.innerHTML = "";

      const N = CONFIG.GRID_SIZE;
      const top = IsoMath.gridToScreen(0, 0);
      const right = IsoMath.gridToScreen(N, 0);
      const bottom = IsoMath.gridToScreen(N, N);
      const left = IsoMath.gridToScreen(0, N);

      // Architectural drop slab under room (warm timber foundation)
      const slabThickness = 22;
      backdrop.appendChild(
        el("polygon", {
          points: `${left.x},${left.y + 8} ${bottom.x},${bottom.y + 8} ${right.x},${right.y + 8} ${top.x},${top.y + 8}`,
          fill: "rgba(9, 12, 15, 0.65)",
          filter: "url(#soft-shadow)",
        })
      );
      // Left slab edge
      backdrop.appendChild(
        el("polygon", {
          points: `${left.x},${left.y} ${bottom.x},${bottom.y} ${bottom.x},${bottom.y + slabThickness} ${left.x},${left.y + slabThickness}`,
          fill: PALETTE.woodDark,
          stroke: "#1B2126",
          "stroke-width": 1.2,
        })
      );
      // Right slab edge
      backdrop.appendChild(
        el("polygon", {
          points: `${bottom.x},${bottom.y} ${right.x},${right.y} ${right.x},${right.y + slabThickness} ${bottom.x},${bottom.y + slabThickness}`,
          fill: "#533C29",
          stroke: "#1B2126",
          "stroke-width": 1.2,
        })
      );

      // --- Back-Left Wall (gx = 0, gy = 0..N) ---
      const wallH = 128;
      walls.appendChild(
        el("polygon", {
          points: `${top.x},${top.y} ${left.x},${left.y} ${left.x},${left.y - wallH} ${top.x},${top.y - wallH}`,
          fill: "#2A323A",
          stroke: "#181E23",
          "stroke-width": 1.4,
        })
      );
      // Warm wood wainscoting along bottom of left wall
      const wainscotH = 44;
      walls.appendChild(
        el("polygon", {
          points: `${top.x},${top.y} ${left.x},${left.y} ${left.x},${left.y - wainscotH} ${top.x},${top.y - wainscotH}`,
          fill: PALETTE.woodDark,
          stroke: "#483322",
          "stroke-width": 1,
        })
      );
      // Acoustic wood slats
      for (let i = 1; i < N * 2; i++) {
        const p = IsoMath.gridToScreen(0, i * 0.5);
        walls.appendChild(
          el("line", {
            x1: p.x,
            y1: p.y - 2,
            x2: p.x,
            y2: p.y - wainscotH + 2,
            stroke: PALETTE.wood,
            "stroke-width": 1.2,
            opacity: 0.55,
          })
        );
      }

      // Large Botanical Sunlit Window on Back-Left Wall (gy = 1.6 to 4.6)
      const wA = IsoMath.gridToScreen(0, 1.6);
      const wB = IsoMath.gridToScreen(0, 4.6);
      walls.appendChild(
        el("polygon", {
          points: `${wA.x},${wA.y - 52} ${wB.x},${wB.y - 52} ${wB.x},${wB.y - 114} ${wA.x},${wA.y - 114}`,
          fill: "#3E4A4B",
          stroke: PALETTE.woodLight,
          "stroke-width": 2.4,
        })
      );
      // Frosted morning/day/night glass panes (tinted dynamically by Day/Night & Season)
      walls.appendChild(
        el("polygon", {
          id: "window-pane",
          points: `${wA.x - 4},${wA.y - 55} ${wB.x + 4},${wB.y - 55} ${wB.x + 4},${wB.y - 111} ${wA.x - 4},${wA.y - 111}`,
          fill: "#D7C9A8",
          opacity: 0.72,
        })
      );
      // Window mullions & seasonal outdoor leafy silhouettes
      const wMid = IsoMath.gridToScreen(0, 3.1);
      walls.appendChild(
        el("line", {
          x1: wMid.x,
          y1: wMid.y - 53,
          x2: wMid.x,
          y2: wMid.y - 113,
          stroke: PALETTE.charcoal,
          "stroke-width": 2.5,
        })
      );
      walls.appendChild(
        el("path", {
          id: "window-foliage",
          d: `M ${wA.x - 14} ${wA.y - 68} Q ${wMid.x} ${wMid.y - 95} ${wB.x + 12} ${wB.y - 72}`,
          fill: "none",
          stroke: PALETTE.sageDark,
          "stroke-width": 6,
          opacity: 0.4,
        })
      );

      // Floating wooden plant shelf on Back-Left Wall (gy = 6.2 to 8.6)
      const shA = IsoMath.gridToScreen(0, 6.2);
      const shB = IsoMath.gridToScreen(0, 8.6);
      walls.appendChild(
        el("polygon", {
          points: `${shA.x},${shA.y - 76} ${shB.x},${shB.y - 76} ${shB.x},${shB.y - 82} ${shA.x},${shA.y - 82}`,
          fill: PALETTE.woodLight,
          stroke: PALETTE.woodDark,
          "stroke-width": 1,
        })
      );
      // Potted trailing vines on shelf
      [6.8, 7.6, 8.2].forEach((gy, idx) => {
        const sp = IsoMath.gridToScreen(0, gy);
        walls.appendChild(
          el("rect", {
            x: sp.x - 5,
            y: sp.y - 90,
            width: 10,
            height: 9,
            fill: idx === 1 ? PALETTE.cream : PALETTE.terracotta,
          })
        );
        walls.appendChild(
          el("circle", {
            cx: sp.x,
            cy: sp.y - 93,
            r: 6,
            fill: idx === 1 ? PALETTE.sageLight : PALETTE.sage,
          })
        );
        if (idx !== 1) {
          walls.appendChild(
            el("path", {
              d: `M ${sp.x} ${sp.y - 82} q -4 10 -2 18`,
              fill: "none",
              stroke: PALETTE.sage,
              "stroke-width": 2.2,
              "stroke-linecap": "round",
            })
          );
        }
      });

      // --- Back-Right Wall (gy = 0, gx = 0..N) ---
      walls.appendChild(
        el("polygon", {
          points: `${top.x},${top.y} ${right.x},${right.y} ${right.x},${right.y - wallH} ${top.x},${top.y - wallH}`,
          fill: "#222930",
          stroke: "#161B20",
          "stroke-width": 1.4,
        })
      );
      // Lower industrial dado rail
      walls.appendChild(
        el("polygon", {
          points: `${top.x},${top.y} ${right.x},${right.y} ${right.x},${right.y - wainscotH} ${top.x},${top.y - wainscotH}`,
          fill: "#1B2127",
          stroke: "#38434D",
          "stroke-width": 1,
        })
      );
      // Brass dado trim stripe
      walls.appendChild(
        el("line", {
          x1: top.x,
          y1: top.y - wainscotH,
          x2: right.x,
          y2: right.y - wainscotH,
          stroke: PALETTE.wood,
          "stroke-width": 2.5,
        })
      );

      // Overhead industrial cable tray along back-right wall
      const trA = IsoMath.gridToScreen(1.0, 0);
      const trB = IsoMath.gridToScreen(9.2, 0);
      walls.appendChild(
        el("line", {
          x1: trA.x,
          y1: trA.y - 98,
          x2: trB.x,
          y2: trB.y - 98,
          stroke: PALETTE.tealDark,
          "stroke-width": 6,
        })
      );
      walls.appendChild(
        el("line", {
          x1: trA.x,
          y1: trA.y - 100,
          x2: trB.x,
          y2: trB.y - 100,
          stroke: PALETTE.amber,
          "stroke-width": 1.6,
          opacity: 0.85,
        })
      );

      // Wall-mounted Sanctuary Telemetry Display (gx = 1.6..3.6)
      const mA = IsoMath.gridToScreen(1.6, 0);
      const mB = IsoMath.gridToScreen(3.6, 0);
      walls.appendChild(
        el("polygon", {
          points: `${mA.x},${mA.y - 54} ${mB.x},${mB.y - 54} ${mB.x},${mB.y - 88} ${mA.x},${mA.y - 88}`,
          fill: "#162024",
          stroke: PALETTE.wood,
          "stroke-width": 2,
        })
      );
      const mMid = IsoMath.gridToScreen(2.6, 0);
      walls.appendChild(
        el("path", {
          d: `M ${mA.x + 12} ${mA.y - 68} L ${mMid.x - 4} ${mMid.y - 76} L ${mMid.x + 8} ${mMid.y - 66} L ${mB.x - 10} ${mB.y - 78}`,
          fill: "none",
          stroke: PALETTE.sageLight,
          "stroke-width": 2,
        })
      );

      // Corner structural timber-steel pillar at (0, 0)
      walls.appendChild(
        el("polygon", {
          points: `${top.x - 7},${top.y} ${top.x + 7},${top.y} ${top.x + 7},${top.y - wallH - 3} ${top.x - 7},${top.y - wallH - 3}`,
          fill: PALETTE.charcoalMid,
          stroke: "#14181C",
          "stroke-width": 1,
        })
      );

      // Warm Brass Wall Sconces
      [
        IsoMath.gridToScreen(0, 1.0),
        IsoMath.gridToScreen(0, 5.5),
        IsoMath.gridToScreen(4.8, 0),
        IsoMath.gridToScreen(8.2, 0),
      ].forEach((sp) => {
        walls.appendChild(
          el("circle", {
            cx: sp.x,
            cy: sp.y - 84,
            r: 4.5,
            fill: PALETTE.amberLight,
            stroke: PALETTE.woodDark,
            "stroke-width": 1.2,
          })
        );
      });
    },

    isTechZone(gx, gy) {
      return gx >= 4 && gy <= 5;
    },

    renderFloor() {
      const { floor } = this.layers;
      floor.innerHTML = "";
      const N = CONFIG.GRID_SIZE;

      for (let gx = 0; gx < N; gx++) {
        for (let gy = 0; gy < N; gy++) {
          const p0 = IsoMath.gridToScreen(gx, gy);
          const p1 = IsoMath.gridToScreen(gx + 1, gy);
          const p2 = IsoMath.gridToScreen(gx + 1, gy + 1);
          const p3 = IsoMath.gridToScreen(gx, gy + 1);

          const tech = this.isTechZone(gx, gy);
          const checker = (gx + gy) % 2 === 0;
          let fill;
          let stroke;

          if (tech) {
            fill = checker ? "#2C353D" : "#262E35";
            stroke = "#1C2228";
          } else {
            fill = checker ? "#8D6A4C" : "#836044";
            stroke = "#684B34";
          }

          const tileGroup = el("g", {
            class: "floor-tile",
            "data-gx": gx,
            "data-gy": gy,
          });

          tileGroup.appendChild(
            el("polygon", {
              points: `${p0.x},${p0.y} ${p1.x},${p1.y} ${p2.x},${p2.y} ${p3.x},${p3.y}`,
              fill,
              stroke,
              "stroke-width": 1,
            })
          );

          // Subtle handcrafted floor texture
          const center = IsoMath.tileCenter(gx, gy);
          if (tech) {
            // Perforated raised-tile pixel dots
            tileGroup.appendChild(
              el("circle", { cx: center.x - 8, cy: center.y, r: 1.1, fill: "#1B2126" })
            );
            tileGroup.appendChild(
              el("circle", { cx: center.x + 8, cy: center.y, r: 1.1, fill: "#1B2126" })
            );
            tileGroup.appendChild(
              el("circle", { cx: center.x, cy: center.y - 4, r: 1.1, fill: "#1B2126" })
            );
            tileGroup.appendChild(
              el("circle", { cx: center.x, cy: center.y + 4, r: 1.1, fill: "#1B2126" })
            );
          } else {
            // Subtle oak plank seam line
            tileGroup.appendChild(
              el("line", {
                x1: (p0.x + p3.x) / 2,
                y1: (p0.y + p3.y) / 2,
                x2: (p1.x + p2.x) / 2,
                y2: (p1.y + p2.y) / 2,
                stroke: "#6F5037",
                "stroke-width": 0.9,
                opacity: 0.6,
              })
            );
          }

          floor.appendChild(tileGroup);
        }
      }

      // Warm brass threshold trim separating oak lounge & raised server zone
      const tA = IsoMath.gridToScreen(4, 0);
      const tB = IsoMath.gridToScreen(4, 6);
      const tC = IsoMath.gridToScreen(10, 6);
      floor.appendChild(
        el("polyline", {
          points: `${tA.x},${tA.y} ${tB.x},${tB.y} ${tC.x},${tC.y}`,
          fill: "none",
          stroke: PALETTE.amber,
          "stroke-width": 2.2,
          opacity: 0.7,
        })
      );
    },

    _tempColor(temp) {
      const stops = [
        { t: 18.0, c: [75, 141, 146] },  // Cool teal
        { t: 21.2, c: [120, 151, 122] }, // Calm sage
        { t: 24.5, c: [217, 166, 91] },  // Warm amber
        { t: 28.0, c: [197, 109, 92] },  // Hot terracotta
      ];
      if (temp <= stops[0].t) return `rgb(${stops[0].c.join(",")})`;
      if (temp >= stops[stops.length - 1].t) return `rgb(${stops[stops.length - 1].c.join(",")})`;
      for (let i = 0; i < stops.length - 1; i++) {
        const a = stops[i];
        const b = stops[i + 1];
        if (temp >= a.t && temp <= b.t) {
          const k = (temp - a.t) / (b.t - a.t);
          const r = Math.round(a.c[0] + (b.c[0] - a.c[0]) * k);
          const g = Math.round(a.c[1] + (b.c[1] - a.c[1]) * k);
          const bl = Math.round(a.c[2] + (b.c[2] - a.c[2]) * k);
          return `rgb(${r},${g},${bl})`;
        }
      }
      return PALETTE.sage;
    },

    renderThermalOverlay() {
      const { thermal } = this.layers;
      if (!thermal) return;
      thermal.innerHTML = "";
      if (!GameState.showThermal) return;

      const N = CONFIG.GRID_SIZE;
      for (let gx = 0; gx < N; gx++) {
        for (let gy = 0; gy < N; gy++) {
          const temp = GameState.tempGrid[gx][gy];
          const p0 = IsoMath.gridToScreen(gx, gy);
          const p1 = IsoMath.gridToScreen(gx + 1, gy);
          const p2 = IsoMath.gridToScreen(gx + 1, gy + 1);
          const p3 = IsoMath.gridToScreen(gx, gy + 1);

          const fill = this._tempColor(temp);
          const isHot = temp >= 25.5;
          const isCool = temp <= 19.8;
          const opacity = isHot ? 0.62 : isCool ? 0.54 : 0.46;

          thermal.appendChild(
            el("polygon", {
              points: `${p0.x},${p0.y} ${p1.x},${p1.y} ${p2.x},${p2.y} ${p3.x},${p3.y}`,
              fill,
              opacity,
              stroke: "rgba(24,30,35,0.45)",
              "stroke-width": 0.9,
              "pointer-events": "none",
            })
          );

          const hasEnt = PlacementSystem.getEntityAt(gx, gy);
          const isHover = GameState.hoverTile && GameState.hoverTile.gx === gx && GameState.hoverTile.gy === gy;
          const c = IsoMath.tileCenter(gx, gy);
          const lbl = el("text", {
            x: c.x.toFixed(1),
            y: (c.y + 3).toFixed(1),
            "text-anchor": "middle",
            fill: PALETTE.creamBright,
            "font-family": "Cascadia Mono, Consolas, monospace",
            "font-size": hasEnt || isHover ? "9.5" : "8.5",
            "font-weight": "700",
            opacity: hasEnt || isHover ? 0.96 : 0.78,
            "pointer-events": "none",
          });
          lbl.textContent = `${temp.toFixed(1)}°`;
          thermal.appendChild(lbl);
        }
      }
    },

    renderGridOverlay() {
      const { grid } = this.layers;
      grid.innerHTML = "";
      if (!GameState.showGrid && GameState.tool !== "build" && GameState.tool !== "wire") return;

      const N = CONFIG.GRID_SIZE;
      for (let gx = 0; gx < N; gx++) {
        for (let gy = 0; gy < N; gy++) {
          const p0 = IsoMath.gridToScreen(gx, gy);
          const p1 = IsoMath.gridToScreen(gx + 1, gy);
          const p2 = IsoMath.gridToScreen(gx + 1, gy + 1);
          const p3 = IsoMath.gridToScreen(gx, gy + 1);
          grid.appendChild(
            el("polygon", {
              points: `${p0.x},${p0.y} ${p1.x},${p1.y} ${p2.x},${p2.y} ${p3.x},${p3.y}`,
              fill: "none",
              stroke: "rgba(230, 217, 189, 0.22)",
              "stroke-width": 1,
              "stroke-dasharray": "3 3",
              "pointer-events": "none",
            })
          );
        }
      }
    },

    renderCables() {
      const { cables } = this.layers;
      cables.innerHTML = "";
      const N = CONFIG.GRID_SIZE;
      const overlayOn = GameState.showPowerOverlay || GameState.tool === "wire";

      // Subtle dim wash over floor when in Power Overlay so wires read like ONI F2 view
      if (overlayOn) {
        const top = IsoMath.gridToScreen(0, 0);
        const right = IsoMath.gridToScreen(N, 0);
        const bottom = IsoMath.gridToScreen(N, N);
        const left = IsoMath.gridToScreen(0, N);
        cables.appendChild(
          el("polygon", {
            points: `${top.x},${top.y} ${right.x},${right.y} ${bottom.x},${bottom.y} ${left.x},${left.y}`,
            fill: "rgba(15, 20, 24, 0.42)",
            "pointer-events": "none",
          })
        );
      }

      const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];

      for (let gx = 0; gx < N; gx++) {
        for (let gy = 0; gy < N; gy++) {
          const wType = GameState.wireGrid[gx][gy];
          if (!wType) continue;

          const cid = GameState.circuitGrid[gx]?.[gy] ?? -1;
          const circuit = cid >= 0 ? GameState.circuits[cid] : null;
          const c = IsoMath.tileCenter(gx, gy);
          const isHeavy = wType === "heavy";

          let stroke = isHeavy ? PALETTE.amber : PALETTE.woodLight;
          let coreStroke = isHeavy ? PALETTE.tealLight : PALETTE.amberLight;
          let animClass = "";

          if (overlayOn && circuit) {
            const cColor = getCircuitColor(circuit.id);
            if (circuit.status === "overload") {
              stroke = PALETTE.danger;
              coreStroke = "#F0B6AA";
              animClass = "anim-led-fast";
            } else if (circuit.status === "no_source") {
              stroke = "#646E77";
              coreStroke = "#949EA6";
            } else if (circuit.status === "brownout") {
              stroke = PALETTE.amber;
              coreStroke = cColor;
            } else {
              stroke = cColor;
              coreStroke = isHeavy ? PALETTE.cream : cColor;
            }
          }

          const baseWidth = isHeavy ? (overlayOn ? 6.2 : 4.2) : overlayOn ? 3.8 : 2.4;
          let hasNeighbor = false;

          for (const [dx, dy] of dirs) {
            const nx = gx + dx;
            const ny = gy + dy;
            if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
            if (!GameState.wireGrid[nx][ny]) continue;
            hasNeighbor = true;

            const nc = IsoMath.tileCenter(nx, ny);
            const mx = (c.x + nc.x) / 2;
            const my = (c.y + nc.y) / 2;

            // Only draw half-segment from center to edge midpoint to avoid double-drawing
            cables.appendChild(
              el("line", {
                x1: c.x.toFixed(1),
                y1: c.y.toFixed(1),
                x2: mx.toFixed(1),
                y2: my.toFixed(1),
                stroke: "#13181C",
                "stroke-width": baseWidth + 2.2,
                "stroke-linecap": "round",
                opacity: overlayOn ? 0.9 : 0.65,
                "pointer-events": "none",
              })
            );
            cables.appendChild(
              el("line", {
                x1: c.x.toFixed(1),
                y1: c.y.toFixed(1),
                x2: mx.toFixed(1),
                y2: my.toFixed(1),
                stroke,
                "stroke-width": baseWidth,
                "stroke-linecap": "round",
                class: animClass,
                opacity: overlayOn ? 0.96 : 0.78,
                "pointer-events": "none",
              })
            );
            if (isHeavy) {
              cables.appendChild(
                el("line", {
                  x1: c.x.toFixed(1),
                  y1: c.y.toFixed(1),
                  x2: mx.toFixed(1),
                  y2: my.toFixed(1),
                  stroke: coreStroke,
                  "stroke-width": 1.4,
                  "stroke-dasharray": "3 3",
                  opacity: overlayOn ? 0.95 : 0.7,
                  "pointer-events": "none",
                })
              );
            }
          }

          // Junction / standalone wire hub node
          const ent = PlacementSystem.getEntityAt(gx, gy);
          const entDef = ent ? EQUIPMENT_CATALOG[ent.typeId] : null;
          const isTerminal = entDef && (entDef.powerDraw > 0 || entDef.powerCapacity > 0);
          if (!hasNeighbor || overlayOn || isTerminal) {
            cables.appendChild(
              el("circle", {
                cx: c.x.toFixed(1),
                cy: c.y.toFixed(1),
                r: isTerminal && overlayOn ? 5.2 : isHeavy ? 3.8 : 2.6,
                fill: isTerminal ? coreStroke : stroke,
                stroke: "#13181C",
                "stroke-width": 1.2,
                opacity: overlayOn ? 1 : 0.82,
                "pointer-events": "none",
              })
            );
          }
        }
      }

      // In Power Overlay / Wire mode, highlight all power source sockets/generators even before wiring
      if (overlayOn) {
        for (const ent of GameState.entities) {
          const def = EQUIPMENT_CATALOG[ent.typeId];
          if (!def || !(def.powerCapacity > 0)) continue;
          const c = IsoMath.tileCenter(ent.gx, ent.gy);
          const isWired = !!GameState.wireGrid[ent.gx][ent.gy];
          const srcCid = GameState.circuitGrid[ent.gx]?.[ent.gy] ?? -1;
          const srcCircuit = srcCid >= 0 ? GameState.circuits[srcCid] : null;
          const srcColor = srcCircuit
            ? srcCircuit.status === "overload"
              ? PALETTE.danger
              : getCircuitColor(srcCircuit.id)
            : PALETTE.amberLight;
          const g = el("g", { "pointer-events": "none" });
          g.appendChild(
            el("circle", {
              cx: c.x.toFixed(1),
              cy: c.y.toFixed(1),
              r: 10.5,
              fill: isWired ? "rgba(20, 26, 31, 0.45)" : "rgba(217, 166, 91, 0.22)",
              stroke: isWired ? srcColor : PALETTE.amberLight,
              "stroke-width": 1.9,
              "stroke-dasharray": isWired ? "none" : "3 2",
              class: isWired ? "" : "anim-led-fast",
            })
          );
          const badge = el("text", {
            x: c.x.toFixed(1),
            y: (c.y + 21).toFixed(1),
            "text-anchor": "middle",
            fill: isWired ? srcColor : PALETTE.amberLight,
            stroke: "#13181C",
            "stroke-width": 2.6,
            "paint-order": "stroke",
            "font-size": "10",
            "font-weight": "700",
          });
          const baseLbl = ent.typeId === "wall_socket" ? "SOCKET" : "PWR";
          badge.textContent = srcCircuit ? `#${srcCircuit.id} ⚡ ${baseLbl}` : `⚡ ${baseLbl}`;
          g.appendChild(badge);
          cables.appendChild(g);
        }
      }
    },

    renderEntities() {
      const { entities } = this.layers;
      entities.innerHTML = "";

      // Painter's depth sorting by (gx + gy), then gx for deterministic order
      const sorted = [...GameState.entities].sort((a, b) => {
        const da = a.gx + a.gy;
        const db = b.gx + b.gy;
        if (da !== db) return da - db;
        return a.gx - b.gx;
      });

      const isPowerBrownout = GameState.totalPowerCapacity < GameState.totalPowerDraw;
      for (const ent of sorted) {
        const def = EQUIPMENT_CATALOG[ent.typeId];
        const center = IsoMath.tileCenter(ent.gx, ent.gy);
        const isSelected = GameState.selectedId === ent.id;

        const g = el("g", {
          class: `iso-entity ${isSelected ? "selected" : ""}`,
          "data-entity-id": ent.id,
          transform: `translate(${center.x}, ${center.y})`,
        });

        // Selection & Hover Isometric Diamond Ring
        const ringPts = "0,-21 42,0 0,21 -42,0";
        g.appendChild(
          el("polygon", {
            class: "entity-hover-ring",
            points: ringPts,
            fill: "rgba(230, 217, 189, 0.08)",
            stroke: PALETTE.cream,
            "stroke-width": 1.4,
            opacity: 0,
          })
        );
        g.appendChild(
          el("polygon", {
            class: "entity-select-ring",
            points: ringPts,
            fill: "rgba(120, 151, 122, 0.16)",
            stroke: PALETTE.sageLight,
            "stroke-width": 2.2,
            opacity: isSelected ? 1 : 0,
          })
        );

        const sprite = SpriteRenderer.render(def.spriteType, ent.rot, {
          level: ent.level,
          isOff: !ent.powered || ent.powerIssue === "brownout",
          topPlant: ent.topPlant || null,
        });
        g.appendChild(sprite);

        // Unpowered / Overload ONI-style floating lightning indicator
        if (!ent.powered || ent.powerIssue === "overload") {
          const isOver = ent.powerIssue === "overload";
          const badgeY = def.category === "furniture" || def.category === "decorations" ? -46 : -76;
          g.appendChild(
            el("circle", {
              cx: 0,
              cy: badgeY,
              r: 9,
              fill: "#181E23",
              stroke: isOver ? PALETTE.danger : PALETTE.amber,
              "stroke-width": 1.6,
              class: "anim-led-fast",
            })
          );
          g.appendChild(
            el("polygon", {
              points: `1,${badgeY - 5} -4,${badgeY + 1} 0,${badgeY + 1} -1,${badgeY + 5} 4,${badgeY - 1} 0,${badgeY - 1}`,
              fill: isOver ? PALETTE.danger : PALETTE.amberLight,
            })
          );
        } else if (ent.maintenance < 45 || (def.category === "servers" && ent.localTemp > 29)) {
          g.appendChild(
            el("circle", {
              cx: 0,
              cy: -72,
              r: 4.5,
              fill: PALETTE.danger,
              stroke: PALETTE.cream,
              "stroke-width": 1,
              class: "anim-led-fast",
            })
          );
        }

        entities.appendChild(g);
      }
    },

    renderGhost() {
      const { ghost } = this.layers;
      ghost.innerHTML = "";
      if ((GameState.tool !== "build" && GameState.tool !== "wire") || !GameState.hoverTile) return;

      const { gx, gy } = GameState.hoverTile;
      if (!PlacementSystem.inBounds(gx, gy)) return;
      const center = IsoMath.tileCenter(gx, gy);

      if (GameState.tool === "wire") {
        const spec = WIRE_TYPES[GameState.wireType];
        const existing = GameState.wireGrid[gx][gy];
        const canDraw = existing !== GameState.wireType && !(existing === "heavy" && GameState.wireType === "copper");
        const g = el("g", {
          transform: `translate(${center.x}, ${center.y})`,
          "pointer-events": "none",
        });
        g.appendChild(
          el("polygon", {
            points: "0,-22 44,0 0,22 -44,0",
            fill: canDraw ? "rgba(217, 166, 91, 0.25)" : "rgba(118, 178, 181, 0.16)",
            stroke: canDraw ? PALETTE.amberLight : PALETTE.tealLight,
            "stroke-width": 2,
          })
        );
        g.appendChild(
          el("circle", {
            cx: 0,
            cy: 0,
            r: GameState.wireType === "heavy" ? 5.5 : 3.5,
            fill: GameState.wireType === "heavy" ? PALETTE.amber : PALETTE.woodLight,
            stroke: "#14191D",
            "stroke-width": 1.2,
          })
        );
        ghost.appendChild(g);
        return;
      }

      const check = PlacementSystem.canPlace(GameState.buildTypeId, gx, gy);
      const def = EQUIPMENT_CATALOG[GameState.buildTypeId];

      const g = el("g", {
        transform: `translate(${center.x}, ${center.y})`,
        "pointer-events": "none",
      });

      g.appendChild(
        el("polygon", {
          points: "0,-22 44,0 0,22 -44,0",
          fill: check.ok ? "rgba(120, 151, 122, 0.30)" : "rgba(197, 109, 92, 0.32)",
          stroke: check.ok ? PALETTE.sageLight : PALETTE.danger,
          "stroke-width": 2,
        })
      );

      const previewSprite = SpriteRenderer.render(def.spriteType, GameState.previewRot, { level: 1 });
      previewSprite.setAttribute("opacity", check.ok ? "0.78" : "0.42");
      if (check.isTopperMount) {
        previewSprite.setAttribute("transform", "translate(0, -64) scale(0.62)");
        const combo = V.getRackPlantCombo(check.targetEntity.typeId, GameState.buildTypeId);
        const tag = el("rect", {
          x: -54,
          y: -112,
          width: 108,
          height: 16,
          rx: 4,
          fill: "#161B20",
          stroke: PALETTE.sageLight,
          "stroke-width": 1.1,
        });
        const lbl = el("text", {
          x: 0,
          y: -101,
          "text-anchor": "middle",
          fill: PALETTE.sageLight,
          "font-family": "Cascadia Mono, Consolas, monospace",
          "font-size": "9.5",
          "font-weight": "700",
        });
        lbl.textContent = `+ ${combo.name}`;
        g.appendChild(previewSprite);
        g.appendChild(tag);
        g.appendChild(lbl);
      } else {
        g.appendChild(previewSprite);
      }

      ghost.appendChild(g);
      this.renderAdjacency();
    },

    renderAdjacency() {
      const { adjacency } = this.layers;
      if (!adjacency) return;
      adjacency.innerHTML = "";

      let srcPt = null;
      let links = [];

      if (GameState.tool === "build" && GameState.hoverTile && PlacementSystem.inBounds(GameState.hoverTile.gx, GameState.hoverTile.gy)) {
        srcPt = IsoMath.tileCenter(GameState.hoverTile.gx, GameState.hoverTile.gy);
        links = AdjacencySystem.getLinksForTile(GameState.buildTypeId, GameState.hoverTile.gx, GameState.hoverTile.gy);
      } else if (GameState.selectedId) {
        const ent = PlacementSystem.getEntityById(GameState.selectedId);
        if (ent) {
          srcPt = IsoMath.tileCenter(ent.gx, ent.gy);
          links = AdjacencySystem.getLinksForTile(ent.typeId, ent.gx, ent.gy, ent.id);
        }
      }

      if (!srcPt || links.length === 0) return;

      for (const lk of links) {
        const dst = IsoMath.tileCenter(lk.target.gx, lk.target.gy);
        const color =
          lk.kind === "cool" ? PALETTE.tealLight : lk.kind === "good" ? PALETTE.sageLight : PALETTE.danger;

        adjacency.appendChild(
          el("line", {
            x1: srcPt.x,
            y1: srcPt.y - 16,
            x2: dst.x,
            y2: dst.y - 16,
            stroke: color,
            "stroke-width": 2,
            "stroke-dasharray": "4 3",
            opacity: 0.9,
            "pointer-events": "none",
          })
        );

        const mx = (srcPt.x + dst.x) / 2;
        const my = (srcPt.y + dst.y) / 2 - 26;
        const w = Math.max(66, lk.label.length * 6.2 + 12);
        adjacency.appendChild(
          el("rect", {
            x: (mx - w / 2).toFixed(1),
            y: (my - 9).toFixed(1),
            width: w.toFixed(1),
            height: 16,
            rx: 4,
            fill: "#161B20",
            stroke: color,
            "stroke-width": 1.1,
            "pointer-events": "none",
          })
        );
        const txt = el("text", {
          x: mx.toFixed(1),
          y: (my + 2.5).toFixed(1),
          "text-anchor": "middle",
          fill: color,
          "font-family": "Cascadia Mono, Consolas, monospace",
          "font-size": "9.5",
          "font-weight": "700",
          "pointer-events": "none",
        });
        txt.textContent = lk.label;
        adjacency.appendChild(txt);
      }
    },

    renderAirflow() {
      const { airflow } = this.layers;
      airflow.innerHTML = "";
      if (!GameState.showAirflow) return;

      const coolers = GameState.entities.filter(
        (e) => EQUIPMENT_CATALOG[e.typeId].category === "cooling" && (e.typeId !== "cool_unit" || e.powered)
      );
      for (const c of coolers) {
        const p = IsoMath.tileCenter(c.gx, c.gy);
        const dir = IsoMath.rotateUV(0, 1, c.rot);
        const dx = (dir[0] - dir[1]) * 52;
        const dy = (dir[0] + dir[1]) * 26;

        for (let k = -1; k <= 1; k++) {
          const ox = k * 9;
          const oy = k * 4 - 22;
          airflow.appendChild(
            el("path", {
              d: `M ${p.x + ox} ${p.y + oy} Q ${p.x + ox + dx * 0.5} ${p.y + oy + dy * 0.5 - 10} ${p.x + ox + dx} ${p.y + oy + dy}`,
              fill: "none",
              stroke: "url(#airflow-grad)",
              "stroke-width": 2.4,
              "stroke-linecap": "round",
              class: "anim-airflow",
              style: `animation-delay: ${k * -0.9}s`,
              "pointer-events": "none",
            })
          );
        }
      }
    },

    renderLighting() {
      const { lighting } = this.layers;
      lighting.innerHTML = "";

      const h = GameState.hour;
      const season = GameState.season || V.SEASONS[0];
      // Daylight factor: 0 at night (20:00..05:00), 1 midday (09:00..16:00)
      let daylight = 0;
      if (h >= 5 && h < 9) daylight = (h - 5) / 4;
      else if (h >= 9 && h <= 16) daylight = 1;
      else if (h > 16 && h <= 20) daylight = 1 - (h - 16) / 4;

      const isDuskOrDawn = (h >= 5.5 && h < 8) || (h > 16.5 && h <= 19.5);
      const winPane = document.getElementById("window-pane");
      const winFoliage = document.getElementById("window-foliage");
      if (winPane) {
        winPane.setAttribute(
          "fill",
          daylight < 0.2 ? "#1E2D3D" : isDuskOrDawn ? "#D9A86C" : season.windowTint
        );
        winPane.setAttribute("opacity", daylight < 0.2 ? "0.88" : "0.74");
      }
      if (winFoliage) {
        winFoliage.setAttribute("stroke", season.foliageColor);
        winFoliage.setAttribute("opacity", daylight < 0.2 ? "0.22" : "0.45");
      }

      // Subtle night ambient tint across room when dark outside
      if (daylight < 0.45) {
        const N = CONFIG.GRID_SIZE;
        const top = IsoMath.gridToScreen(0, 0);
        const right = IsoMath.gridToScreen(N, 0);
        const bottom = IsoMath.gridToScreen(N, N);
        const left = IsoMath.gridToScreen(0, N);
        lighting.appendChild(
          el("polygon", {
            points: `${top.x},${top.y} ${right.x},${right.y} ${bottom.x},${bottom.y} ${left.x},${left.y}`,
            fill: "#122030",
            opacity: ((0.45 - daylight) * 0.55).toFixed(2),
            "pointer-events": "none",
          })
        );
      }

      // Morning/afternoon sunlight beam falling diagonally from window across oak lounge
      const winCenter = IsoMath.gridToScreen(0, 3.1);
      const beamA = IsoMath.tileCenter(1, 2);
      const beamB = IsoMath.tileCenter(3, 5);
      if (daylight > 0.1) {
        lighting.appendChild(
          el("polygon", {
            points: `${winCenter.x - 10},${winCenter.y - 54} ${winCenter.x + 28},${winCenter.y - 34} ${beamB.x + 60},${beamB.y} ${beamA.x - 20},${beamA.y + 40}`,
            fill: "url(#sunbeam-grad)",
            opacity: (daylight * (isDuskOrDawn ? 0.75 : 1)).toFixed(2),
            "pointer-events": "none",
          })
        );

        lighting.appendChild(
          el("ellipse", {
            cx: beamA.x + 30,
            cy: beamA.y + 20,
            rx: 150,
            ry: 82,
            fill: "url(#glow-window)",
            opacity: daylight.toFixed(2),
            "pointer-events": "none",
          })
        );
      }

      // Warm amber pools around lamps, workstations & wall sconces (brighter at night!)
      const lampIntensity = daylight < 0.35 ? 1.0 : 0.68;
      [
        IsoMath.gridToScreen(0, 1.0),
        IsoMath.gridToScreen(0, 5.5),
        IsoMath.gridToScreen(4.8, 0),
        IsoMath.gridToScreen(8.2, 0),
      ].forEach((sp) => {
        lighting.appendChild(
          el("circle", {
            cx: sp.x,
            cy: sp.y - 84,
            r: daylight < 0.35 ? 54 : 42,
            fill: "url(#glow-amber)",
            opacity: lampIntensity.toFixed(2),
            "pointer-events": "none",
          })
        );
      });

      for (const ent of GameState.entities) {
        if ((ent.typeId === "dec_lamp" && ent.powered) || (ent.typeId === "furn_desk" && ent.powered)) {
          const p = IsoMath.tileCenter(ent.gx, ent.gy);
          lighting.appendChild(
            el("ellipse", {
              cx: p.x,
              cy: p.y - 12,
              rx: ent.typeId === "dec_lamp" ? (daylight < 0.35 ? 105 : 85) : 70,
              ry: ent.typeId === "dec_lamp" ? (daylight < 0.35 ? 56 : 45) : 38,
              fill: "url(#glow-amber)",
              opacity: lampIntensity.toFixed(2),
              "pointer-events": "none",
            })
          );
        }
      }
    },
  };

  V.WorldRenderer = WorldRenderer;
})(window.Verdant);
