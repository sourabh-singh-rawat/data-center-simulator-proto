/* ==========================================================================
   VERDANT RACK — InputController & Application Entry Point
   Modules loaded via js/:
   - js/config.js      (Config, Palette, Currencies, Equipment & Contract Catalogs)
   - js/iso.js         (2:1 Isometric Math & SVG SpriteRenderer)
   - js/simulation.js  (GameState, Adjacency, ThermalSystem, Contracts, Placement)
   - js/renderer.js    (WorldRenderer, Floor, Thermal Heatmap, Entities, Lighting)
   - js/ui.js          (UIManager: HUD, Build Menu, Inspector, Contracts)
   ========================================================================== */
(function (V) {
  "use strict";
  const {
    CONFIG,
    IsoMath,
    GameState,
    SetupSystem,
    PowerSystem,
    BankSystem,
    SimulationEngine,
    PlacementSystem,
    WorldRenderer,
    UIManager,
  } = V;

  /* ------------------------------------------------------------------------
     10. InputController (World Clicks, Hover, Pan/Zoom, Keyboard Shortcuts)
     ------------------------------------------------------------------------ */
  const InputController = {
    svg: null,
    cameraGroup: null,
    isPanning: false,
    isWiring: false,
    lastWireTile: null,
    didDrag: false,
    panStart: { x: 0, y: 0, camX: 0, camY: 0 },

    init() {
      this.svg = document.getElementById("iso-world");
      this.cameraGroup = document.getElementById("world-camera");

      this.bindWorldEvents();
      this.bindUIButtons();
      this.bindKeyboard();
      this.applyCamera();
    },

    clientToWorld(clientX, clientY) {
      const pt = this.svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const ctm = this.cameraGroup.getScreenCTM();
      if (!ctm) return { x: 0, y: 0 };
      const res = pt.matrixTransform(ctm.inverse());
      return { x: res.x, y: res.y };
    },

    applyCamera() {
      const { x, y, zoom } = GameState.camera;
      this.cameraGroup.setAttribute("transform", `translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${zoom.toFixed(3)})`);
    },

    bindWorldEvents() {
      const viewport = document.getElementById("iso-viewport");

      viewport.addEventListener("pointerdown", (e) => {
        const targetEl = e.target instanceof Element ? e.target : null;
        if (targetEl && targetEl.closest(".side-panel, .bottom-toolbar, .top-hud, button")) return;

        // Wire mode: left-click/drag draws wire; right-click snips wire
        if (GameState.tool === "wire") {
          const w = this.clientToWorld(e.clientX, e.clientY);
          const tile = IsoMath.screenToGrid(w.x, w.y);
          if (e.button === 0) {
            this.isWiring = true;
            this.lastWireTile = tile;
            this.paintWireSegment(tile, tile);
            return;
          }
          if (e.button === 2) {
            PowerSystem.removeWire(tile.gx, tile.gy);
            return;
          }
        }

        if (e.button === 1 || e.button === 2 || e.button === 0) {
          this.isPanning = true;
          this.didDrag = false;
          this.panStart = {
            x: e.clientX,
            y: e.clientY,
            camX: GameState.camera.x,
            camY: GameState.camera.y,
          };
        }
      });

      window.addEventListener("pointermove", (e) => {
        if (this.isWiring && GameState.tool === "wire") {
          const w = this.clientToWorld(e.clientX, e.clientY);
          const tile = IsoMath.screenToGrid(w.x, w.y);
          GameState.hoverTile = tile;
          if (!this.lastWireTile || this.lastWireTile.gx !== tile.gx || this.lastWireTile.gy !== tile.gy) {
            this.paintWireSegment(this.lastWireTile || tile, tile);
            this.lastWireTile = tile;
          }
          WorldRenderer.renderGhost();
          return;
        }

        if (this.isPanning) {
          const dx = e.clientX - this.panStart.x;
          const dy = e.clientY - this.panStart.y;
          if (Math.hypot(dx, dy) > 5) {
            this.didDrag = true;
            // Convert screen pixel delta into SVG viewBox delta
            const rect = this.svg.getBoundingClientRect();
            const scale = CONFIG.BASE_VIEWBOX.w / Math.max(1, rect.width);
            GameState.camera.x = Math.max(-420, Math.min(420, this.panStart.camX + dx * scale));
            GameState.camera.y = Math.max(-300, Math.min(300, this.panStart.camY + dy * scale));
            this.applyCamera();
          }
        }

        // Update hover tile in build or wire mode
        if (GameState.tool === "build" || GameState.tool === "wire") {
          const w = this.clientToWorld(e.clientX, e.clientY);
          const tile = IsoMath.screenToGrid(w.x, w.y);
          if (
            !GameState.hoverTile ||
            GameState.hoverTile.gx !== tile.gx ||
            GameState.hoverTile.gy !== tile.gy
          ) {
            GameState.hoverTile = tile;
            WorldRenderer.renderGhost();
          }
        }
      });

      window.addEventListener("pointerup", (e) => {
        if (this.isWiring) {
          this.isWiring = false;
          this.lastWireTile = null;
          return;
        }
        if (!this.isPanning) return;
        const wasDrag = this.didDrag;
        this.isPanning = false;
        if (wasDrag || e.button !== 0) return;

        // Ignore clicks on UI overlays inside viewport
        const targetEl = e.target instanceof Element ? e.target : null;
        if (targetEl && targetEl.closest(".side-panel, .bottom-toolbar, .top-hud, button")) return;

        this.handleWorldClick(e);
      });

      viewport.addEventListener("contextmenu", (e) => e.preventDefault());

      viewport.addEventListener(
        "wheel",
        (e) => {
          e.preventDefault();
          const factor = e.deltaY < 0 ? 1.08 : 0.92;
          GameState.camera.zoom = Math.max(0.68, Math.min(1.55, GameState.camera.zoom * factor));
          this.applyCamera();
        },
        { passive: false }
      );
    },

    paintWireSegment(fromTile, toTile) {
      let cx = fromTile.gx;
      let cy = fromTile.gy;
      const tx = toTile.gx;
      const ty = toTile.gy;
      let changed = false;

      // Orthogonal Manhattan stepping so fast diagonal drags stay electrically connected
      if (PowerSystem.placeWire(cx, cy, GameState.wireType, false)) changed = true;
      let guard = 0;
      while ((cx !== tx || cy !== ty) && guard++ < 25) {
        if (Math.abs(tx - cx) >= Math.abs(ty - cy) && cx !== tx) {
          cx += Math.sign(tx - cx);
        } else if (cy !== ty) {
          cy += Math.sign(ty - cy);
        }
        if (PowerSystem.placeWire(cx, cy, GameState.wireType, true)) changed = true;
      }

      if (changed) {
        SimulationEngine.recomputeMetrics(0);
        WorldRenderer.renderCables();
        WorldRenderer.renderEntities();
        WorldRenderer.renderAirflow();
        WorldRenderer.renderLighting();
        UIManager.updateAll();
      }
    },

    handleWorldClick(e) {
      const targetEl = e.target instanceof Element ? e.target : null;
      const entityEl = targetEl ? targetEl.closest(".iso-entity") : null;

      if (GameState.tool === "demolish") {
        if (entityEl) {
          PlacementSystem.demolish(entityEl.dataset.entityId);
        } else {
          const w = this.clientToWorld(e.clientX, e.clientY);
          const { gx, gy } = IsoMath.screenToGrid(w.x, w.y);
          PowerSystem.removeWire(gx, gy);
        }
        return;
      }

      if (GameState.tool === "build") {
        const w = this.clientToWorld(e.clientX, e.clientY);
        const { gx, gy } = IsoMath.screenToGrid(w.x, w.y);
        PlacementSystem.place(GameState.buildTypeId, gx, gy, GameState.previewRot);
        return;
      }

      // Select mode
      if (entityEl) {
        GameState.selectedId = entityEl.dataset.entityId;
        GameState.contractsOpen = false;
        GameState.bankOpen = false;
        GameState.ledgerOpen = false;
      } else {
        // Also check if user clicked a tile occupied by an entity
        const w = this.clientToWorld(e.clientX, e.clientY);
        const { gx, gy } = IsoMath.screenToGrid(w.x, w.y);
        const ent = PlacementSystem.getEntityAt(gx, gy);
        GameState.selectedId = ent ? ent.id : null;
        if (ent) {
          GameState.contractsOpen = false;
          GameState.bankOpen = false;
          GameState.ledgerOpen = false;
        }
      }
      WorldRenderer.renderEntities();
      WorldRenderer.renderAdjacency();
      UIManager.updateHUD();
      UIManager.renderInspector();
      UIManager.renderContractsPanel();
      UIManager.renderBankPanel();
      UIManager.renderLedgerPanel();
    },

    toggleThermal() {
      GameState.showThermal = !GameState.showThermal;
      UIManager.updateThermalUI();
      WorldRenderer.renderThermalOverlay();
    },

    togglePowerOverlay() {
      GameState.showPowerOverlay = !GameState.showPowerOverlay;
      UIManager.updatePowerUI();
      WorldRenderer.renderCables();
    },

    setTool(toolName) {
      GameState.tool = toolName;
      if (toolName !== "build" && toolName !== "wire") {
        GameState.hoverTile = null;
      }
      WorldRenderer.renderGridOverlay();
      WorldRenderer.renderCables();
      WorldRenderer.renderGhost();
      WorldRenderer.renderAdjacency();
      UIManager.updateAll();
    },

    bindUIButtons() {
      document.getElementById("tool-select").addEventListener("click", () => this.setTool("select"));
      document.getElementById("tool-build").addEventListener("click", () => {
        if (GameState.buildCollapsed) {
          GameState.buildCollapsed = false;
          UIManager.els.buildMenu.classList.remove("collapsed");
          UIManager.els.btnExpandBuild.classList.add("hidden");
        }
        this.setTool("build");
      });
      document.getElementById("tool-wire").addEventListener("click", () => this.setTool("wire"));
      document.getElementById("tool-demolish").addEventListener("click", () => this.setTool("demolish"));
      document.getElementById("tool-rotate").addEventListener("click", () => PlacementSystem.rotateSelectedOrPreview());

      document.getElementById("btn-play-pause").addEventListener("click", () => {
        GameState.paused = !GameState.paused;
        UIManager.updateToolbar();
      });

      document.querySelectorAll(".speed-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          GameState.speed = Number(btn.dataset.speed);
          if (GameState.paused) GameState.paused = false;
          UIManager.updateToolbar();
        });
      });

      document.getElementById("btn-toggle-airflow").addEventListener("click", (e) => {
        GameState.showAirflow = !GameState.showAirflow;
        e.currentTarget.classList.toggle("active", GameState.showAirflow);
        WorldRenderer.renderAirflow();
      });

      document.getElementById("btn-toggle-thermal").addEventListener("click", () => this.toggleThermal());
      document.getElementById("btn-heatmap-pill").addEventListener("click", () => this.toggleThermal());
      document.getElementById("btn-power-pill").addEventListener("click", () => this.togglePowerOverlay());

      document.getElementById("btn-toggle-grid").addEventListener("click", (e) => {
        GameState.showGrid = !GameState.showGrid;
        e.currentTarget.classList.toggle("active", GameState.showGrid);
        WorldRenderer.renderGridOverlay();
      });

      document.getElementById("btn-recenter").addEventListener("click", () => {
        GameState.camera = { x: 0, y: 0, zoom: 1 };
        this.applyCamera();
      });

      document.getElementById("btn-collapse-build").addEventListener("click", () => {
        GameState.buildCollapsed = true;
        UIManager.els.buildMenu.classList.add("collapsed");
        UIManager.els.btnExpandBuild.classList.remove("hidden");
      });

      document.getElementById("btn-expand-build").addEventListener("click", () => {
        GameState.buildCollapsed = false;
        UIManager.els.buildMenu.classList.remove("collapsed");
        UIManager.els.btnExpandBuild.classList.add("hidden");
      });

      document.getElementById("btn-close-inspector").addEventListener("click", () => {
        GameState.selectedId = null;
        WorldRenderer.renderEntities();
        WorldRenderer.renderAdjacency();
        UIManager.renderInspector();
      });

      document.getElementById("btn-contracts").addEventListener("click", (e) => {
        e.stopPropagation();
        this.toggleContracts();
      });

      document.getElementById("btn-close-contracts").addEventListener("click", (e) => {
        e.stopPropagation();
        this.toggleContracts(false);
      });

      document.getElementById("btn-bank-pill").addEventListener("click", (e) => {
        e.stopPropagation();
        this.toggleBank();
      });

      document.getElementById("btn-close-bank").addEventListener("click", (e) => {
        e.stopPropagation();
        this.toggleBank(false);
      });

      document.getElementById("btn-ledger-pill").addEventListener("click", (e) => {
        e.stopPropagation();
        this.toggleLedger();
      });

      document.getElementById("btn-close-ledger").addEventListener("click", (e) => {
        e.stopPropagation();
        this.toggleLedger(false);
      });

      document.getElementById("hud-money-pill").addEventListener("click", (e) => {
        if (e.target.closest("select")) return;
        this.toggleLedger();
      });

      document.getElementById("hud-harmony-pill").addEventListener("click", (e) => {
        e.stopPropagation();
        this.toggleHarmony();
      });

      document.getElementById("sanctuary-status").addEventListener("click", (e) => {
        e.stopPropagation();
        this.toggleHarmony();
      });

      document.getElementById("btn-close-harmony").addEventListener("click", (e) => {
        e.stopPropagation();
        this.toggleHarmony(false);
      });

      document.getElementById("hud-power-pill").addEventListener("click", (e) => {
        e.stopPropagation();
        this.togglePowerPanel();
      });

      document.getElementById("btn-close-power").addEventListener("click", (e) => {
        e.stopPropagation();
        this.togglePowerPanel(false);
      });

      document.getElementById("btn-restart-game").addEventListener("click", () => {
        BankSystem.resetSanctuary();
      });

      document.getElementById("btn-setup-arrange").addEventListener("click", () => {
        SetupSystem.commitSetup(false);
      });

      document.getElementById("btn-setup-start").addEventListener("click", () => {
        SetupSystem.commitSetup(true);
      });

      document.getElementById("btn-start-round").addEventListener("click", () => {
        SetupSystem.startRound();
      });

      document.getElementById("btn-reopen-setup").addEventListener("click", () => {
        SetupSystem.openSetup();
      });
    },

    toggleContracts(forceState) {
      GameState.contractsOpen = typeof forceState === "boolean" ? forceState : !GameState.contractsOpen;
      if (GameState.contractsOpen) {
        GameState.bankOpen = false;
        GameState.ledgerOpen = false;
        GameState.harmonyOpen = false;
        GameState.powerOpen = false;
      }
      UIManager.updateHUD();
      UIManager.renderInspector();
      UIManager.renderContractsPanel();
      UIManager.renderBankPanel();
      UIManager.renderLedgerPanel();
      UIManager.renderHarmonyPanel();
      UIManager.renderPowerPanel();
    },

    toggleBank(forceState) {
      GameState.bankOpen = typeof forceState === "boolean" ? forceState : !GameState.bankOpen;
      if (GameState.bankOpen) {
        GameState.contractsOpen = false;
        GameState.ledgerOpen = false;
        GameState.harmonyOpen = false;
        GameState.powerOpen = false;
      }
      UIManager.updateHUD();
      UIManager.renderInspector();
      UIManager.renderContractsPanel();
      UIManager.renderBankPanel();
      UIManager.renderLedgerPanel();
      UIManager.renderHarmonyPanel();
      UIManager.renderPowerPanel();
    },

    toggleLedger(forceState) {
      GameState.ledgerOpen = typeof forceState === "boolean" ? forceState : !GameState.ledgerOpen;
      if (GameState.ledgerOpen) {
        GameState.contractsOpen = false;
        GameState.bankOpen = false;
        GameState.harmonyOpen = false;
        GameState.powerOpen = false;
      }
      UIManager.updateHUD();
      UIManager.renderInspector();
      UIManager.renderContractsPanel();
      UIManager.renderBankPanel();
      UIManager.renderLedgerPanel();
      UIManager.renderHarmonyPanel();
      UIManager.renderPowerPanel();
    },

    toggleHarmony(forceState) {
      GameState.harmonyOpen = typeof forceState === "boolean" ? forceState : !GameState.harmonyOpen;
      if (GameState.harmonyOpen) {
        GameState.contractsOpen = false;
        GameState.bankOpen = false;
        GameState.ledgerOpen = false;
        GameState.powerOpen = false;
      }
      UIManager.updateHUD();
      UIManager.renderInspector();
      UIManager.renderContractsPanel();
      UIManager.renderBankPanel();
      UIManager.renderLedgerPanel();
      UIManager.renderHarmonyPanel();
      UIManager.renderPowerPanel();
    },

    togglePowerPanel(forceState) {
      GameState.powerOpen = typeof forceState === "boolean" ? forceState : !GameState.powerOpen;
      if (GameState.powerOpen) {
        GameState.contractsOpen = false;
        GameState.bankOpen = false;
        GameState.ledgerOpen = false;
        GameState.harmonyOpen = false;
      }
      UIManager.updateHUD();
      UIManager.renderInspector();
      UIManager.renderContractsPanel();
      UIManager.renderBankPanel();
      UIManager.renderLedgerPanel();
      UIManager.renderHarmonyPanel();
      UIManager.renderPowerPanel();
    },

    bindKeyboard() {
      window.addEventListener("keydown", (e) => {
        if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
        const key = e.key.toLowerCase();

        if (key === "1") this.setTool("select");
        else if (key === "2") this.setTool("build");
        else if (key === "w") this.setTool("wire");
        else if (key === "p") this.togglePowerOverlay();
        else if (key === "x") this.setTool("demolish");
        else if (key === "r") PlacementSystem.rotateSelectedOrPreview();
        else if (key === "t") {
          this.toggleThermal();
        }
        else if (key === "c") {
          this.toggleContracts();
        } else if (key === "l") {
          this.toggleBank();
        } else if (key === "m") {
          this.toggleLedger();
        } else if (key === "h") {
          this.toggleHarmony();
        } else if (key === "e") {
          this.togglePowerPanel();
        } else if (key === " ") {
          e.preventDefault();
          if (GameState.roundPhase === "setup") {
            if (!GameState.setupOpen) SetupSystem.startRound();
            return;
          }
          GameState.paused = !GameState.paused;
          UIManager.updateToolbar();
        } else if (key === "b") {
          GameState.buildCollapsed = !GameState.buildCollapsed;
          UIManager.els.buildMenu.classList.toggle("collapsed", GameState.buildCollapsed);
          UIManager.els.btnExpandBuild.classList.toggle("hidden", !GameState.buildCollapsed);
        } else if (key === "escape") {
          if (GameState.contractsOpen) {
            this.toggleContracts(false);
          } else if (GameState.bankOpen) {
            this.toggleBank(false);
          } else if (GameState.ledgerOpen) {
            this.toggleLedger(false);
          } else if (GameState.harmonyOpen) {
            this.toggleHarmony(false);
          } else if (GameState.powerOpen) {
            this.togglePowerPanel(false);
          } else if (GameState.tool !== "select") {
            this.setTool("select");
          } else if (GameState.selectedId) {
            GameState.selectedId = null;
            WorldRenderer.renderEntities();
            WorldRenderer.renderAdjacency();
            UIManager.renderInspector();
          }
        }
      });
    },
  };

  /* ------------------------------------------------------------------------
     BOOT & SIMULATION LOOP
     ------------------------------------------------------------------------ */
  function boot() {
    SimulationEngine.recomputeMetrics(0);
    WorldRenderer.init();
    UIManager.init();
    InputController.init();

    // Main simulation ticker
    let uiRefreshCounter = 0;
    setInterval(() => {
      if (GameState.paused) return;
      SimulationEngine.step(CONFIG.HOURS_PER_TICK);
      uiRefreshCounter++;
      UIManager.updateHUD();
      if (uiRefreshCounter % 2 === 0) {
        UIManager.updateInspectorTelemetry();
        UIManager.updateContractsLive();
        if (GameState.ledgerOpen) UIManager.renderLedgerPanel();
        if (GameState.harmonyOpen) UIManager.renderHarmonyPanel();
        if (GameState.powerOpen) UIManager.renderPowerPanel();
        UIManager.updateBuildAffordability();
        if (GameState.showThermal) WorldRenderer.renderThermalOverlay();
        WorldRenderer.renderLighting();
      }
    }, CONFIG.TICK_MS);
  }

  document.addEventListener("DOMContentLoaded", boot);

  V.InputController = InputController;
})(window.Verdant);
