/* ==========================================================================
   VERDANT RACK — HUD, Currency, Build Menu, Inspector & Contracts UI
   ========================================================================== */
(function (V) {
  "use strict";
  const {
    CONFIG,
    PALETTE,
    CURRENCIES,
    CATEGORIES,
    EQUIPMENT_CATALOG,
    LOAN_OPTIONS,
    SETUP_CATALOG,
    SETUP_PRESETS,
    WIRE_TYPES,
    PLANT_TOPPER_TYPES,
    getRackPlantCombo,
    formatMoney,
    el,
    SpriteRenderer,
    GameState,
    LedgerSystem,
    SetupSystem,
    RatingSystem,
    ContractSystem,
    BankSystem,
    PlacementSystem,
    WorldRenderer,
  } = V;

  /* ------------------------------------------------------------------------
     9. UIManager & InputController
     ------------------------------------------------------------------------ */
  const UIManager = {
    els: {},

    init() {
      this.els = {
        money: document.getElementById("hud-money"),
        currencySelect: document.getElementById("currency-select"),
        btnBankPill: document.getElementById("btn-bank-pill"),
        hudLoan: document.getElementById("hud-loan"),
        hudLoanDue: document.getElementById("hud-loan-due"),
        bankPanel: document.getElementById("bank-panel"),
        bankContent: document.getElementById("bank-content"),
        gameoverOverlay: document.getElementById("gameover-overlay"),
        gameoverBadge: document.getElementById("gameover-badge"),
        gameoverTitle: document.getElementById("gameover-title"),
        gameoverReason: document.getElementById("gameover-reason"),
        gameoverStats: document.getElementById("gameover-stats"),
        setupOverlay: document.getElementById("setup-overlay"),
        setupLoans: document.getElementById("setup-loans"),
        setupPresets: document.getElementById("setup-presets"),
        setupGrid: document.getElementById("setup-grid"),
        setupSummary: document.getElementById("setup-summary"),
        btnReopenSetup: document.getElementById("btn-reopen-setup"),
        btnStartRound: document.getElementById("btn-start-round"),
        revenue: document.getElementById("hud-revenue"),
        electricity: document.getElementById("hud-electricity"),
        power: document.getElementById("hud-power"),
        powerBar: document.getElementById("hud-power-bar"),
        powerPill: document.getElementById("hud-power-pill"),
        temp: document.getElementById("hud-temp"),
        tempPill: document.getElementById("hud-temp-pill"),
        harmony: document.getElementById("hud-harmony"),
        harmonyBar: document.getElementById("hud-harmony-bar"),
        harmonyPill: document.getElementById("hud-harmony-pill"),
        rating: document.getElementById("hud-rating"),
        ratingLabel: document.getElementById("hud-rating-label"),
        ratingPill: document.getElementById("hud-rating-pill"),
        btnContracts: document.getElementById("btn-contracts"),
        contractsCount: document.getElementById("hud-contracts-count"),
        contractsPanel: document.getElementById("contracts-panel"),
        contractsContent: document.getElementById("contracts-content"),
        day: document.getElementById("hud-day"),
        seasonOutdoor: document.getElementById("hud-season-outdoor"),
        timeIcon: document.getElementById("hud-time-icon"),
        buildMenu: document.getElementById("build-menu"),
        btnExpandBuild: document.getElementById("btn-expand-build"),
        buildTabs: document.getElementById("build-tabs"),
        buildList: document.getElementById("build-list"),
        inspectorPanel: document.getElementById("inspector-panel"),
        inspectorContent: document.getElementById("inspector-content"),
        modeBadge: document.getElementById("mode-badge"),
        modeHint: document.getElementById("mode-hint"),
        sanctuaryStatus: document.getElementById("sanctuary-status"),
        sanctuaryText: document.getElementById("sanctuary-status-text"),
        viewport: document.getElementById("iso-viewport"),
        toastContainer: document.getElementById("toast-container"),
        btnPlayPause: document.getElementById("btn-play-pause"),
        iconPause: document.getElementById("icon-pause"),
        iconPlay: document.getElementById("icon-play"),
        labelPlayPause: document.getElementById("label-play-pause"),
        btnHeatmapPill: document.getElementById("btn-heatmap-pill"),
        btnPowerPill: document.getElementById("btn-power-pill"),
        btnLedgerPill: document.getElementById("btn-ledger-pill"),
        ledgerPanel: document.getElementById("ledger-panel"),
        ledgerContent: document.getElementById("ledger-content"),
        btnToggleThermal: document.getElementById("btn-toggle-thermal"),
        heatmapLegend: document.getElementById("heatmap-legend"),
        legendRange: document.getElementById("legend-range"),
        powerLegend: document.getElementById("power-legend"),
        powerLegendSummary: document.getElementById("power-legend-summary"),
      };

      this.initCurrencySelector();
      this.renderBuildTabs();
      this.renderBuildList();
      this.updateAll();
    },

    initCurrencySelector() {
      const sel = this.els.currencySelect;
      if (!sel) return;
      sel.innerHTML = "";
      Object.values(CURRENCIES).forEach((cur) => {
        const opt = document.createElement("option");
        opt.value = cur.code;
        opt.textContent = `${cur.code} ${cur.symbol}`;
        sel.appendChild(opt);
      });
      sel.value = GameState.currency;
      sel.addEventListener("change", () => {
        GameState.currency = sel.value;
        try {
          localStorage.setItem("verdant_currency", GameState.currency);
        } catch {}
        this.renderBuildList();
        this.renderSetupModal();
        this.updateAll();
        this.toast(`Currency switched to ${CURRENCIES[GameState.currency].label}`);
      });
    },

    toast(message, type = "info") {
      const node = document.createElement("div");
      node.className = `toast ${type}`;
      node.textContent = message;
      this.els.toastContainer.appendChild(node);
      setTimeout(() => node.remove(), 2700);
    },

    updateAll() {
      this.updateHUD();
      this.updateToolbar();
      this.renderInspector();
      this.renderContractsPanel();
      this.renderBankPanel();
      this.renderLedgerPanel();
      this.renderSetupModal();
      this.renderGameOver();
      this.updateBuildAffordability();
    },

    updateHUD() {
      this.els.money.textContent = formatMoney(GameState.money);
      this.els.revenue.textContent = `${formatMoney(GameState.monthlyRevenue, true)}/mo`;
      this.els.electricity.textContent = `-${formatMoney(GameState.monthlyElectricity)}/mo`;

      const draw = GameState.totalPowerDraw.toFixed(1);
      const cap = GameState.totalPowerCapacity.toFixed(1);
      this.els.power.textContent = `${draw} / ${cap} kW`;
      const pct = GameState.totalPowerCapacity > 0
        ? Math.min(100, (GameState.totalPowerDraw / GameState.totalPowerCapacity) * 100)
        : 100;
      this.els.powerBar.style.width = `${pct.toFixed(0)}%`;
      this.els.powerPill.classList.remove("warn", "danger");
      if (GameState.totalPowerDraw > GameState.totalPowerCapacity) {
        this.els.powerPill.classList.add("danger");
        this.els.powerBar.style.background = PALETTE.danger;
      } else if (pct > 82) {
        this.els.powerPill.classList.add("warn");
        this.els.powerBar.style.background = PALETTE.amber;
      } else {
        this.els.powerBar.style.background = PALETTE.tealLight;
      }

      const t = GameState.roomTemp;
      const peak = GameState.maxServerTemp;
      this.els.temp.textContent = `${t.toFixed(1)}°C`;
      this.els.tempPill.title = `Room Avg: ${t.toFixed(1)}°C · Peak Server: ${peak.toFixed(1)}°C`;
      this.els.tempPill.classList.remove("warn", "danger");
      this.els.sanctuaryStatus.classList.remove("warm", "hot");
      if (peak >= 30 || t >= 29) {
        this.els.tempPill.classList.add("danger");
        this.els.sanctuaryStatus.classList.add("hot");
        this.els.sanctuaryText.textContent = `Atmosphere: Hotspot ${peak.toFixed(1)}°C · Harmony ${GameState.harmony}/100`;
      } else if (peak >= 26.5 || t >= 25.5) {
        this.els.tempPill.classList.add("warn");
        this.els.sanctuaryStatus.classList.add("warm");
        this.els.sanctuaryText.textContent = `Atmosphere: Warm Zone (${peak.toFixed(1)}°C) · Harmony ${GameState.harmony}/100`;
      } else {
        this.els.sanctuaryText.textContent = `Atmosphere: ${GameState.harmonyLabel} · ${GameState.harmony}/100`;
      }

      // Harmony HUD pill
      this.els.harmony.textContent = `${GameState.harmony}/100`;
      this.els.harmonyBar.style.width = `${GameState.harmony}%`;
      this.els.harmonyPill.classList.remove("warn", "danger");
      this.els.harmony.classList.toggle("positive", GameState.harmony >= 75);
      if (GameState.harmony < 45) {
        this.els.harmonyPill.classList.add("danger");
        this.els.harmonyBar.style.background = PALETTE.danger;
      } else if (GameState.harmony < 65) {
        this.els.harmonyPill.classList.add("warn");
        this.els.harmonyBar.style.background = PALETTE.amber;
      } else {
        this.els.harmonyBar.style.background = PALETTE.sageLight;
      }

      // Bank Loan HUD pill
      if (this.els.hudLoan && this.els.hudLoanDue && this.els.btnBankPill) {
        this.els.btnBankPill.classList.toggle("active", GameState.bankOpen);
        this.els.btnBankPill.classList.remove("urgent");
        if (GameState.loanPrincipal <= 0) {
          this.els.hudLoanDue.textContent = "BANK · DEBT-FREE";
          this.els.hudLoan.textContent = formatMoney(0);
          this.els.hudLoan.classList.remove("expense");
          this.els.hudLoan.classList.add("positive");
        } else {
          this.els.hudLoan.classList.remove("positive");
          this.els.hudLoan.classList.add("expense");
          this.els.hudLoan.textContent = formatMoney(GameState.loanPrincipal);
          if (GameState.loanBillPaid) {
            this.els.hudLoanDue.textContent = `LOAN · PAID (D${GameState.loanNextDueDay})`;
          } else {
            this.els.hudLoanDue.textContent = `DUE DAY ${GameState.loanNextDueDay} · ${formatMoney(GameState.loanBillDue)}`;
            if (GameState.day >= GameState.loanNextDueDay - 1 && GameState.money < GameState.loanBillDue) {
              this.els.btnBankPill.classList.add("urgent");
            }
          }
        }
      }

      // Operator Rating HUD pill
      if (this.els.rating && this.els.ratingPill && this.els.ratingLabel) {
        const r = GameState.rating;
        const rLabel = RatingSystem.getLabel(r).toUpperCase();
        this.els.rating.textContent = `${r.toFixed(1)} ★`;
        this.els.ratingLabel.textContent = r <= 1.7 ? `RISK · ${rLabel}` : `RATING · ${rLabel}`;
        this.els.ratingPill.classList.remove("warn", "danger");
        this.els.rating.classList.toggle("positive", r >= 4.0);
        if (r <= 1.7) {
          this.els.ratingPill.classList.add("danger");
        } else if (r < 2.6) {
          this.els.ratingPill.classList.add("warn");
        }
      }

      // Contracts HUD pill
      this.els.contractsCount.textContent = `${GameState.activeContracts.length} / ${GameState.maxActiveContracts} Active`;
      this.els.btnContracts.classList.toggle("active", GameState.contractsOpen);

      const hh = String(Math.floor(GameState.hour)).padStart(2, "0");
      const mm = GameState.hour % 1 >= 0.5 ? "30" : "00";
      this.els.day.textContent = `Day ${GameState.day} · ${hh}:${mm}`;
      if (this.els.seasonOutdoor && GameState.season) {
        this.els.seasonOutdoor.textContent = `${GameState.season.name.toUpperCase()} · ${GameState.outdoorTemp.toFixed(1)}°C OUT`;
      }
      if (this.els.timeIcon) {
        const isNight = GameState.hour < 6 || GameState.hour >= 18.5;
        this.els.timeIcon.innerHTML = isNight
          ? `<svg viewBox="0 0 16 16" width="16" height="16"><path d="M10.5,2.2 A5.8,5.8 0 1,0 13.8,11.5 A4.6,4.6 0 1,1 10.5,2.2 Z" fill="#E6D9BD"/></svg>`
          : `<svg viewBox="0 0 16 16" width="16" height="16"><circle cx="8" cy="8" r="4" fill="#D9A65B"/><rect x="7" y="1" width="2" height="2" fill="#E6D9BD"/><rect x="7" y="13" width="2" height="2" fill="#E6D9BD"/><rect x="1" y="7" width="2" height="2" fill="#E6D9BD"/><rect x="13" y="7" width="2" height="2" fill="#E6D9BD"/></svg>`;
      }
      this.updateThermalUI();
      this.updatePowerUI();
      if (this.els.btnLedgerPill) this.els.btnLedgerPill.classList.toggle("active", GameState.ledgerOpen);
    },

    updatePowerUI() {
      const overlayOn = GameState.showPowerOverlay || GameState.tool === "wire";
      if (this.els.btnPowerPill) this.els.btnPowerPill.classList.toggle("active", GameState.showPowerOverlay);
      if (this.els.powerLegend) {
        // Keep legends from colliding if both Thermal & Power are open: Power takes priority while drawing wire
        const showPwrLegend = overlayOn && (!GameState.showThermal || GameState.tool === "wire");
        this.els.powerLegend.classList.toggle("hidden", !showPwrLegend);
        if (showPwrLegend && this.els.powerLegendSummary) {
          const n = GameState.circuits.length;
          const over = GameState.circuits.filter((c) => c.status === "overload").length;
          this.els.powerLegendSummary.textContent =
            over > 0 ? `${n} Circuit${n !== 1 ? "s" : ""} · ${over} Overload!` : `${n} Active Circuit${n !== 1 ? "s" : ""}`;
        }
      }
    },

    updateThermalUI() {
      const on = GameState.showThermal;
      if (this.els.btnHeatmapPill) this.els.btnHeatmapPill.classList.toggle("active", on);
      if (this.els.btnToggleThermal) this.els.btnToggleThermal.classList.toggle("active", on);
      if (this.els.heatmapLegend) {
        this.els.heatmapLegend.classList.toggle("hidden", !on);
        if (on && this.els.legendRange) {
          let minT = Infinity;
          let maxT = -Infinity;
          for (const row of GameState.tempGrid) {
            for (const val of row) {
              if (val < minT) minT = val;
              if (val > maxT) maxT = val;
            }
          }
          this.els.legendRange.textContent = `${minT.toFixed(1)}° – ${maxT.toFixed(1)}°C`;
        }
      }
    },

    updateToolbar() {
      document.querySelectorAll("[data-tool]").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.tool === GameState.tool);
      });

      this.els.viewport.classList.remove("mode-build", "mode-wire", "mode-demolish");
      this.els.modeBadge.classList.remove("build", "wire", "demolish");

      if (GameState.tool === "build") {
        this.els.viewport.classList.add("mode-build");
        this.els.modeBadge.classList.add("build");
        const def = EQUIPMENT_CATALOG[GameState.buildTypeId];
        this.els.modeBadge.textContent = "BUILD";
        this.els.modeHint.textContent = `Placing ${def.name} (${formatMoney(def.price)}) · Click floor · R to rotate · Esc to cancel`;
      } else if (GameState.tool === "wire") {
        this.els.viewport.classList.add("mode-wire");
        this.els.modeBadge.classList.add("wire");
        const wSpec = WIRE_TYPES[GameState.wireType];
        this.els.modeBadge.textContent = "WIRE";
        this.els.modeHint.textContent = `${wSpec.name} (${formatMoney(wSpec.price)}/tile · ${wSpec.maxLoadKw} kW max) · Click or drag · Right-click to snip`;
      } else if (GameState.tool === "demolish") {
        this.els.viewport.classList.add("mode-demolish");
        this.els.modeBadge.classList.add("demolish");
        this.els.modeBadge.textContent = "DEMOLISH";
        this.els.modeHint.textContent = "Click placed equipment or wires to remove · Esc to cancel";
      } else if (GameState.roundPhase === "setup") {
        this.els.modeBadge.textContent = "PREP";
        this.els.modeHint.textContent = "Pre-Round Prep · Arrange, wire & plan before clicking Start Round";
      } else {
        this.els.modeBadge.textContent = "SELECT";
        this.els.modeHint.textContent = "Click equipment to inspect · Drag to pan · Scroll to zoom";
      }

      const isPrep = GameState.roundPhase === "setup";
      if (this.els.btnStartRound) this.els.btnStartRound.classList.toggle("hidden", !isPrep);
      if (this.els.btnReopenSetup) this.els.btnReopenSetup.classList.toggle("hidden", !isPrep);
      if (this.els.btnPlayPause) this.els.btnPlayPause.classList.toggle("hidden", isPrep);

      document.body.classList.toggle("sim-paused", GameState.paused);
      this.els.btnPlayPause.classList.toggle("paused", GameState.paused);
      this.els.iconPause.classList.toggle("hidden", GameState.paused);
      this.els.iconPlay.classList.toggle("hidden", !GameState.paused);
      this.els.labelPlayPause.textContent = GameState.paused ? "Resume" : "Pause";

      document.querySelectorAll(".speed-btn").forEach((btn) => {
        btn.classList.toggle("active", Number(btn.dataset.speed) === GameState.speed);
      });
    },

    renderBuildTabs() {
      this.els.buildTabs.innerHTML = "";
      CATEGORIES.forEach((cat) => {
        const btn = document.createElement("button");
        btn.className = `build-tab ${GameState.activeCategory === cat.id ? "active" : ""}`;
        btn.textContent = cat.label;
        btn.addEventListener("click", () => {
          GameState.activeCategory = cat.id;
          this.renderBuildTabs();
          this.renderBuildList();
        });
        this.els.buildTabs.appendChild(btn);
      });
    },

    makeMiniPreviewSvg(spriteType) {
      const svg = el("svg", { viewBox: "-48 -68 96 92", width: 58, height: 58 });
      svg.appendChild(SpriteRenderer.render(spriteType, 0, { level: 1 }));
      return svg;
    },

    renderBuildList() {
      this.els.buildList.innerHTML = "";
      const items = Object.values(EQUIPMENT_CATALOG).filter(
        (d) => d.category === GameState.activeCategory && d.buildable !== false
      );

      items.forEach((def) => {
        const card = document.createElement("button");
        card.className = "build-card";
        card.dataset.typeId = def.id;
        if (def.isWireTool) {
          if (GameState.tool === "wire" && GameState.wireType === def.wireType) card.classList.add("active");
        } else if (GameState.tool === "build" && GameState.buildTypeId === def.id) {
          card.classList.add("active");
        }
        if (GameState.money < def.price) {
          card.classList.add("unaffordable");
        }

        const thumb = document.createElement("div");
        thumb.className = "build-thumb";
        thumb.appendChild(this.makeMiniPreviewSvg(def.spriteType));

        const meta = document.createElement("div");
        meta.className = "build-meta";

        const row = document.createElement("div");
        row.className = "build-name-row";
        row.innerHTML = `<span class="build-name">${def.name}</span><span class="build-price">${formatMoney(def.price)}</span>`;

        const desc = document.createElement("div");
        desc.className = "build-desc";
        desc.textContent = def.description;

        const chips = document.createElement("div");
        chips.className = "build-chips";
        if (def.maxCircuitKw) chips.innerHTML += `<span class="stat-chip warm">${def.maxCircuitKw.toFixed(0)} kW Max</span>`;
        if (def.id === "rack_blade") chips.innerHTML += `<span class="stat-chip good">Compute Rack</span>`;
        else if (def.id === "rack_storage") chips.innerHTML += `<span class="stat-chip good">Storage Rack</span>`;
        else if (def.id === "rack_ai") chips.innerHTML += `<span class="stat-chip good">Tensor + Compute</span>`;
        if (def.powerCapacity) chips.innerHTML += `<span class="stat-chip warm">+${def.powerCapacity} kW Cap</span>`;
        if (def.coolingCapacity) chips.innerHTML += `<span class="stat-chip cool">-${def.coolingCapacity} Heat</span>`;
        if (def.synergyBonus) chips.innerHTML += `<span class="stat-chip good">+${Math.round(def.synergyBonus * 100)}% Rev</span>`;
        if (def.powerDraw) chips.innerHTML += `<span class="stat-chip">${def.powerDraw} kW</span>`;

        meta.append(row, desc, chips);
        card.append(thumb, meta);

        card.addEventListener("click", () => {
          if (def.isWireTool) {
            GameState.wireType = def.wireType;
            GameState.tool = "wire";
            GameState.selectedId = null;
          } else {
            GameState.buildTypeId = def.id;
            GameState.tool = "build";
            GameState.selectedId = null;
          }
          this.renderBuildList();
          WorldRenderer.renderGridOverlay();
          WorldRenderer.renderCables();
          WorldRenderer.renderEntities();
          WorldRenderer.renderGhost();
          WorldRenderer.renderAdjacency();
          this.updateAll();
        });

        this.els.buildList.appendChild(card);
      });
    },

    updateBuildAffordability() {
      this.els.buildList.querySelectorAll(".build-card").forEach((card) => {
        const def = EQUIPMENT_CATALOG[card.dataset.typeId];
        const isActive = def.isWireTool
          ? GameState.tool === "wire" && GameState.wireType === def.wireType
          : GameState.tool === "build" && GameState.buildTypeId === def.id;
        card.classList.toggle("active", isActive);
        card.classList.toggle("unaffordable", GameState.money < def.price);
      });
    },

    renderInspector() {
      const ent = GameState.selectedId ? PlacementSystem.getEntityById(GameState.selectedId) : null;
      if (!ent || GameState.contractsOpen || GameState.bankOpen || GameState.ledgerOpen) {
        this.els.inspectorPanel.classList.add("hidden");
        this.els.inspectorContent.innerHTML = "";
        return;
      }

      this.els.inspectorPanel.classList.remove("hidden");
      const def = EQUIPMENT_CATALOG[ent.typeId];
      const isServer = def.category === "servers";
      const upgradeCost = Math.round(def.upgradeBaseCost * ent.level);
      const maintCost = Math.max(25, Math.round((100 - ent.maintenance) * 2.5));
      const maintColor = ent.maintenance > 70 ? "" : ent.maintenance > 45 ? "amber" : "danger";
      const rotDegrees = ent.rot * 90;

      const root = this.els.inspectorContent;
      root.innerHTML = "";

      // Hero card
      const hero = document.createElement("div");
      hero.className = "inspector-hero";
      const thumb = document.createElement("div");
      thumb.className = "inspector-thumb";
      const svg = el("svg", { viewBox: "-48 -84 96 108", width: 62, height: 62 });
      svg.appendChild(SpriteRenderer.render(def.spriteType, ent.rot, { level: ent.level, topPlant: ent.topPlant || null }));
      thumb.appendChild(svg);

      const titleBlock = document.createElement("div");
      titleBlock.className = "inspector-title-block";
      titleBlock.innerHTML = `
        <div class="inspector-name">${def.name}</div>
        <div class="inspector-badges">
          <span class="level-badge">Level ${ent.level} / ${CONFIG.MAX_LEVEL}</span>
          <span class="cat-badge">${def.category.toUpperCase()}</span>
        </div>
      `;
      hero.append(thumb, titleBlock);
      root.appendChild(hero);

      // Server Utilization & Telemetry
      if (isServer) {
        const cpu = Math.round(ent.cpuUtil);
        const mem = Math.round(ent.memUtil);
        const comboBonus = ent.combo ? ent.combo.computeBonus : 0;
        const totalYieldPct = Math.round(((GameState.networkSynergy - 1) + comboBonus + (ent.adjRevBonus || 0)) * 100);

        const sec = document.createElement("div");
        sec.className = "inspector-section";
        sec.innerHTML = `
          <span class="section-label">COMPUTE TELEMETRY</span>
          <div class="metric-row">
            <div class="metric-head"><span class="metric-name">CPU Utilization</span><span class="metric-val" data-field="cpu-val">${cpu}%</span></div>
            <div class="progress-track"><div class="progress-fill ${cpu > 85 ? "amber" : ""}" data-field="cpu-bar" style="width:${cpu}%"></div></div>
          </div>
          <div class="metric-row">
            <div class="metric-head"><span class="metric-name">Memory Utilization</span><span class="metric-val" data-field="mem-val">${mem}%</span></div>
            <div class="progress-track"><div class="progress-fill teal" data-field="mem-bar" style="width:${mem}%"></div></div>
          </div>
          <div class="kv-grid">
            <div class="kv-box">
              <span class="kv-label">POWER DRAW</span>
              <span class="kv-val" data-field="pwr-val">${ent.powerDraw.toFixed(2)} kW</span>
            </div>
            <div class="kv-box">
              <span class="kv-label">CHASSIS / ZONE</span>
              <span class="kv-val" data-field="temp-val">${ent.localTemp.toFixed(1)}° / ${(ent.zoneTemp ?? GameState.roomTemp).toFixed(1)}°</span>
            </div>
            <div class="kv-box">
              <span class="kv-label">CLIENT BOOST</span>
              <span class="kv-val" data-field="rev-val">+${totalYieldPct}%</span>
            </div>
            <div class="kv-box">
              <span class="kv-label">ORIENTATION</span>
              <span class="kv-val">${rotDegrees}°</span>
            </div>
          </div>
        `;
        root.appendChild(sec);

        // Rooftop Plant Combo Section
        const comboSec = document.createElement("div");
        comboSec.className = "inspector-section";
        const activeCombo = getRackPlantCombo(ent.typeId, ent.topPlant);
        comboSec.innerHTML = `<span class="section-label">ROOFTOP PLANT COMBO</span>`;
        if (activeCombo) {
          const badge = document.createElement("div");
          badge.className = "adj-item good";
          badge.innerHTML = `<span><strong>${activeCombo.name}</strong></span><span>${activeCombo.summary}</span>`;
          comboSec.appendChild(badge);
        } else {
          const hint = document.createElement("div");
          hint.className = "contract-status-txt";
          hint.textContent = "Mount a plant on top of this rack to unlock unique thermal & compute combos:";
          comboSec.appendChild(hint);
        }

        const tGrid = document.createElement("div");
        tGrid.className = "topper-grid";
        const shortNames = {
          dec_monstera: "Monstera",
          dec_fiddle: "Fig Tree",
          dec_snake: "Snake",
          dec_terrarium: "Terrarium",
        };
        PLANT_TOPPER_TYPES.forEach((pId) => {
          const pDef = EQUIPMENT_CATALOG[pId];
          const isCur = ent.topPlant === pId;
          const b = document.createElement("button");
          b.type = "button";
          b.className = `topper-btn ${isCur ? "active" : ""}`;
          b.disabled = !isCur && GameState.money < pDef.price;
          b.innerHTML = `<span>${shortNames[pId] || pDef.name}</span><span>${isCur ? "Mounted" : formatMoney(pDef.price)}</span>`;
          b.addEventListener("click", () => {
            if (isCur) PlacementSystem.setRackTopPlant(ent.id, null);
            else PlacementSystem.setRackTopPlant(ent.id, pId);
          });
          tGrid.appendChild(b);
        });
        comboSec.appendChild(tGrid);
        root.appendChild(comboSec);
      } else {
        const lvlScale = 1 + (ent.level - 1) * 0.28;
        const sec = document.createElement("div");
        sec.className = "inspector-section";
        let roleLabel = "COMFORT";
        let roleVal = "Cozy";
        if (def.coolingCapacity) {
          roleLabel = "COOLING OUTPUT";
          roleVal = `-${(def.coolingCapacity * lvlScale).toFixed(1)} Heat`;
        } else if (def.powerCapacity) {
          roleLabel = "POWER CAPACITY";
          roleVal = `+${(def.powerCapacity * lvlScale).toFixed(1)} kW`;
        } else if (def.synergyBonus) {
          roleLabel = "NET SYNERGY";
          roleVal = `+${Math.round(def.synergyBonus * (1 + (ent.level - 1) * 0.25) * 100)}% Rev`;
        } else if (def.maintenanceReduction) {
          roleLabel = "WEAR REDUCTION";
          roleVal = `-${Math.round(def.maintenanceReduction * 100)}%`;
        }
        sec.innerHTML = `
          <span class="section-label">FACILITY SPECS</span>
          <div class="kv-grid">
            <div class="kv-box">
              <span class="kv-label">${roleLabel}</span>
              <span class="kv-val">${roleVal}</span>
            </div>
            <div class="kv-box">
              <span class="kv-label">POWER DRAW</span>
              <span class="kv-val">${ent.powerDraw.toFixed(2)} kW</span>
            </div>
            <div class="kv-box">
              <span class="kv-label">ZONE TEMP</span>
              <span class="kv-val">${(ent.zoneTemp ?? GameState.roomTemp).toFixed(1)}°C</span>
            </div>
            <div class="kv-box">
              <span class="kv-label">ORIENTATION</span>
              <span class="kv-val">${rotDegrees}°</span>
            </div>
          </div>
        `;
        root.appendChild(sec);
      }

      // Maintenance Status Section (skip for built-in utility fixtures)
      if (!def.fixed) {
        const maintPct = Math.round(ent.maintenance);
        const maintSec = document.createElement("div");
        maintSec.className = "inspector-section";
        maintSec.innerHTML = `
          <span class="section-label">MAINTENANCE STATUS</span>
          <div class="metric-row">
            <div class="metric-head">
              <span class="metric-name" data-field="maint-label">${maintPct > 70 ? "Healthy & Clean" : maintPct > 45 ? "Dust Buildup" : "Service Required"}</span>
              <span class="metric-val" data-field="maint-val">${maintPct}%</span>
            </div>
            <div class="progress-track"><div class="progress-fill ${maintColor}" data-field="maint-bar" style="width:${maintPct}%"></div></div>
          </div>
        `;
        root.appendChild(maintSec);
      }

      // Power Circuit Status Section (ONI-style)
      if (def.powerDraw > 0 || def.powerCapacity > 0) {
        const pwrSec = document.createElement("div");
        pwrSec.className = "inspector-section";
        let statusClass = "good";
        let statusText = "Powered";
        let detailText = "";
        const c = ent.circuit;

        if (ent.powerIssue === "no_wire") {
          statusClass = "warn";
          statusText = def.fixed ? "Mains Inlet Ready (Unwired)" : "No Power Wire Connected";
          detailText = def.fixed
            ? "Select Wire (W) and click-drag from this wall socket tile to your servers and cooling units."
            : "Select Wire (W) and draw a line from the Wall Socket (back wall) or a PDU to this tile.";
        } else if (ent.powerIssue === "no_source") {
          statusClass = "warn";
          statusText = `Circuit #${ent.circuitId} — No Power Source`;
          detailText = "Wire this circuit to the Wall Socket (back wall) or a Distribution Cabinet / UPS Bank.";
        } else if (ent.powerIssue === "overload" && c) {
          statusClass = "warn";
          statusText = `Circuit #${c.id} OVERLOADED (${c.load.toFixed(1)} / ${c.wireLimit.toFixed(1)} kW)`;
          detailText = "Exceeds Copper Wire limit! Upgrade wire to Heavy-Watt or split circuit.";
        } else if (ent.powerIssue === "brownout" && c) {
          statusClass = "warn";
          statusText = `Circuit #${c.id} Brownout (${c.load.toFixed(1)} / ${c.capacity.toFixed(1)} kW Cap)`;
          detailText = "Add another PDU or UPS Bank to this circuit.";
        } else if (c) {
          statusClass = "cool";
          statusText = `Circuit #${c.id} · ${c.load.toFixed(1)} / ${c.wireLimit.toFixed(0)} kW Wire`;
          detailText = `Generator Capacity: ${c.capacity.toFixed(1)} kW`;
        }

        pwrSec.innerHTML = `
          <span class="section-label">POWER CIRCUIT</span>
          <div class="adj-list">
            <div class="adj-item ${statusClass}">${statusText}</div>
          </div>
          ${detailText ? `<div class="contract-status-txt">${detailText}</div>` : ""}
        `;
        root.appendChild(pwrSec);
      }

      // Grid Adjacency Effects Section
      const adjSec = document.createElement("div");
      adjSec.className = "inspector-section";
      const effects = ent.adjEffects || [];
      adjSec.innerHTML = `<span class="section-label">GRID ADJACENCY BONUSES</span>`;
      if (effects.length === 0) {
        const empty = document.createElement("div");
        empty.className = "contract-status-txt";
        empty.textContent = "No adjacent synergies. Place plants, cooling, or cable hubs on neighboring tiles.";
        adjSec.appendChild(empty);
      } else {
        const list = document.createElement("div");
        list.className = "adj-list";
        effects.forEach((fx) => {
          const item = document.createElement("div");
          item.className = `adj-item ${fx.kind}`;
          item.textContent = fx.text;
          list.appendChild(item);
        });
        adjSec.appendChild(list);
      }
      root.appendChild(adjSec);

      // Action Buttons (or built-in fixture note)
      if (def.fixed) {
        const guideSec = document.createElement("div");
        guideSec.className = "inspector-section";
        guideSec.innerHTML = `
          <span class="section-label">UTILITY FIXTURE</span>
          <div class="contract-status-txt">Pre-installed building power mains (+8.0 kW). Cannot be moved or demolished. Upgrade capacity later with a Distribution Cabinet or UPS Bank.</div>
        `;
        root.appendChild(guideSec);
      } else {
        const actions = document.createElement("div");
        actions.className = "inspector-actions";

        const btnUpgrade = document.createElement("button");
        btnUpgrade.className = "action-btn primary";
        btnUpgrade.dataset.field = "btn-upgrade";
        if (ent.level >= CONFIG.MAX_LEVEL) {
          btnUpgrade.disabled = true;
          btnUpgrade.innerHTML = `<span>Max Level Reached</span><span>Lv.${CONFIG.MAX_LEVEL}</span>`;
        } else {
          btnUpgrade.disabled = GameState.money < upgradeCost;
          btnUpgrade.innerHTML = `<span>Upgrade to Lv.${ent.level + 1}</span><span>${formatMoney(upgradeCost)}</span>`;
          btnUpgrade.addEventListener("click", () => PlacementSystem.upgrade(ent.id));
        }

        const btnMaint = document.createElement("button");
        btnMaint.className = "action-btn amber";
        btnMaint.dataset.field = "btn-maint";
        btnMaint.disabled = ent.maintenance >= 99 || GameState.money < maintCost;
        btnMaint.innerHTML =
          ent.maintenance >= 99
            ? `<span>Peak Condition</span><span>100%</span>`
            : `<span>Perform Maintenance</span><span>${formatMoney(maintCost)}</span>`;
        btnMaint.addEventListener("click", () => PlacementSystem.maintain(ent.id));

        const row2 = document.createElement("div");
        row2.className = "action-row-2";

        const btnRot = document.createElement("button");
        btnRot.className = "action-btn";
        btnRot.innerHTML = `<span>Rotate 90°</span><span>R</span>`;
        btnRot.addEventListener("click", () => PlacementSystem.rotateSelectedOrPreview());

        const btnDem = document.createElement("button");
        btnDem.className = "action-btn danger";
        btnDem.innerHTML = `<span>Demolish</span><span>65%</span>`;
        btnDem.addEventListener("click", () => PlacementSystem.demolish(ent.id));

        row2.append(btnRot, btnDem);
        actions.append(btnUpgrade, btnMaint, row2);
        root.appendChild(actions);
      }
    },

    updateInspectorTelemetry() {
      const ent = GameState.selectedId ? PlacementSystem.getEntityById(GameState.selectedId) : null;
      if (!ent || this.els.inspectorPanel.classList.contains("hidden")) return;

      const def = EQUIPMENT_CATALOG[ent.typeId];
      const root = this.els.inspectorContent;
      const setTxt = (field, txt) => {
        const node = root.querySelector(`[data-field="${field}"]`);
        if (node) node.textContent = txt;
      };

      if (def.category === "servers") {
        const cpu = Math.round(ent.cpuUtil);
        const mem = Math.round(ent.memUtil);
        setTxt("cpu-val", `${cpu}%`);
        setTxt("mem-val", `${mem}%`);
        setTxt("pwr-val", `${ent.powerDraw.toFixed(2)} kW`);
        setTxt("temp-val", `${ent.localTemp.toFixed(1)}° / ${(ent.zoneTemp ?? GameState.roomTemp).toFixed(1)}°`);
        const cpuBar = root.querySelector(`[data-field="cpu-bar"]`);
        if (cpuBar) {
          cpuBar.style.width = `${cpu}%`;
          cpuBar.className = `progress-fill ${cpu > 85 ? "amber" : ""}`;
        }
        const memBar = root.querySelector(`[data-field="mem-bar"]`);
        if (memBar) memBar.style.width = `${mem}%`;
      }

      const maintPct = Math.round(ent.maintenance);
      const maintColor = ent.maintenance > 70 ? "" : ent.maintenance > 45 ? "amber" : "danger";
      setTxt("maint-label", maintPct > 70 ? "Healthy & Clean" : maintPct > 45 ? "Dust Buildup" : "Service Required");
      setTxt("maint-val", `${maintPct}%`);
      const maintBar = root.querySelector(`[data-field="maint-bar"]`);
      if (maintBar) {
        maintBar.style.width = `${maintPct}%`;
        maintBar.className = `progress-fill ${maintColor}`;
      }

      const btnUpgrade = root.querySelector(`[data-field="btn-upgrade"]`);
      if (btnUpgrade && ent.level < CONFIG.MAX_LEVEL) {
        const upgradeCost = Math.round(def.upgradeBaseCost * ent.level);
        btnUpgrade.disabled = GameState.money < upgradeCost;
      }
      const btnMaint = root.querySelector(`[data-field="btn-maint"]`);
      if (btnMaint) {
        const maintCost = Math.max(25, Math.round((100 - ent.maintenance) * 2.5));
        btnMaint.disabled = ent.maintenance >= 99 || GameState.money < maintCost;
      }
    },

    renderContractsPanel() {
      if (!GameState.contractsOpen) {
        this.els.contractsPanel.classList.add("hidden");
        return;
      }
      this.els.contractsPanel.classList.remove("hidden");
      const root = this.els.contractsContent;
      root.innerHTML = "";

      const r = GameState.rating;
      const repBanner = document.createElement("div");
      repBanner.className = `rating-banner ${r <= 1.7 ? "danger" : r < 2.6 ? "warn" : r >= 4.5 ? "elite" : ""}`;
      repBanner.innerHTML = `
        <div class="rating-banner-top">
          <span class="rating-score">★ ${r.toFixed(1)} / ${CONFIG.MAX_RATING.toFixed(1)} · ${RatingSystem.getLabel()}</span>
          <span class="rating-thresh">${r >= 4.5 ? "+10% Rep Pay" : `Blacklist ≤ ${CONFIG.BLACKLIST_RATING.toFixed(1)}★`}</span>
        </div>
        <div class="contract-status-txt">Complete contracts cleanly to raise rating (+0.35–0.60★). SLA breaches &amp; early drops cut rating.</div>
      `;
      root.appendChild(repBanner);

      const activeHead = document.createElement("div");
      activeHead.className = "contracts-group-label";
      activeHead.innerHTML = `<span>ACTIVE SLAs</span><span>${GameState.activeContracts.length} / ${GameState.maxActiveContracts}</span>`;
      root.appendChild(activeHead);

      if (GameState.activeContracts.length === 0) {
        const empty = document.createElement("div");
        empty.className = "contract-card";
        empty.innerHTML = `<div class="contract-status-txt">No active client contracts. Sign one below to earn daily stipends and completion payouts.</div>`;
        root.appendChild(empty);
      } else {
        GameState.activeContracts.forEach((c) => {
          const pct = Math.min(100, Math.round((c.progressDays / c.durationDays) * 100));
          const slaPct = Math.round(c.slaIntegrity ?? 100);
          const card = document.createElement("div");
          card.className = `contract-card ${c.slaMet ? "active-sla" : "sla-breach"}`;
          card.dataset.contractId = c.instanceId;

          const reqPills = this._buildReqPills(c);
          const payShown = c.effectiveDailyPay ?? c.dailyPay;
          card.innerHTML = `
            <div class="contract-head">
              <div>
                <span class="tier-badge ${c.tier || "studio"}">${c.tierLabel || "Studio"}</span>
                <div class="contract-title">${c.title}</div>
                <div class="contract-client">${c.client}</div>
              </div>
              <div class="contract-reward">${formatMoney(payShown, true)}/day<br/>${formatMoney(c.completionBonus, true)} end</div>
            </div>
            <div class="contract-reqs">${reqPills}</div>
            <div class="metric-row">
              <div class="metric-head">
                <span class="metric-name" data-cfield="status">${c.slaMet ? "Contract Progress" : `BREACHING: ${c.unmetReasons[0] || "Check SLA"}`}</span>
                <span class="metric-val" data-cfield="pct">${pct}%</span>
              </div>
              <div class="progress-track"><div class="progress-fill ${c.slaMet ? "" : "amber"}" data-cfield="bar" style="width:${pct}%"></div></div>
            </div>
            <div class="metric-row">
              <div class="metric-head">
                <span class="metric-name">SLA Integrity ${c.slaMet ? "" : "(Draining!)"}</span>
                <span class="metric-val" data-cfield="sla-val">${slaPct}%</span>
              </div>
              <div class="progress-track"><div class="progress-fill ${slaPct < 45 ? "danger" : slaPct < 80 ? "amber" : "teal"}" data-cfield="sla-bar" style="width:${slaPct}%"></div></div>
            </div>
          `;

          const foot = document.createElement("div");
          foot.className = "contract-foot";
          foot.innerHTML = `<span class="contract-status-txt" data-cfield="days">${c.progressDays.toFixed(1)} / ${c.durationDays} days</span>`;
          const btnDrop = document.createElement("button");
          btnDrop.type = "button";
          btnDrop.className = "action-btn danger";
          btnDrop.style.padding = "4px 9px";
          btnDrop.textContent = "Drop";
          btnDrop.addEventListener("click", () => ContractSystem.abandon(c.instanceId));
          foot.appendChild(btnDrop);

          card.appendChild(foot);
          root.appendChild(card);
        });
      }

      const availHead = document.createElement("div");
      availHead.className = "contracts-group-label";
      availHead.innerHTML = `<span>ALL CLIENTS (${GameState.availableContracts.length})</span><span>Personal · Studio · Cloud</span>`;
      root.appendChild(availHead);

      GameState.availableContracts.forEach((c) => {
        const status = ContractSystem.checkReqs(c);
        const card = document.createElement("div");
        card.className = "contract-card";
        card.innerHTML = `
          <div class="contract-head">
            <div>
              <span class="tier-badge ${c.tier || "studio"}">${c.tierLabel || "Studio"}</span>
              <div class="contract-title">${c.title}</div>
              <div class="contract-client">${c.client} · ${c.durationDays}d</div>
            </div>
            <div class="contract-reward">${formatMoney(c.dailyPay, true)}/day<br/>${formatMoney(c.completionBonus, true)} end</div>
          </div>
          <div class="contract-reqs">${this._buildReqPills(c)}</div>
        `;
        const foot = document.createElement("div");
        foot.className = "contract-foot";
        foot.innerHTML = `<span class="contract-status-txt">${status.met ? "Ready to sign" : status.unmet[0]}</span>`;
        const btnSign = document.createElement("button");
        btnSign.type = "button";
        btnSign.className = "action-btn primary";
        btnSign.style.padding = "5px 10px";
        btnSign.textContent = "Sign Client";
        btnSign.disabled = GameState.activeContracts.length >= GameState.maxActiveContracts;
        btnSign.addEventListener("click", () => ContractSystem.accept(c.instanceId));
        foot.appendChild(btnSign);
        card.appendChild(foot);
        root.appendChild(card);
      });
    },

    _buildReqPills(c) {
      const r = c.reqs || {};
      const servers = GameState.entities.filter(
        (e) => EQUIPMENT_CATALOG[e.typeId].category === "servers" && e.powered
      );
      const overloadCount = GameState.circuits.filter((x) => x.status === "overload").length;
      const pills = [];
      if (r.minServers) {
        const ok = servers.length >= r.minServers;
        pills.push(`<span class="req-pill ${ok ? "met" : "unmet"}">${r.minServers}+ Servers</span>`);
      }
      if (r.minTensor) {
        const ok = servers.some((e) => e.typeId === "rack_ai");
        pills.push(`<span class="req-pill ${ok ? "met" : "unmet"}">${r.minTensor}+ Tensor</span>`);
      }
      if (r.minStorage) {
        const ok = servers.some((e) => e.typeId === "rack_storage");
        pills.push(`<span class="req-pill ${ok ? "met" : "unmet"}">${r.minStorage}+ Storage</span>`);
      }
      if (r.maxTemp) {
        const ok = GameState.maxServerTemp <= r.maxTemp;
        pills.push(`<span class="req-pill ${ok ? "met" : "unmet"}">Peak ≤ ${r.maxTemp}°C</span>`);
      }
      if (r.minHarmony) {
        const ok = GameState.harmony >= r.minHarmony;
        pills.push(`<span class="req-pill ${ok ? "met" : "unmet"}">Harmony ≥ ${r.minHarmony}</span>`);
      }
      if (r.noOverload) {
        const ok = overloadCount === 0;
        pills.push(`<span class="req-pill ${ok ? "met" : "unmet"}">0 Overloads</span>`);
      }
      return pills.join("");
    },

    updateContractsLive() {
      if (!GameState.contractsOpen) return;
      GameState.activeContracts.forEach((c) => {
        const card = this.els.contractsContent.querySelector(`[data-contract-id="${c.instanceId}"]`);
        if (!card) return;
        const pct = Math.min(100, Math.round((c.progressDays / c.durationDays) * 100));
        const slaPct = Math.round(c.slaIntegrity ?? 100);
        card.className = `contract-card ${c.slaMet ? "active-sla" : "sla-breach"}`;
        const statusEl = card.querySelector('[data-cfield="status"]');
        const pctEl = card.querySelector('[data-cfield="pct"]');
        const barEl = card.querySelector('[data-cfield="bar"]');
        const slaValEl = card.querySelector('[data-cfield="sla-val"]');
        const slaBarEl = card.querySelector('[data-cfield="sla-bar"]');
        const daysEl = card.querySelector('[data-cfield="days"]');
        if (statusEl) statusEl.textContent = c.slaMet ? "Contract Progress" : `BREACHING: ${c.unmetReasons[0] || "Check SLA"}`;
        if (pctEl) pctEl.textContent = `${pct}%`;
        if (barEl) {
          barEl.style.width = `${pct}%`;
          barEl.className = `progress-fill ${c.slaMet ? "" : "amber"}`;
        }
        if (slaValEl) slaValEl.textContent = `${slaPct}%`;
        if (slaBarEl) {
          slaBarEl.style.width = `${slaPct}%`;
          slaBarEl.className = `progress-fill ${slaPct < 45 ? "danger" : slaPct < 80 ? "amber" : "teal"}`;
        }
        if (daysEl) daysEl.textContent = `${c.progressDays.toFixed(1)} / ${c.durationDays} days`;
      });
    },

    renderBankPanel() {
      if (!this.els.bankPanel) return;
      if (!GameState.bankOpen) {
        this.els.bankPanel.classList.add("hidden");
        return;
      }
      this.els.bankPanel.classList.remove("hidden");
      const root = this.els.bankContent;
      root.innerHTML = "";

      const summary = document.createElement("div");
      summary.className = "inspector-section";
      const ratePct = Math.round((GameState.loanRate || CONFIG.LOAN_INTEREST_RATE) * 100);
      summary.innerHTML = `
        <span class="section-label">VERDANT RESERVE BANK</span>
        <div class="kv-grid">
          <div class="kv-box">
            <span class="kv-label">LOAN PRINCIPAL</span>
            <span class="kv-val">${formatMoney(GameState.loanPrincipal)}</span>
          </div>
          <div class="kv-box">
            <span class="kv-label">INTEREST RATE</span>
            <span class="kv-val">${ratePct}% / ${CONFIG.LOAN_INTERVAL_DAYS}d</span>
          </div>
          <div class="kv-box">
            <span class="kv-label">CURRENT BILL</span>
            <span class="kv-val">${GameState.loanBillPaid ? "Paid" : formatMoney(GameState.loanBillDue)}</span>
          </div>
          <div class="kv-box">
            <span class="kv-label">DEADLINE</span>
            <span class="kv-val">${GameState.loanPrincipal <= 0 ? "Settled" : `Day ${GameState.loanNextDueDay}`}</span>
          </div>
        </div>
        <div class="contract-status-txt">
          ${
            GameState.loanPrincipal <= 0
              ? "Congratulations! Your sanctuary is 100% debt-free."
              : `Pay ${formatMoney(GameState.loanBillDue)} interest before Day ${GameState.loanNextDueDay} · 00:00 (auto-drafts if you have funds; defaults if short).`
          }
        </div>
      `;
      root.appendChild(summary);

      const actions = document.createElement("div");
      actions.className = "inspector-actions";

      const btnPayBill = document.createElement("button");
      btnPayBill.type = "button";
      btnPayBill.className = "action-btn amber";
      btnPayBill.disabled = GameState.loanPrincipal <= 0 || GameState.loanBillPaid || GameState.money < GameState.loanBillDue;
      btnPayBill.innerHTML = GameState.loanBillPaid
        ? `<span>Cycle Interest Paid</span><span>OK</span>`
        : `<span>Pay Interest Now</span><span>${formatMoney(GameState.loanBillDue)}</span>`;
      btnPayBill.addEventListener("click", () => BankSystem.payInterestBill());
      actions.appendChild(btnPayBill);

      const row = document.createElement("div");
      row.className = "action-row-2";

      const btn1k = document.createElement("button");
      btn1k.type = "button";
      btn1k.className = "action-btn";
      const amt1k = Math.min(1000, GameState.loanPrincipal);
      btn1k.disabled = GameState.loanPrincipal <= 0 || GameState.money < amt1k;
      btn1k.innerHTML = `<span>Repay</span><span>${formatMoney(amt1k)}</span>`;
      btn1k.addEventListener("click", () => BankSystem.repayPrincipal(1000));

      const btnAll = document.createElement("button");
      btnAll.type = "button";
      btnAll.className = "action-btn primary";
      btnAll.disabled = GameState.loanPrincipal <= 0 || GameState.money < GameState.loanPrincipal;
      btnAll.innerHTML = `<span>Pay Off All</span><span>${formatMoney(GameState.loanPrincipal)}</span>`;
      btnAll.addEventListener("click", () => BankSystem.repayPrincipal(GameState.loanPrincipal));

      row.append(btn1k, btnAll);
      actions.appendChild(row);
      root.appendChild(actions);
    },

    renderLedgerPanel() {
      if (!this.els.ledgerPanel) return;
      if (!GameState.ledgerOpen) {
        this.els.ledgerPanel.classList.add("hidden");
        return;
      }
      this.els.ledgerPanel.classList.remove("hidden");
      const root = this.els.ledgerContent;
      root.innerHTML = "";

      const totals = LedgerSystem.getTotals();
      const summary = document.createElement("div");
      summary.className = "inspector-section";
      summary.innerHTML = `
        <span class="section-label">CASHFLOW LEDGER (${totals.count} ENTRIES)</span>
        <div class="kv-grid">
          <div class="kv-box">
            <span class="kv-label">TOTAL INFLOW</span>
            <span class="kv-val positive">${formatMoney(totals.income, true)}</span>
          </div>
          <div class="kv-box">
            <span class="kv-label">TOTAL SPENT</span>
            <span class="kv-val expense">-${formatMoney(totals.expense)}</span>
          </div>
          <div class="kv-box">
            <span class="kv-label">NET CASHFLOW</span>
            <span class="kv-val">${formatMoney(totals.net, true)}</span>
          </div>
          <div class="kv-box">
            <span class="kv-label">CURRENT FUNDS</span>
            <span class="kv-val">${formatMoney(GameState.money)}</span>
          </div>
        </div>
      `;
      root.appendChild(summary);

      const filters = document.createElement("div");
      filters.className = "ledger-filter-row";
      [
        { id: "all", label: "All" },
        { id: "income", label: "Inflows (+)" },
        { id: "expense", label: "Expenses (−)" },
      ].forEach((f) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `ledger-filter-btn ${GameState.ledgerFilter === f.id ? "active" : ""}`;
        btn.textContent = f.label;
        btn.addEventListener("click", () => {
          GameState.ledgerFilter = f.id;
          this.renderLedgerPanel();
        });
        filters.appendChild(btn);
      });
      root.appendChild(filters);

      const list = document.createElement("div");
      list.className = "ledger-list";
      const rows = GameState.ledger.filter((e) => {
        if (GameState.ledgerFilter === "income") return e.amount >= 0;
        if (GameState.ledgerFilter === "expense") return e.amount < 0;
        return true;
      });

      if (rows.length === 0) {
        const empty = document.createElement("div");
        empty.className = "contract-card";
        empty.innerHTML = `<div class="contract-status-txt">No matching transactions recorded yet.</div>`;
        list.appendChild(empty);
      } else {
        rows.forEach((entry) => {
          const isPos = entry.amount >= 0;
          const row = document.createElement("div");
          row.className = `ledger-row ${isPos ? "inflow" : "outflow"}`;
          row.innerHTML = `
            <div class="ledger-left">
              <div class="ledger-meta">
                <span>${entry.time}</span>
                <span class="ledger-cat">${LedgerSystem.LABELS[entry.category] || entry.category}</span>
              </div>
              <div class="ledger-title">${entry.title}</div>
            </div>
            <div class="ledger-right">
              <span class="ledger-amt ${isPos ? "pos" : "neg"}">${formatMoney(entry.amount, true)}</span>
              <span class="ledger-bal">Bal ${formatMoney(entry.balance)}</span>
            </div>
          `;
          list.appendChild(row);
        });
      }
      root.appendChild(list);
    },

    renderSetupModal() {
      if (!this.els.setupOverlay) return;
      const show = GameState.roundPhase === "setup" && GameState.setupOpen && !GameState.gameOver;
      this.els.setupOverlay.classList.toggle("hidden", !show);
      if (!show) return;

      const summary = SetupSystem.getSummary();

      // Quick Presets
      if (this.els.setupPresets) {
        this.els.setupPresets.innerHTML = "";
        SETUP_PRESETS.forEach((p) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "setup-preset-btn";
          btn.dataset.presetId = p.id;
          const isMatch =
            Object.keys(p.picks).every((k) => (GameState.setupPicks[k] || 0) === p.picks[k]) &&
            Object.keys(GameState.setupPicks).every((k) => (GameState.setupPicks[k] || 0) === (p.picks[k] || 0));
          if (isMatch) btn.classList.add("active");
          btn.textContent = p.name;
          btn.addEventListener("click", () => SetupSystem.applyPreset(p.id));
          this.els.setupPresets.appendChild(btn);
        });
      }

      // Opening Loan Options
      if (this.els.setupLoans) {
        this.els.setupLoans.innerHTML = "";
        LOAN_OPTIONS.forEach((opt) => {
          const card = document.createElement("button");
          card.type = "button";
          card.className = `setup-loan-card ${GameState.selectedLoanId === opt.id ? "active" : ""}`;
          card.dataset.loanId = opt.id;
          card.innerHTML = `
            <div class="setup-loan-top">
              <span>${opt.name} · ${opt.tag}</span>
              <span class="setup-loan-amt">${formatMoney(opt.principal)}</span>
            </div>
            <div class="setup-loan-desc">${opt.description}</div>
          `;
          card.addEventListener("click", () => SetupSystem.setLoanTier(opt.id));
          this.els.setupLoans.appendChild(card);
        });
      }

      // Pickable Equipment Draft Grid
      if (this.els.setupGrid) {
        this.els.setupGrid.innerHTML = "";
        SETUP_CATALOG.forEach((spec) => {
          const qty = GameState.setupPicks[spec.id] || 0;
          const row = document.createElement("div");
          row.className = `setup-item-card ${qty > 0 ? "picked" : ""}`;
          row.dataset.pickId = spec.id;

          const thumb = document.createElement("div");
          thumb.className = "setup-item-thumb";
          thumb.appendChild(this.makeMiniPreviewSvg(spec.spriteType));

          const info = document.createElement("div");
          info.className = "setup-item-info";
          info.innerHTML = `
            <div class="setup-item-name">${spec.name}</div>
            <div class="setup-item-sub">${spec.stat}</div>
            <div class="setup-item-price">${formatMoney(spec.price)}</div>
          `;

          const stepper = document.createElement("div");
          stepper.className = "setup-stepper";
          const btnMinus = document.createElement("button");
          btnMinus.type = "button";
          btnMinus.className = "setup-step-btn setup-minus";
          btnMinus.textContent = "−";
          btnMinus.disabled = qty <= 0;
          btnMinus.addEventListener("click", () => SetupSystem.adjustPick(spec.id, -1));

          const qtyTxt = document.createElement("span");
          qtyTxt.className = "setup-step-qty";
          qtyTxt.textContent = String(qty);

          const btnPlus = document.createElement("button");
          btnPlus.type = "button";
          btnPlus.className = "setup-step-btn setup-plus";
          btnPlus.textContent = "+";
          btnPlus.disabled = qty >= spec.maxQty || summary.remaining < spec.price;
          btnPlus.addEventListener("click", () => SetupSystem.adjustPick(spec.id, 1));

          stepper.append(btnMinus, qtyTxt, btnPlus);
          row.append(thumb, info, stepper);
          this.els.setupGrid.appendChild(row);
        });
      }

      // Live Draft Summary
      if (this.els.setupSummary) {
        const powerOk = summary.powerDraw <= summary.powerCap;
        this.els.setupSummary.innerHTML = `
          <span>Spent: <strong>${formatMoney(summary.totalCost)}</strong></span>
          <span>Remaining Cash: <strong class="ok">${formatMoney(summary.remaining)}</strong></span>
          <span>Est. Power: <strong class="${powerOk ? "ok" : ""}">${summary.powerDraw.toFixed(1)} / ${summary.powerCap.toFixed(1)} kW</strong></span>
          <span>Picks: <strong>${summary.itemCount}</strong></span>
        `;
      }
    },

    renderGameOver() {
      if (!this.els.gameoverOverlay) return;
      if (!GameState.gameOver) {
        this.els.gameoverOverlay.classList.add("hidden");
        return;
      }
      this.els.gameoverOverlay.classList.remove("hidden");
      const isBlacklist = GameState.gameOverKind === "blacklist";
      if (this.els.gameoverBadge) {
        this.els.gameoverBadge.textContent = isBlacklist ? "NETWORK BLACKLISTED" : "BANK FORECLOSURE";
      }
      if (this.els.gameoverTitle) {
        this.els.gameoverTitle.textContent = isBlacklist ? "Client Trust Revoked" : "Loan Interest Defaulted";
      }
      this.els.gameoverReason.textContent = GameState.gameOverReason;
      this.els.gameoverStats.innerHTML = `
        <div class="kv-box"><span class="kv-label">FINAL RATING</span><span class="kv-val">${GameState.rating.toFixed(1)} ★</span></div>
        <div class="kv-box"><span class="kv-label">DAYS SURVIVED</span><span class="kv-val">Day ${GameState.day}</span></div>
        <div class="kv-box"><span class="kv-label">CLIENTS COMPLETED</span><span class="kv-val">${GameState.clientsCompleted}</span></div>
        <div class="kv-box"><span class="kv-label">REMAINING LOAN</span><span class="kv-val">${formatMoney(GameState.loanPrincipal)}</span></div>
      `;
    },
  };

  V.UIManager = UIManager;
})(window.Verdant);
