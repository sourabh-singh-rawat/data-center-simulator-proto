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
    getCircuitColor,
    isBotanicalType,
    isComfortFurnType,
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
        harmonyPanel: document.getElementById("harmony-panel"),
        harmonyContent: document.getElementById("harmony-content"),
        powerPanel: document.getElementById("power-panel"),
        powerContent: document.getElementById("power-content"),
        btnToggleThermal: document.getElementById("btn-toggle-thermal"),
        heatmapLegend: document.getElementById("heatmap-legend"),
        legendRange: document.getElementById("legend-range"),
        powerLegend: document.getElementById("power-legend"),
        powerLegendSummary: document.getElementById("power-legend-summary"),
        powerLegendCircuits: document.getElementById("power-legend-circuits"),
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
      this.renderHarmonyPanel();
      this.renderPowerPanel();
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
      this.els.powerPill.classList.toggle("active", GameState.powerOpen);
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
      this.els.harmonyPill.classList.toggle("active", GameState.harmonyOpen);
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
        if (showPwrLegend && this.els.powerLegendCircuits) {
          if (GameState.circuits.length === 0) {
            this.els.powerLegendCircuits.innerHTML = `<span class="power-legend-empty">No wires laid yet — drag from ⚡ Socket</span>`;
          } else {
            this.els.powerLegendCircuits.innerHTML = GameState.circuits
              .map((c) => {
                const col =
                  c.status === "overload"
                    ? PALETTE.danger
                    : c.status === "no_source"
                    ? "#707982"
                    : c.status === "brownout"
                    ? PALETTE.amber
                    : getCircuitColor(c.id);
                const stateMark = c.status === "overload" ? "!" : c.status === "no_source" ? "×" : "";
                return `<span class="legend-circuit-chip"><i class="circuit-dot" style="background:${col}"></i>#${c.id}${stateMark} ${c.load.toFixed(1)}/${c.wireLimit.toFixed(0)}kW</span>`;
              })
              .join("");
          }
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
        if (isBotanicalType(def.id)) chips.innerHTML += `<span class="stat-chip good">+Harmony · +4 Adj</span>`;
        else if (isComfortFurnType(def.id)) chips.innerHTML += `<span class="stat-chip good">+Harmony</span><span class="stat-chip warm">Keep Away From Racks</span>`;
        else if (def.id === "dec_lamp") chips.innerHTML += `<span class="stat-chip good">+Harmony</span>`;
        else if (def.isWireTool && def.wireType === "heavy") chips.innerHTML += `<span class="stat-chip warm">−0.4 Harm/tile</span>`;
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
      if (!ent || GameState.contractsOpen || GameState.bankOpen || GameState.ledgerOpen || GameState.harmonyOpen || GameState.powerOpen) {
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

        const circuitDotHtml = ent.circuitId
          ? `<i class="circuit-dot" style="background:${
              ent.powerIssue === "overload"
                ? PALETTE.danger
                : ent.powerIssue === "no_source"
                ? "#707982"
                : getCircuitColor(ent.circuitId)
            }"></i>`
          : "";
        pwrSec.innerHTML = `
          <span class="section-label">POWER CIRCUIT</span>
          <div class="adj-list">
            <div class="adj-item ${statusClass}"><span class="circuit-inline">${circuitDotHtml}${statusText}</span></div>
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

          const reqInfo = this._buildReqPills(c);
          const payShown = c.effectiveDailyPay ?? c.dailyPay;
          card.innerHTML = `
            <div class="contract-head">
              <div>
                <div class="contract-badge-row">
                  <span class="tier-badge ${c.tier || "studio"}">${c.tierLabel || "Studio"}</span>
                  <span class="sla-check-badge ${reqInfo.allMet ? "met" : "unmet"}" data-cfield="req-badge">${reqInfo.allMet ? `✓ ${reqInfo.met}/${reqInfo.total} Met` : `✕ ${reqInfo.total - reqInfo.met} Unmet`}</span>
                </div>
                <div class="contract-title">${c.title}</div>
                <div class="contract-client">${c.client}</div>
              </div>
              <div class="contract-reward">${formatMoney(payShown, true)}/day<br/>${formatMoney(c.completionBonus, true)} end</div>
            </div>
            <div class="contract-reqs" data-cfield="reqs">${reqInfo.html}</div>
            <div class="metric-row">
              <div class="metric-head">
                <span class="metric-name" data-cfield="status">${c.slaMet ? "✓ Meeting All Requirements" : `✕ BREACHING: ${c.unmetReasons[0] || "Check SLA"}`}</span>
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
        const reqInfo = this._buildReqPills(c);
        const card = document.createElement("div");
        card.className = `contract-card ${status.met ? "ready-to-sign" : ""}`;
        card.dataset.availContractId = c.instanceId;
        card.innerHTML = `
          <div class="contract-head">
            <div>
              <div class="contract-badge-row">
                <span class="tier-badge ${c.tier || "studio"}">${c.tierLabel || "Studio"}</span>
                <span class="sla-check-badge ${reqInfo.allMet ? "met" : "unmet"}" data-cfield="req-badge">${reqInfo.allMet ? `✓ ${reqInfo.met}/${reqInfo.total} Met` : `${reqInfo.met}/${reqInfo.total} Met`}</span>
              </div>
              <div class="contract-title">${c.title}</div>
              <div class="contract-client">${c.client} · ${c.durationDays}d</div>
            </div>
            <div class="contract-reward">${formatMoney(c.dailyPay, true)}/day<br/>${formatMoney(c.completionBonus, true)} end</div>
          </div>
          <div class="contract-reqs" data-cfield="reqs">${reqInfo.html}</div>
        `;
        const foot = document.createElement("div");
        foot.className = "contract-foot";
        foot.innerHTML = `<span class="contract-status-txt ${status.met ? "ready" : ""}" data-cfield="avail-status">${status.met ? "✓ Ready to sign" : `Missing: ${status.unmet[0]}`}</span>`;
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
      const tensorCount = servers.filter((e) => e.typeId === "rack_ai").length;
      const storageCount = servers.filter((e) => e.typeId === "rack_storage").length;
      const overloadCount = GameState.circuits.filter((x) => x.status === "overload").length;
      const pills = [];
      let met = 0;
      const addPill = (ok, label, tip) => {
        if (ok) met += 1;
        const icon = ok ? "✓" : "✕";
        pills.push(
          `<span class="req-pill ${ok ? "met" : "unmet"}" title="${tip}"><span class="req-tick" aria-hidden="true">${icon}</span>${label}</span>`
        );
      };
      if (r.minServers) {
        const ok = servers.length >= r.minServers;
        addPill(ok, `${servers.length}/${r.minServers} Servers`, `Powered servers: ${servers.length} / ${r.minServers} required`);
      }
      if (r.minTensor) {
        const ok = tensorCount >= r.minTensor;
        addPill(ok, `${tensorCount}/${r.minTensor} Tensor`, `Powered Tensor racks: ${tensorCount} / ${r.minTensor} required`);
      }
      if (r.minStorage) {
        const ok = storageCount >= r.minStorage;
        addPill(ok, `${storageCount}/${r.minStorage} Storage`, `Powered Storage racks: ${storageCount} / ${r.minStorage} required`);
      }
      if (r.maxTemp) {
        const ok = GameState.maxServerTemp <= r.maxTemp;
        addPill(ok, `Temp ≤ ${r.maxTemp}°C`, `Peak powered server temp: ${GameState.maxServerTemp.toFixed(1)}°C (max ${r.maxTemp}°C)`);
      }
      if (r.minHarmony) {
        const ok = GameState.harmony >= r.minHarmony;
        addPill(ok, `Harmony ${GameState.harmony}/${r.minHarmony}`, `Sanctuary Harmony: ${GameState.harmony} / ${r.minHarmony} required`);
      }
      if (r.noOverload) {
        const ok = overloadCount === 0;
        addPill(ok, ok ? "0 Overloads" : `${overloadCount} Overload${overloadCount > 1 ? "s" : ""}`, `Overloaded wire circuits: ${overloadCount} (must be 0)`);
      }
      return {
        html: pills.join(""),
        met,
        total: pills.length,
        allMet: met === pills.length,
      };
    },

    updateContractsLive() {
      if (!GameState.contractsOpen) return;
      GameState.activeContracts.forEach((c) => {
        const card = this.els.contractsContent.querySelector(`[data-contract-id="${c.instanceId}"]`);
        if (!card) return;
        const pct = Math.min(100, Math.round((c.progressDays / c.durationDays) * 100));
        const slaPct = Math.round(c.slaIntegrity ?? 100);
        const reqInfo = this._buildReqPills(c);
        card.className = `contract-card ${c.slaMet ? "active-sla" : "sla-breach"}`;
        const reqsEl = card.querySelector('[data-cfield="reqs"]');
        const reqBadgeEl = card.querySelector('[data-cfield="req-badge"]');
        const statusEl = card.querySelector('[data-cfield="status"]');
        const pctEl = card.querySelector('[data-cfield="pct"]');
        const barEl = card.querySelector('[data-cfield="bar"]');
        const slaValEl = card.querySelector('[data-cfield="sla-val"]');
        const slaBarEl = card.querySelector('[data-cfield="sla-bar"]');
        const daysEl = card.querySelector('[data-cfield="days"]');
        if (reqsEl) reqsEl.innerHTML = reqInfo.html;
        if (reqBadgeEl) {
          reqBadgeEl.className = `sla-check-badge ${reqInfo.allMet ? "met" : "unmet"}`;
          reqBadgeEl.textContent = reqInfo.allMet ? `✓ ${reqInfo.met}/${reqInfo.total} Met` : `✕ ${reqInfo.total - reqInfo.met} Unmet`;
        }
        if (statusEl) statusEl.textContent = c.slaMet ? "✓ Meeting All Requirements" : `✕ BREACHING: ${c.unmetReasons[0] || "Check SLA"}`;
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

      GameState.availableContracts.forEach((c) => {
        const card = this.els.contractsContent.querySelector(`[data-avail-contract-id="${c.instanceId}"]`);
        if (!card) return;
        const status = ContractSystem.checkReqs(c);
        const reqInfo = this._buildReqPills(c);
        card.className = `contract-card ${status.met ? "ready-to-sign" : ""}`;
        const reqsEl = card.querySelector('[data-cfield="reqs"]');
        const reqBadgeEl = card.querySelector('[data-cfield="req-badge"]');
        const availStatusEl = card.querySelector('[data-cfield="avail-status"]');
        if (reqsEl) reqsEl.innerHTML = reqInfo.html;
        if (reqBadgeEl) {
          reqBadgeEl.className = `sla-check-badge ${reqInfo.allMet ? "met" : "unmet"}`;
          reqBadgeEl.textContent = reqInfo.allMet ? `✓ ${reqInfo.met}/${reqInfo.total} Met` : `${reqInfo.met}/${reqInfo.total} Met`;
        }
        if (availStatusEl) {
          availStatusEl.className = `contract-status-txt ${status.met ? "ready" : ""}`;
          availStatusEl.textContent = status.met ? "✓ Ready to sign" : `Missing: ${status.unmet[0]}`;
        }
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

    renderHarmonyPanel() {
      if (!this.els.harmonyPanel || !this.els.harmonyContent) return;
      if (!GameState.harmonyOpen) {
        this.els.harmonyPanel.classList.add("hidden");
        return;
      }
      this.els.harmonyPanel.classList.remove("hidden");
      const root = this.els.harmonyContent;
      root.innerHTML = "";

      const b = GameState.harmonyBreakdown;
      if (!b) return;

      const scoreTone = b.score < 45 ? "danger" : b.score < 65 ? "warn" : b.score >= 75 ? "elite" : "";
      const fillClass = b.score < 45 ? "danger" : b.score < 65 ? "amber" : "";
      const clampedNote =
        b.raw !== b.score
          ? `Raw total ${b.raw} → clamped to ${b.score}/100`
          : `Sum of all factors below = ${b.score}/100`;

      // 1. Score Banner
      const banner = document.createElement("div");
      banner.className = `rating-banner ${scoreTone}`;
      banner.innerHTML = `
        <div class="rating-banner-top">
          <span class="harmony-score-big">${b.score} / 100</span>
          <span class="harmony-label-tag">${b.label}</span>
        </div>
        <div class="harmony-meter-wrap" title="Green Sanctuary Bonus activates at 75+">
          <div class="progress-track">
            <div class="progress-fill ${fillClass}" style="width:${b.score}%"></div>
          </div>
          <span class="harmony-threshold-tick" style="left:75%" aria-hidden="true"></span>
          <span class="harmony-threshold-label" style="left:75%">75 Green</span>
        </div>
        <div class="contract-status-txt">${clampedNote}</div>
      `;
      root.appendChild(banner);

      // 2. Why Harmony Matters
      const benefits = document.createElement("div");
      benefits.className = "inspector-section";
      const activeMinHarm = GameState.activeContracts
        .map((c) => c.reqs?.minHarmony || 0)
        .filter((v) => v > 0);
      const contractSummary =
        activeMinHarm.length > 0
          ? `Active client SLAs need ≥ ${Math.max(...activeMinHarm)} Harmony.`
          : "Client contracts require 52–82 Harmony to avoid SLA breaches.";
      benefits.innerHTML = `
        <span class="section-label">WHY HARMONY MATTERS</span>
        <div class="harmony-benefit-row ${b.greenActive ? "active" : ""}">
          <span>Green Sanctuary (≥ 75)</span>
          <span class="harmony-benefit-val">${b.greenActive ? "ACTIVE" : `Need +${75 - b.score}`}</span>
        </div>
        <div class="contract-status-txt">+12% client payout &amp; −20% equipment wear while Harmony is 75+. ${contractSummary}</div>
        <div class="harmony-tier-line">80+ Harmonious · 62+ Balanced · 42+ Strain · &lt;42 Stressed</div>
      `;
      root.appendChild(benefits);

      // 3. Exact Live Score Breakdown
      const factorSec = document.createElement("div");
      factorSec.className = "inspector-section";
      factorSec.innerHTML = `<span class="section-label">WHAT IMPACTS HARMONY RIGHT NOW</span>`;
      const list = document.createElement("div");
      list.className = "harmony-factor-list";

      b.factors.forEach((f) => {
        const cls = f.value > 0 ? "pos" : f.value < 0 ? "neg" : "neutral";
        const signed = f.value > 0 ? `+${f.value}` : f.value < 0 ? `−${Math.abs(f.value)}` : "0";
        const row = document.createElement("div");
        row.className = `harmony-factor-row ${cls}`;
        row.innerHTML = `
          <div class="harmony-factor-top">
            <span class="harmony-factor-name">
              ${f.label}
              ${f.cap ? `<span class="harmony-cap-tag">${f.cap}</span>` : ""}
            </span>
            <span class="harmony-factor-val ${cls}">${signed}</span>
          </div>
          <div class="harmony-factor-detail">${f.detail}</div>
        `;
        list.appendChild(row);
      });
      factorSec.appendChild(list);
      root.appendChild(factorSec);

      // 4. Dynamic Tips to Raise Harmony
      const tips = [];
      if (b.adjNoisePairs > 0) {
        tips.push(`Move desks, benches, or rugs at least 1 tile away from servers to recover +${b.adjNoisePenalty} Harmony.`);
      }
      if (b.overloadCount > 0 || b.powerOverCap) {
        tips.push("Fix overloaded circuits or add power capacity to clear the power penalty and regain up to +6 buffer.");
      }
      if (b.thermalHarmony < 10) {
        tips.push("Cool your hottest powered server to ≤ 25.5°C to earn the full +10 Thermal Calm bonus.");
      }
      if (b.wireHarmonyPenalty > 0) {
        tips.push(`Route Heavy-Watt Conduit inside the back-right utility zone (or replace with Copper) to recover +${b.wireHarmonyPenalty} Harmony.`);
      }
      if (b.maintHarmony < 6 && b.maintCount > 0) {
        tips.push("Service worn equipment to keep average health ≥ 80% for the +6 Equipment Health bonus.");
      }
      if (b.plantCapped < 22) {
        tips.push(`Add plants or Moss Bio-Filters (+5 new type, +3 duplicate, ${22 - b.plantCapped} pts left before cap).`);
      }
      if (b.cozyCapped < 14) {
        tips.push(`Add cozy decor or lamps away from servers (+4 new type, +2 duplicate, ${14 - b.cozyCapped} pts left before cap).`);
      }
      if (b.adjFloraPairs === 0 && b.playerBuiltCount > 0) {
        tips.push("Place plants directly adjacent to server racks for +4 Harmony per pair (and bonus cooling).");
      }
      if (b.topperComboCount === 0 && b.playerBuiltCount > 0) {
        tips.push("Mount a plant on top of a server rack in the Inspector for +3 to +8 Harmony combo bonuses.");
      }

      if (tips.length > 0) {
        const tipSec = document.createElement("div");
        tipSec.className = "inspector-section";
        tipSec.innerHTML = `<span class="section-label">WAYS TO IMPROVE</span>`;
        const tipList = document.createElement("div");
        tipList.className = "harmony-tip-list";
        tips.slice(0, 4).forEach((t) => {
          const item = document.createElement("div");
          item.className = "harmony-tip";
          item.textContent = t;
          tipList.appendChild(item);
        });
        tipSec.appendChild(tipList);
        root.appendChild(tipSec);
      }
    },

    renderPowerPanel() {
      if (!this.els.powerPanel || !this.els.powerContent) return;
      if (!GameState.powerOpen) {
        this.els.powerPanel.classList.add("hidden");
        return;
      }
      this.els.powerPanel.classList.remove("hidden");
      const root = this.els.powerContent;
      root.innerHTML = "";

      const p = GameState.powerBreakdown;
      if (!p) return;

      const overCap = p.totalDraw > p.totalCap;
      const hasFault = overCap || p.overloadCount > 0 || p.brownoutCount > 0;
      const barPct = p.totalCap > 0 ? Math.min(100, Math.round((p.totalDraw / p.totalCap) * 100)) : p.totalDraw > 0 ? 100 : 0;
      const tone = hasFault ? "danger" : p.loadPct > 85 ? "warn" : "elite";
      const fillClass = hasFault ? "danger" : p.loadPct > 82 ? "amber" : "teal";
      const statusTag = p.overloadCount > 0
        ? "OVERLOADED"
        : p.brownoutCount > 0 || overCap
        ? "OVER CAPACITY"
        : p.loadPct > 85
        ? "TIGHT LOAD"
        : p.totalCap === 0
        ? "NO SOURCE"
        : "HEALTHY";

      // 1. Summary Banner
      const banner = document.createElement("div");
      banner.className = `rating-banner ${tone}`;
      banner.innerHTML = `
        <div class="rating-banner-top">
          <span class="harmony-score-big">${p.totalDraw.toFixed(1)} / ${p.totalCap.toFixed(1)} kW</span>
          <span class="harmony-label-tag">${statusTag}</span>
        </div>
        <div class="harmony-meter-wrap" title="Keep load ≤ 85% with 0 overloads for +6 Harmony">
          <div class="progress-track">
            <div class="progress-fill ${fillClass}" style="width:${barPct}%"></div>
          </div>
          <span class="harmony-threshold-tick" style="left:85%" aria-hidden="true"></span>
          <span class="harmony-threshold-label" style="left:85%">85% Buffer</span>
        </div>
        <div class="contract-status-txt">
          ${p.totalCap > 0 ? `${p.loadPct}% load · ${p.headroom >= 0 ? `${p.headroom.toFixed(1)} kW headroom` : `${Math.abs(p.headroom).toFixed(1)} kW deficit`}` : "Wire the Wall Socket or a PDU/UPS to supply power."}
        </div>
        <div class="contract-status-txt">
          Est. electricity: <strong>-${formatMoney(p.monthlyElectricity)}/mo</strong> (${formatMoney(p.ratePerKwMonth)}/kW·mo)
        </div>
      `;
      root.appendChild(banner);

      // 2. Why Power Load Matters + Quick Overlay Button
      const impactSec = document.createElement("div");
      impactSec.className = "inspector-section";
      const harmonyTone = p.harmonyImpact > 0 ? "active" : p.harmonyImpact < 0 ? "warn" : "";
      const harmonyText = p.harmonyImpact > 0 ? `+${p.harmonyImpact}` : p.harmonyImpact < 0 ? `−${Math.abs(p.harmonyImpact)}` : "0";
      impactSec.innerHTML = `
        <span class="section-label">HOW POWER IMPACTS YOUR SANCTUARY</span>
        <div class="harmony-benefit-row ${harmonyTone}">
          <span>Harmony Impact</span>
          <span class="harmony-benefit-val">${harmonyText} Harmony</span>
        </div>
        <div class="contract-status-txt">
          ≤ 85% load &amp; 0 overloads = <strong>+6</strong> Harmony. Overloads cause <strong>2.2×</strong> wear, <strong>−12</strong> Harmony (−4 extra per circuit), and fail <em>0 Overloads</em> contracts.
        </div>
        <div class="power-cat-grid">
          <div class="kv-box">
            <span class="kv-label">SERVERS</span>
            <span class="kv-val">${p.serverDraw.toFixed(2)} kW</span>
          </div>
          <div class="kv-box">
            <span class="kv-label">COOLING</span>
            <span class="kv-val">${p.coolingDraw.toFixed(2)} kW</span>
          </div>
          <div class="kv-box">
            <span class="kv-label">OTHER GEAR</span>
            <span class="kv-val">${p.otherDraw.toFixed(2)} kW</span>
          </div>
          <div class="kv-box">
            <span class="kv-label">PLANT SAVINGS</span>
            <span class="kv-val positive">−${p.comboSavingsKw.toFixed(2)} kW</span>
          </div>
        </div>
      `;
      const btnOverlay = document.createElement("button");
      btnOverlay.type = "button";
      btnOverlay.className = `action-btn ${GameState.showPowerOverlay ? "primary" : ""}`;
      btnOverlay.innerHTML = `<span>${GameState.showPowerOverlay ? "Hide Power Grid Overlay" : "Show Power Grid Overlay"}</span><kbd>P</kbd>`;
      btnOverlay.addEventListener("click", () => {
        if (V.InputController) V.InputController.togglePowerOverlay();
        this.renderPowerPanel();
      });
      impactSec.appendChild(btnOverlay);
      root.appendChild(impactSec);

      // 3. Consumers (What Draws Power)
      const consSec = document.createElement("div");
      consSec.className = "inspector-section";
      consSec.innerHTML = `<span class="section-label">WHAT DRAWS POWER (${p.consumers.length})</span>`;
      if (p.consumers.length === 0) {
        const empty = document.createElement("div");
        empty.className = "contract-status-txt";
        empty.textContent = "No power-drawing equipment placed yet.";
        consSec.appendChild(empty);
      } else {
        const list = document.createElement("div");
        list.className = "harmony-factor-list";
        p.consumers.forEach((c) => {
          const tags = [];
          tags.push(`Base ${c.baseDraw.toFixed(1)} kW`);
          if (c.lvlPct > 0) tags.push(`Lv.${c.level} +${c.lvlPct}%`);
          if (c.cpuUtil !== null && c.powered) tags.push(`CPU ${c.cpuUtil}% (×${c.loadFactor.toFixed(2)})`);
          if (c.comboPct !== 0) tags.push(`${c.comboName} ${c.comboPct > 0 ? `+${c.comboPct}` : c.comboPct}%`);
          if (c.brownoutPct !== null) tags.push(`Brownout ${c.brownoutPct}%`);
          if (!c.powered) {
            tags.push(c.powerIssue === "no_source" ? "No power source on circuit" : "Unwired — 0 kW");
          } else if (c.powerIssue === "overload") {
            tags.push(`Circuit #${c.circuitId} OVERLOAD`);
          } else if (c.circuitId) {
            tags.push(`Circuit #${c.circuitId}`);
          }

          const row = document.createElement("div");
          const cls = !c.powered ? "neutral" : c.powerIssue === "overload" || c.powerIssue === "brownout" ? "neg" : "pos";
          row.className = `harmony-factor-row ${cls}`;
          row.innerHTML = `
            <div class="harmony-factor-top">
              <span class="harmony-factor-name">${c.name}</span>
              <span class="harmony-factor-val ${!c.powered ? "neutral" : c.powerIssue ? "neg" : "teal"}">${c.powered ? `${c.drawKw.toFixed(2)} kW` : "OFF"}</span>
            </div>
            <div class="harmony-factor-detail">${tags.join(" · ")}</div>
          `;
          list.appendChild(row);
        });
        consSec.appendChild(list);
      }
      root.appendChild(consSec);

      // 4. Capacity Sources (What Supplies Power)
      const prodSec = document.createElement("div");
      prodSec.className = "inspector-section";
      prodSec.innerHTML = `<span class="section-label">POWER CAPACITY SOURCES (${p.producers.length})</span>`;
      if (p.producers.length === 0) {
        const empty = document.createElement("div");
        empty.className = "contract-status-txt";
        empty.textContent = "No power sources found.";
        prodSec.appendChild(empty);
      } else {
        const list = document.createElement("div");
        list.className = "harmony-factor-list";
        p.producers.forEach((s) => {
          const detailParts = [`Base +${s.baseCap.toFixed(1)} kW`];
          if (s.lvlPct > 0) detailParts.push(`Lv.${s.level} +${s.lvlPct}%`);
          detailParts.push(s.powered ? `Wired (Circuit #${s.circuitId})` : "Unwired — connect wire to activate!");
          const row = document.createElement("div");
          row.className = `harmony-factor-row ${s.powered ? "pos" : "neg"}`;
          row.innerHTML = `
            <div class="harmony-factor-top">
              <span class="harmony-factor-name">${s.name}</span>
              <span class="harmony-factor-val ${s.powered ? "pos" : "neg"}">${s.powered ? `+${s.capKw.toFixed(1)} kW` : `0 / ${s.potentialCapKw.toFixed(1)}`}</span>
            </div>
            <div class="harmony-factor-detail">${detailParts.join(" · ")}</div>
          `;
          list.appendChild(row);
        });
        prodSec.appendChild(list);
      }
      root.appendChild(prodSec);

      // 5. Wire Circuits
      const circSec = document.createElement("div");
      circSec.className = "inspector-section";
      circSec.innerHTML = `<span class="section-label">WIRE CIRCUITS (${p.circuits.length})</span>`;
      if (p.circuits.length === 0) {
        const empty = document.createElement("div");
        empty.className = "contract-status-txt";
        empty.textContent = "No wires laid yet. Select Wire (W) to connect the Wall Socket to your gear.";
        circSec.appendChild(empty);
      } else {
        const list = document.createElement("div");
        list.className = "harmony-factor-list";
        p.circuits.forEach((c) => {
          const statusLabel = c.status === "ok" ? "OK" : c.status === "no_source" ? "NO SOURCE" : c.status.toUpperCase();
          const wireKind = c.hasCopper ? "Copper (6 kW max)" : "Heavy-Watt (18 kW max)";
          const cCol = c.status === "overload" ? PALETTE.danger : c.status === "no_source" ? "#707982" : getCircuitColor(c.id);
          const row = document.createElement("div");
          row.className = `harmony-factor-row ${c.status === "ok" ? "pos" : "neg"}`;
          row.style.borderLeftColor = cCol;
          row.innerHTML = `
            <div class="harmony-factor-top">
              <span class="harmony-factor-name">
                <i class="circuit-dot" style="background:${cCol}"></i>
                Circuit #${c.id}
                <span class="harmony-cap-tag">${statusLabel}</span>
              </span>
              <span class="harmony-factor-val ${c.status === "ok" ? "pos" : "neg"}">${c.load.toFixed(1)} / ${c.wireLimit.toFixed(0)} kW</span>
            </div>
            <div class="harmony-factor-detail">${wireKind} · Source cap ${c.capacity.toFixed(1)} kW · ${c.consumerCount} load${c.consumerCount === 1 ? "" : "s"}, ${c.producerCount} source${c.producerCount === 1 ? "" : "s"}</div>
          `;
          list.appendChild(row);
        });
        circSec.appendChild(list);
      }
      root.appendChild(circSec);

      // 6. Actionable Tips & Formula Note
      const tips = [];
      if (p.unpoweredProducers > 0) {
        tips.push(`${p.unpoweredProducers} power source${p.unpoweredProducers > 1 ? "s are" : " is"} unwired. Connect a wire tile to unlock its kW capacity.`);
      }
      if (p.overloadCount > 0) {
        tips.push(`${p.overloadCount} circuit${p.overloadCount > 1 ? "s exceed" : " exceeds"} wire limits. Any single Copper tile caps the entire circuit at 6 kW—upgrade all tiles on it to Heavy-Watt (18 kW) or split it.`);
      }
      if (p.brownoutCount > 0 || overCap) {
        tips.push("Load exceeds generator capacity. Add or upgrade a Distribution Cabinet / UPS Bank to restore full speed.");
      }
      if (p.unpoweredConsumers > 0) {
        tips.push(`${p.unpoweredConsumers} device${p.unpoweredConsumers > 1 ? "s are" : " is"} offline (0 kW draw). Wire them to a circuit with a power source.`);
      }
      if (p.totalCap > 0 && !overCap && p.overloadCount === 0 && p.loadPct > 85) {
        tips.push("Load is above 85% of capacity. Adding capacity restores the +6 Harmony buffer.");
      }
      if (p.serverDraw > 0 && p.comboSavingsKw === 0) {
        tips.push("Some rack-top plant combos reduce server power draw (up to −15%) and electricity costs.");
      }

      const tipSec = document.createElement("div");
      tipSec.className = "inspector-section";
      tipSec.innerHTML = `<span class="section-label">WHAT CHANGES POWER LOAD</span>`;
      const tipList = document.createElement("div");
      tipList.className = "harmony-tip-list";
      if (tips.length > 0) {
        tips.slice(0, 3).forEach((t) => {
          const item = document.createElement("div");
          item.className = "harmony-tip";
          item.textContent = t;
          tipList.appendChild(item);
        });
      }
      const rules = document.createElement("div");
      rules.className = "contract-status-txt";
      rules.innerHTML =
        "<strong>Formula:</strong> Servers fluctuate with CPU (0.72×–1.17×). Upgrades raise draw by <strong>+22%/lvl</strong> and source capacity by <strong>+28%/lvl</strong>. Rack-top combos can lower draw.";
      tipSec.append(tipList, rules);
      root.appendChild(tipSec);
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
