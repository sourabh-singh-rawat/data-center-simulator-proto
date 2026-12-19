/* ==========================================================================
   VERDANT RACK — GameState, Adjacency, Thermal Zones, Contracts & Placement
   ========================================================================== */
(function (V) {
  "use strict";
  const {
    CONFIG,
    SEASONS,
    EQUIPMENT_CATALOG,
    LOAN_OPTIONS,
    SETUP_CATALOG,
    SETUP_PRESETS,
    WIRE_TYPES,
    CONTRACT_CATALOG,
    PLANT_TOPPER_TYPES,
    getRackPlantCombo,
    detectDefaultCurrency,
    formatMoney,
    isBotanicalType,
    isComfortFurnType,
    IsoMath,
  } = V;

  /* ------------------------------------------------------------------------
     5. GameState & Initial Cozy Botanical Data Center Layout
     ------------------------------------------------------------------------ */
  function createInitialEntities() {
    // Room starts empty of equipment except the built-in Utility Wall Socket on the back wall
    const wallSocket = {
      id: "ent_1",
      typeId: "wall_socket",
      gx: 8,
      gy: 0,
      rot: 0,
      level: 1,
      maintenance: 100,
      cpuUtil: 0,
      memUtil: 0,
      powerDraw: 0,
      heatOutputActual: 0.4,
      localTemp: CONFIG.AMBIENT_OUTDOOR_TEMP,
      zoneTemp: CONFIG.AMBIENT_OUTDOOR_TEMP,
      installedDay: 1,
      adjEffects: [],
      adjHarmony: 0,
      adjCooling: 0,
      adjSynergyBonus: 0,
      powered: false,
      powerIssue: "no_wire",
      circuitId: null,
      circuit: null,
      topPlant: null,
      combo: null,
    };
    return { nextId: 2, list: [wallSocket] };
  }

  function createInitialWires() {
    const N = CONFIG.GRID_SIZE;
    return Array.from({ length: N }, () => Array(N).fill(null));
  }

  function createAllAvailableContracts() {
    return CONTRACT_CATALOG.map((tpl, idx) => ({
      ...tpl,
      instanceId: `con_init_${idx + 1}`,
    }));
  }

  const initData = createInitialEntities();


  const AdjacencySystem = {
    getLinksForTile(typeId, gx, gy, ignoreId = null) {
      const def = EQUIPMENT_CATALOG[typeId];
      if (!def) return [];
      const links = [];

      for (const other of GameState.entities) {
        if (ignoreId && other.id === ignoreId) continue;
        const dx = Math.abs(other.gx - gx);
        const dy = Math.abs(other.gy - gy);
        if (dx === 0 && dy === 0) continue;
        if (dx > 1 || dy > 1) continue; // 8-tile immediate neighborhood

        const oDef = EQUIPMENT_CATALOG[other.typeId];

        // Server <-> Plant / Moss Bio-Filter
        if (def.category === "servers" && isBotanicalType(other.typeId)) {
          const coolVal = other.typeId === "cool_passive" || other.typeId === "dec_terrarium" ? 1.3 : 0.9;
          links.push({ target: other, kind: "cool", label: `-${coolVal}°C Flora`, coolBonus: coolVal, harmonyBonus: 4 });
        } else if (isBotanicalType(typeId) && oDef.category === "servers") {
          const coolVal = typeId === "cool_passive" || typeId === "dec_terrarium" ? 1.3 : 0.9;
          links.push({ target: other, kind: "cool", label: `-${coolVal}°C Flora`, coolBonus: coolVal, harmonyBonus: 4 });
        }

        // Server <-> Active Chiller
        if (def.category === "servers" && other.typeId === "cool_unit") {
          links.push({ target: other, kind: "cool", label: `-2.2°C Draft`, coolBonus: 2.2 });
        } else if (typeId === "cool_unit" && oDef.category === "servers") {
          links.push({ target: other, kind: "cool", label: `-2.2°C Draft`, coolBonus: 2.2 });
        }

        // Server <-> Networking Hub / Switch
        if (def.category === "servers" && oDef.category === "networking") {
          const syn = other.typeId === "net_core" ? 0.12 : 0.06;
          links.push({ target: other, kind: "good", label: `+${Math.round(syn * 100)}% Uplinks`, revBonus: syn });
        } else if (def.category === "networking" && oDef.category === "servers") {
          const syn = typeId === "net_core" ? 0.12 : 0.06;
          links.push({ target: other, kind: "good", label: `+${Math.round(syn * 100)}% Uplinks`, revBonus: syn });
        }

        // Server <-> Desk/Rug Acoustic Noise Penalty
        if (def.category === "servers" && isComfortFurnType(other.typeId)) {
          links.push({ target: other, kind: "warn", label: `Noise (-6 Harmony)`, harmonyBonus: -6 });
        } else if (isComfortFurnType(typeId) && oDef.category === "servers") {
          links.push({ target: other, kind: "warn", label: `Noise (-6 Harmony)`, harmonyBonus: -6 });
        }
      }
      return links;
    },

    evaluateAll() {
      let totalHarmonyDelta = 0;
      let floraBonus = 0;
      let floraPairs = 0;
      let noisePenalty = 0;
      let noisePairs = 0;
      const seenPairs = new Set();

      for (const ent of GameState.entities) {
        const links = this.getLinksForTile(ent.typeId, ent.gx, ent.gy, ent.id);
        ent.adjCooling = 0;
        ent.adjRevBonus = 0;
        ent.adjEffects = [];

        for (const lk of links) {
          const oDef = EQUIPMENT_CATALOG[lk.target.typeId];
          if (lk.coolBonus) ent.adjCooling += lk.coolBonus;
          if (lk.revBonus) ent.adjRevBonus += lk.revBonus;
          ent.adjEffects.push({
            kind: lk.kind,
            text: `${lk.label} (${oDef.name})`,
          });

          if (lk.harmonyBonus) {
            const pairKey = [ent.id, lk.target.id].sort().join("|");
            if (!seenPairs.has(pairKey)) {
              seenPairs.add(pairKey);
              totalHarmonyDelta += lk.harmonyBonus;
              if (lk.harmonyBonus > 0) {
                floraBonus += lk.harmonyBonus;
                floraPairs += 1;
              } else {
                noisePenalty += Math.abs(lk.harmonyBonus);
                noisePairs += 1;
              }
            }
          }
        }
      }
      return {
        total: totalHarmonyDelta,
        floraBonus,
        floraPairs,
        noisePenalty,
        noisePairs,
      };
    },
  };

  const GameState = {
    money: CONFIG.STARTING_MONEY,
    currency: detectDefaultCurrency(),
    day: 1,
    hour: 9.0,
    season: SEASONS[0],
    outdoorTemp: 19.5,
    paused: true,
    roundPhase: "setup", // "setup" | "running"
    setupOpen: true,
    selectedLoanId: "standard",
    loanRate: CONFIG.LOAN_INTEREST_RATE,
    setupPicks: {},
    speed: 1,
    roomTemp: 22.2,
    maxZoneTemp: 24.0,
    maxServerTemp: 24.0,
    tempGrid: Array.from({ length: CONFIG.GRID_SIZE }, () =>
      Array(CONFIG.GRID_SIZE).fill(CONFIG.AMBIENT_OUTDOOR_TEMP)
    ),
    harmony: 82,
    harmonyLabel: "Harmonious Sanctuary",
    harmonyBreakdown: null,
    harmonyOpen: false,
    powerBreakdown: null,
    powerOpen: false,
    monthlyRevenue: 0,
    monthlyElectricity: 0,
    totalPowerDraw: 0,
    totalPowerCapacity: 0,
    totalHeat: 0,
    totalCooling: 0,
    networkSynergy: 1,
    maintenanceWearFactor: 1,

    entities: initData.list,
    nextEntitySeq: initData.nextId,
    wireGrid: createInitialWires(),
    circuitGrid: Array.from({ length: CONFIG.GRID_SIZE }, () => Array(CONFIG.GRID_SIZE).fill(-1)),
    circuits: [],

    // Bank Loan State (Starting capital is borrowed and accrues periodic interest)
    loanPrincipal: CONFIG.STARTING_MONEY,
    loanBillDue: Math.round(CONFIG.STARTING_MONEY * CONFIG.LOAN_INTEREST_RATE),
    loanBillPaid: false,
    loanNextDueDay: 1 + CONFIG.LOAN_INTERVAL_DAYS,
    totalInterestPaid: 0,
    bankOpen: false,
    ledgerOpen: false,
    ledgerFilter: "all", // "all" | "income" | "expense"
    ledger: [],
    nextLedgerSeq: 1,
    rating: CONFIG.STARTING_RATING,
    gameOver: false,
    gameOverKind: null, // "foreclosure" | "blacklist"
    gameOverReason: "",
    clientsCompleted: 0,

    // Contracts State (Start with 0 clients -> $0 revenue; all clients visible)
    maxActiveContracts: 3,
    contractsOpen: false,
    activeContracts: [],
    availableContracts: createAllAvailableContracts(),
    nextContractSeq: 20,

    // Tool & UI State
    tool: "select", // "select" | "build" | "wire" | "demolish"
    wireType: "copper", // "copper" | "heavy"
    activeCategory: "servers",
    buildTypeId: "rack_blade",
    previewRot: 0,
    selectedId: null,
    hoverTile: null,
    showAirflow: true,
    showPowerOverlay: false,
    showThermal: false,
    showGrid: false,
    buildCollapsed: false,

    // Camera pan/zoom state
    camera: { x: 0, y: 0, zoom: 1 },
  };

  const LedgerSystem = {
    LABELS: {
      loan: "Bank & Loan",
      build: "Equipment",
      wire: "Power Grid",
      upgrade: "Upgrades",
      maint: "Maintenance",
      client: "Clients",
      utility: "Electricity",
    },

    _timestamp() {
      const hh = String(Math.floor(GameState.hour)).padStart(2, "0");
      const mm = GameState.hour % 1 >= 0.5 ? "30" : "00";
      return `Day ${GameState.day} · ${hh}:${mm}`;
    },

    reset(initialLoanUsd, label = "Opening Bank Loan Proceeds") {
      GameState.money = initialLoanUsd;
      GameState.ledger = [];
      GameState.nextLedgerSeq = 1;
      if (initialLoanUsd > 0) {
        GameState.ledger.push({
          id: GameState.nextLedgerSeq++,
          day: GameState.day,
          time: this._timestamp(),
          category: "loan",
          title: label,
          amount: initialLoanUsd,
          balance: initialLoanUsd,
          coalesceKey: null,
        });
      }
    },

    transact(deltaUsd, { category = "build", title = "Transaction", coalesceKey = null } = {}) {
      if (!deltaUsd || Math.abs(deltaUsd) < 1e-6) return;
      GameState.money += deltaUsd;
      const ts = this._timestamp();

      if (coalesceKey) {
        const existing = GameState.ledger.find((e) => e.coalesceKey === coalesceKey);
        if (existing) {
          existing.amount += deltaUsd;
          existing.balance = GameState.money;
          existing.time = ts;
          return;
        }
      }

      GameState.ledger.unshift({
        id: GameState.nextLedgerSeq++,
        day: GameState.day,
        time: ts,
        category,
        title,
        amount: deltaUsd,
        balance: GameState.money,
        coalesceKey,
      });

      if (GameState.ledger.length > 350) {
        GameState.ledger.pop();
      }
    },

    getTotals() {
      let income = 0;
      let expense = 0;
      for (const entry of GameState.ledger) {
        if (entry.amount >= 0) income += entry.amount;
        else expense += Math.abs(entry.amount);
      }
      return {
        income,
        expense,
        net: income - expense,
        count: GameState.ledger.length,
      };
    },
  };

  // Seed opening initial loan ledger entry on load
  LedgerSystem.reset(CONFIG.STARTING_MONEY, "Initial Sanctuary Loan");

  const RatingSystem = {
    getLabel(rating = GameState.rating) {
      if (rating <= CONFIG.BLACKLIST_RATING) return "Blacklisted";
      if (rating >= 4.5) return "Elite Host";
      if (rating >= 3.5) return "Trusted";
      if (rating >= 2.2) return "Fair";
      return "Probation";
    },

    getRevenueMultiplier() {
      return GameState.rating >= 4.5 ? 1.1 : 1.0;
    },

    adjust(delta, reason = null) {
      if (GameState.gameOver || !delta) return;
      const next = Math.max(0, Math.min(CONFIG.MAX_RATING, GameState.rating + delta));
      GameState.rating = Math.round(next * 100) / 100;

      if (GameState.rating <= CONFIG.BLACKLIST_RATING) {
        GameState.gameOver = true;
        GameState.gameOverKind = "blacklist";
        GameState.paused = true;
        GameState.gameOverReason =
          reason ||
          `Operator rating plummeted to ${GameState.rating.toFixed(1)}★ after repeated SLA breaches. Clients have blacklisted your data center from the compute network.`;
        if (V.UIManager) {
          V.UIManager.updateAll();
          V.UIManager.renderGameOver();
        }
      }
    },
  };

  const ContractSystem = {
    checkReqs(contract) {
      const reqs = contract.reqs || {};
      const servers = GameState.entities.filter(
        (e) => EQUIPMENT_CATALOG[e.typeId].category === "servers" && e.powered
      );
      const tensors = servers.filter((e) => e.typeId === "rack_ai");
      const storages = servers.filter((e) => e.typeId === "rack_storage");
      const overloadCount = GameState.circuits.filter((c) => c.status === "overload").length;
      const unmet = [];

      if (reqs.minServers && servers.length < reqs.minServers) {
        unmet.push(`Need ${reqs.minServers} Powered Servers (${servers.length}/${reqs.minServers})`);
      }
      if (reqs.minTensor && tensors.length < reqs.minTensor) {
        unmet.push(`Need ${reqs.minTensor} Powered Tensor Rack`);
      }
      if (reqs.minStorage && storages.length < reqs.minStorage) {
        unmet.push(`Need ${reqs.minStorage} Powered Storage Rack`);
      }
      if (reqs.maxTemp && GameState.maxServerTemp > reqs.maxTemp) {
        unmet.push(`Peak Temp ${GameState.maxServerTemp.toFixed(1)}° > ${reqs.maxTemp}°C`);
      }
      if (reqs.minHarmony && GameState.harmony < reqs.minHarmony) {
        unmet.push(`Harmony ${GameState.harmony} < ${reqs.minHarmony}`);
      }
      if (reqs.noOverload && overloadCount > 0) {
        unmet.push(`Wire Overload Active`);
      }
      return { met: unmet.length === 0, unmet };
    },

    accept(instanceId) {
      if (GameState.gameOver) return;
      if (GameState.activeContracts.length >= GameState.maxActiveContracts) {
        V.UIManager.toast(`Max ${GameState.maxActiveContracts} active contracts at once.`, "warn");
        return;
      }
      const idx = GameState.availableContracts.findIndex((c) => c.instanceId === instanceId);
      if (idx === -1) return;
      const [picked] = GameState.availableContracts.splice(idx, 1);
      const status = this.checkReqs(picked);
      GameState.activeContracts.push({
        ...picked,
        progressDays: 0,
        slaIntegrity: 100,
        slaMet: status.met,
        unmetReasons: status.unmet,
      });
      this.refillPool();
      SimulationEngine.recomputeMetrics(0);
      V.UIManager.updateAll();
      V.UIManager.toast(`Signed ${picked.tierLabel} client: ${picked.title}`);
    },

    abandon(instanceId) {
      const idx = GameState.activeContracts.findIndex((c) => c.instanceId === instanceId);
      if (idx === -1) return;
      const [removed] = GameState.activeContracts.splice(idx, 1);
      this.refillPool();
      RatingSystem.adjust(
        -0.4,
        `Early termination of "${removed.title}" dropped your operator rating to ${Math.max(0, GameState.rating - 0.4).toFixed(1)}★ and triggered a client blacklist.`
      );
      if (GameState.gameOver) return;
      SimulationEngine.recomputeMetrics(0);
      V.UIManager.updateAll();
      V.UIManager.toast(`Dropped ${removed.title} (-0.4★ Rating)`, "warn");
    },

    refillPool() {
      const activeIds = new Set(GameState.activeContracts.map((c) => c.id));
      const existingAvailIds = new Set(GameState.availableContracts.map((c) => c.id));
      const tierOrder = { small: 0, studio: 1, cloud: 2 };

      for (const tpl of CONTRACT_CATALOG) {
        if (!activeIds.has(tpl.id) && !existingAvailIds.has(tpl.id)) {
          GameState.availableContracts.push({
            ...tpl,
            instanceId: `con_${GameState.nextContractSeq++}`,
          });
        }
      }
      GameState.availableContracts.sort((a, b) => (tierOrder[a.tier] || 0) - (tierOrder[b.tier] || 0));
    },

    getClientRevenueMultiplier() {
      const servers = GameState.entities.filter(
        (e) => EQUIPMENT_CATALOG[e.typeId].category === "servers" && e.powered
      );
      if (servers.length === 0) return 0;
      let comboSum = 0;
      let adjSum = 0;
      for (const s of servers) {
        const combo = getRackPlantCombo(s.typeId, s.topPlant);
        if (combo) comboSum += combo.computeBonus || 0;
        adjSum += s.adjRevBonus || 0;
      }
      const avgCombo = comboSum / servers.length;
      const avgAdj = adjSum / servers.length;
      const greenPremium = GameState.harmony >= 75 ? 1.12 : 1.0;
      const repBonus = RatingSystem.getRevenueMultiplier();
      return GameState.networkSynergy * (1 + avgCombo + avgAdj) * greenPremium * repBonus;
    },

    step(deltaHours) {
      const mult = this.getClientRevenueMultiplier();
      let activeDailySum = 0;
      let earnedThisTick = 0;
      const completed = [];
      const breached = [];

      let healthyCount = 0;
      let breachCount = 0;

      for (const c of GameState.activeContracts) {
        const res = this.checkReqs(c);
        c.slaMet = res.met;
        c.unmetReasons = res.unmet;
        c.effectiveDailyPay = res.met ? Math.round(c.dailyPay * mult) : 0;

        if (res.met) {
          activeDailySum += c.effectiveDailyPay;
          healthyCount++;
          if (deltaHours > 0) {
            c.slaIntegrity = Math.min(100, c.slaIntegrity + 4.5 * deltaHours);
            const dDays = deltaHours / 24;
            c.progressDays += dDays;
            earnedThisTick += c.effectiveDailyPay * dDays;
            if (c.progressDays >= c.durationDays) {
              completed.push(c);
            }
          }
        } else if (deltaHours > 0) {
          breachCount++;
          // Strict SLA breach drain (~5.5 game hours grace before contract is terminated)
          c.slaIntegrity = Math.max(0, c.slaIntegrity - 18 * deltaHours);
          if (c.slaIntegrity <= 0) {
            breached.push(c);
          }
        }
      }

      GameState.monthlyRevenue = Math.round(activeDailySum * 30);

      if (earnedThisTick > 0) {
        LedgerSystem.transact(earnedThisTick, {
          category: "client",
          title: `Hosting Stipends (Day ${GameState.day})`,
          coalesceKey: `stipend_d${GameState.day}`,
        });
      }

      // Continuous rating drift from uptime vs. SLA failures while hosting clients
      if (deltaHours > 0 && GameState.activeContracts.length > 0) {
        if (breachCount > 0) {
          const overloadPenalty = GameState.circuits.some((x) => x.status === "overload") ? 0.04 : 0;
          RatingSystem.adjust(
            -(0.08 * breachCount + overloadPenalty) * deltaHours,
            `Prolonged SLA outage & instability dropped your rating to ≤ ${CONFIG.BLACKLIST_RATING.toFixed(1)}★. Clients blacklisted your facility.`
          );
          if (GameState.gameOver) return;
        } else if (healthyCount > 0) {
          RatingSystem.adjust(0.03 * healthyCount * (deltaHours / 24));
        }
      }

      const tierPenalty = { small: 0.7, studio: 0.9, cloud: 1.15 };
      for (const lost of breached) {
        const idx = GameState.activeContracts.findIndex((c) => c.instanceId === lost.instanceId);
        if (idx !== -1) GameState.activeContracts.splice(idx, 1);
        this.refillPool();
        const loss = tierPenalty[lost.tier] || 0.85;
        V.UIManager.toast(`SLA Breached! ${lost.client} cancelled ${lost.title} (-${loss.toFixed(1)}★)`, "error");
        RatingSystem.adjust(
          -loss,
          `${lost.client} blacklisted your sanctuary after an SLA breach dropped your rating to ≤ ${CONFIG.BLACKLIST_RATING.toFixed(1)}★.`
        );
        if (GameState.gameOver) return;
      }

      const tierReward = { small: 0.35, studio: 0.45, cloud: 0.6 };
      for (const done of completed) {
        const idx = GameState.activeContracts.findIndex((c) => c.instanceId === done.instanceId);
        if (idx !== -1) GameState.activeContracts.splice(idx, 1);
        LedgerSystem.transact(done.completionBonus, {
          category: "client",
          title: `Contract Bonus · ${done.title}`,
        });
        GameState.clientsCompleted += 1;
        const gain = tierReward[done.tier] || 0.4;
        RatingSystem.adjust(gain);
        this.refillPool();
        V.UIManager.toast(`Contract Complete: ${done.title} (+${formatMoney(done.completionBonus)}, +${gain.toFixed(2)}★)`);
      }

      if (completed.length > 0 || breached.length > 0) {
        V.UIManager.renderContractsPanel();
      }
    },
  };

  const BankSystem = {
    payInterestBill() {
      if (GameState.gameOver || GameState.loanPrincipal <= 0 || GameState.loanBillPaid) return;
      const due = GameState.loanBillDue;
      if (GameState.money < due) {
        V.UIManager.toast(`Need ${formatMoney(due)} to pay interest bill.`, "warn");
        return;
      }
      LedgerSystem.transact(-due, { category: "loan", title: "Bank Interest Payment" });
      GameState.totalInterestPaid += due;
      GameState.loanBillPaid = true;
      V.UIManager.toast(`Paid bank interest (-${formatMoney(due)})`);
      V.UIManager.updateAll();
    },

    repayPrincipal(usdAmount) {
      if (GameState.gameOver || GameState.loanPrincipal <= 0) return;
      const pay = Math.min(GameState.loanPrincipal, usdAmount);
      if (GameState.money < pay) {
        V.UIManager.toast(`Insufficient funds to repay ${formatMoney(pay)}.`, "warn");
        return;
      }
      LedgerSystem.transact(-pay, { category: "loan", title: "Repaid Loan Principal" });
      GameState.loanPrincipal -= pay;
      if (GameState.loanPrincipal <= 0) {
        GameState.loanPrincipal = 0;
        GameState.loanBillDue = 0;
        GameState.loanBillPaid = true;
        V.UIManager.toast("Loan fully repaid! Your sanctuary is Debt-Free!");
      } else {
        if (!GameState.loanBillPaid) {
          const rate = GameState.loanRate || CONFIG.LOAN_INTEREST_RATE;
          GameState.loanBillDue = Math.max(10, Math.round(GameState.loanPrincipal * rate));
        }
        V.UIManager.toast(`Repaid ${formatMoney(pay)} loan principal!`);
      }
      V.UIManager.updateAll();
    },

    onDayAdvance() {
      if (GameState.gameOver || GameState.loanPrincipal <= 0) return;
      if (GameState.day < GameState.loanNextDueDay) return;

      if (!GameState.loanBillPaid) {
        if (GameState.money >= GameState.loanBillDue) {
          LedgerSystem.transact(-GameState.loanBillDue, {
            category: "loan",
            title: `Auto-Drafted Interest (Day ${GameState.day})`,
          });
          GameState.totalInterestPaid += GameState.loanBillDue;
          V.UIManager.toast(`Auto-paid Bank Interest (-${formatMoney(GameState.loanBillDue)})`);
        } else {
          // Missed deadline without enough funds -> Bank Foreclosure (Game Over!)
          GameState.gameOver = true;
          GameState.gameOverKind = "foreclosure";
          GameState.paused = true;
          GameState.gameOverReason = `Bank interest of ${formatMoney(GameState.loanBillDue)} was due on Day ${GameState.loanNextDueDay}, and your available funds (${formatMoney(Math.max(0, GameState.money))}) fell short.`;
          V.UIManager.updateAll();
          V.UIManager.renderGameOver();
          return;
        }
      }

      // Start next billing cycle
      const rate = GameState.loanRate || CONFIG.LOAN_INTEREST_RATE;
      GameState.loanNextDueDay += CONFIG.LOAN_INTERVAL_DAYS;
      GameState.loanBillDue = Math.max(10, Math.round(GameState.loanPrincipal * rate));
      GameState.loanBillPaid = false;
    },

    resetSanctuary() {
      const stdLoan = LOAN_OPTIONS.find((l) => l.id === "standard") || LOAN_OPTIONS[0];
      GameState.selectedLoanId = stdLoan.id;
      GameState.loanRate = stdLoan.rate;
      GameState.day = 1;
      GameState.hour = 9.0;
      LedgerSystem.reset(stdLoan.principal, `${stdLoan.name} Proceeds`);
      GameState.paused = true;
      GameState.roundPhase = "setup";
      GameState.setupOpen = true;
      GameState.setupPicks = {};
      GameState.speed = 1;
      const resetInit = createInitialEntities();
      GameState.entities = resetInit.list;
      GameState.nextEntitySeq = resetInit.nextId;
      GameState.wireGrid = createInitialWires();
      GameState.circuitGrid = Array.from({ length: CONFIG.GRID_SIZE }, () => Array(CONFIG.GRID_SIZE).fill(-1));
      GameState.circuits = [];
      GameState.tempGrid = Array.from({ length: CONFIG.GRID_SIZE }, () =>
        Array(CONFIG.GRID_SIZE).fill(CONFIG.AMBIENT_OUTDOOR_TEMP)
      );
      GameState.activeContracts = [];
      GameState.availableContracts = createAllAvailableContracts();
      GameState.contractsOpen = false;
      GameState.bankOpen = false;
      GameState.ledgerOpen = false;
      GameState.harmonyOpen = false;
      GameState.powerOpen = false;
      GameState.selectedId = null;
      GameState.tool = "select";
      GameState.loanPrincipal = stdLoan.principal;
      GameState.loanBillDue = Math.round(stdLoan.principal * stdLoan.rate);
      GameState.loanBillPaid = false;
      GameState.loanNextDueDay = 1 + CONFIG.LOAN_INTERVAL_DAYS;
      GameState.totalInterestPaid = 0;
      GameState.clientsCompleted = 0;
      GameState.rating = CONFIG.STARTING_RATING;
      GameState.gameOver = false;
      GameState.gameOverKind = null;
      GameState.gameOverReason = "";

      SimulationEngine.recomputeMetrics(0);
      V.WorldRenderer.renderEntities();
      V.WorldRenderer.renderCables();
      V.WorldRenderer.renderThermalOverlay();
      V.WorldRenderer.renderAdjacency();
      V.WorldRenderer.renderAirflow();
      V.WorldRenderer.renderLighting();
      V.UIManager.renderGameOver();
      V.UIManager.updateAll();
      V.UIManager.toast("Pick your initial sanctuary setup to begin a new round.");
    },
  };

  const SetupSystem = {
    getLoanOption() {
      return LOAN_OPTIONS.find((l) => l.id === GameState.selectedLoanId) || LOAN_OPTIONS[1] || LOAN_OPTIONS[0];
    },

    getSummary() {
      const loan = this.getLoanOption();
      let totalCost = 0;
      let powerDraw = 0;
      let powerCap = 8.0; // Built-in Wall Socket baseline
      let cooling = 4; // Natural window baseline
      let heat = 0.4;
      let itemCount = 0;
      let serverCount = 0;

      for (const spec of SETUP_CATALOG) {
        const qty = GameState.setupPicks[spec.id] || 0;
        if (qty <= 0) continue;
        totalCost += spec.price * qty;
        itemCount += qty;
        if (!spec.isWireBundle) {
          const def = EQUIPMENT_CATALOG[spec.typeId];
          if (def) {
            powerDraw += (def.powerDraw || 0) * qty;
            powerCap += (def.powerCapacity || 0) * qty;
            cooling += (def.coolingCapacity || 0) * qty;
            heat += (def.heatOutput || 0) * qty;
            if (def.category === "servers") serverCount += qty;
          }
        }
      }

      return {
        loan,
        budget: loan.principal,
        totalCost,
        remaining: loan.principal - totalCost,
        powerDraw,
        powerCap,
        cooling,
        heat,
        itemCount,
        serverCount,
      };
    },

    setLoanTier(loanId) {
      const opt = LOAN_OPTIONS.find((l) => l.id === loanId);
      if (!opt) return;
      GameState.selectedLoanId = opt.id;
      GameState.loanRate = opt.rate;
      // If current picks exceed the smaller loan budget, trim neatly
      let safety = 0;
      while (this.getSummary().totalCost > opt.principal && safety++ < 30) {
        const picked = Object.keys(GameState.setupPicks).find((k) => (GameState.setupPicks[k] || 0) > 0);
        if (!picked) break;
        GameState.setupPicks[picked] -= 1;
      }
      V.UIManager.renderSetupModal();
    },

    adjustPick(pickId, delta) {
      const spec = SETUP_CATALOG.find((s) => s.id === pickId);
      if (!spec) return;
      const cur = GameState.setupPicks[pickId] || 0;
      const next = Math.max(0, Math.min(spec.maxQty, cur + delta));
      if (next === cur) return;
      if (delta > 0) {
        const sum = this.getSummary();
        if (sum.remaining < spec.price) {
          V.UIManager.toast(`Insufficient opening budget for ${spec.name}.`, "warn");
          return;
        }
      }
      GameState.setupPicks[pickId] = next;
      V.UIManager.renderSetupModal();
    },

    applyPreset(presetId) {
      const preset = SETUP_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      const loan = this.getLoanOption();
      let spent = 0;
      const next = {};
      for (const [k, qty] of Object.entries(preset.picks)) {
        const spec = SETUP_CATALOG.find((s) => s.id === k);
        if (!spec) continue;
        let accepted = 0;
        for (let i = 0; i < qty; i++) {
          if (spent + spec.price <= loan.principal) {
            spent += spec.price;
            accepted++;
          }
        }
        if (accepted > 0) next[k] = accepted;
      }
      GameState.setupPicks = next;
      V.UIManager.renderSetupModal();
    },

    _wireManhattan(gx1, gy1, gx2, gy2) {
      let cx = gx1;
      let cy = gy1;
      GameState.wireGrid[cx][cy] = "copper";
      let guard = 0;
      while ((cx !== gx2 || cy !== gy2) && guard++ < 25) {
        if (cx !== gx2) cx += Math.sign(gx2 - cx);
        else if (cy !== gy2) cy += Math.sign(gy2 - cy);
        if (!GameState.wireGrid[cx][cy]) GameState.wireGrid[cx][cy] = "copper";
      }
    },

    commitSetup(startImmediately = false) {
      if (GameState.roundPhase !== "setup") return;
      const loan = this.getLoanOption();
      const freshInit = createInitialEntities();

      LedgerSystem.reset(loan.principal, `${loan.name} Proceeds`);
      GameState.loanPrincipal = loan.principal;
      GameState.loanRate = loan.rate;
      GameState.loanBillDue = Math.round(loan.principal * loan.rate);
      GameState.loanBillPaid = false;
      GameState.loanNextDueDay = 1 + CONFIG.LOAN_INTERVAL_DAYS;
      GameState.entities = freshInit.list;
      GameState.nextEntitySeq = freshInit.nextId;
      GameState.wireGrid = createInitialWires();
      GameState.circuitGrid = Array.from({ length: CONFIG.GRID_SIZE }, () => Array(CONFIG.GRID_SIZE).fill(-1));
      GameState.circuits = [];
      GameState.selectedId = null;

      let wiredBundle = false;
      const poweredTargets = [];

      for (const spec of SETUP_CATALOG) {
        const qty = GameState.setupPicks[spec.id] || 0;
        if (qty <= 0) continue;
        if (spec.isWireBundle) {
          if (GameState.money >= spec.price) {
            LedgerSystem.transact(-spec.price, { category: "wire", title: `Setup · ${spec.name}` });
            wiredBundle = true;
          }
          continue;
        }
        const def = EQUIPMENT_CATALOG[spec.typeId];
        if (!def) continue;
        for (let i = 0; i < qty; i++) {
          const slot = spec.slots[i];
          if (!slot) break;
          const [gx, gy] = slot;
          if (PlacementSystem.getEntityAt(gx, gy) || GameState.money < def.price) continue;
          LedgerSystem.transact(-def.price, { category: "build", title: `Setup · ${def.name}` });
          GameState.entities.push({
            id: `ent_${GameState.nextEntitySeq++}`,
            typeId: def.id,
            gx,
            gy,
            rot: spec.rot || 0,
            level: 1,
            maintenance: 100,
            cpuUtil: def.baseCpu || 0,
            memUtil: def.baseMem || 0,
            powerDraw: def.powerDraw || 0,
            heatOutputActual: def.heatOutput || 0,
            localTemp: CONFIG.AMBIENT_OUTDOOR_TEMP,
            zoneTemp: CONFIG.AMBIENT_OUTDOOR_TEMP,
            installedDay: 1,
            adjEffects: [],
            adjHarmony: 0,
            adjCooling: 0,
            adjSynergyBonus: 0,
            powered: def.powerDraw <= 0 && !def.powerCapacity,
            powerIssue: def.powerDraw > 0 || def.powerCapacity > 0 ? "no_wire" : null,
            circuitId: null,
            circuit: null,
            topPlant: null,
            combo: null,
          });
          if (def.powerDraw > 0 || def.powerCapacity > 0) {
            poweredTargets.push([gx, gy]);
          }
        }
      }

      if (wiredBundle && poweredTargets.length > 0) {
        for (const [tx, ty] of poweredTargets) {
          this._wireManhattan(8, 0, tx, ty);
        }
      }

      GameState.setupOpen = false;
      if (startImmediately) {
        GameState.roundPhase = "running";
        GameState.paused = false;
      } else {
        GameState.roundPhase = "setup";
        GameState.paused = true;
      }

      SimulationEngine.recomputeMetrics(0);
      V.WorldRenderer.renderEntities();
      V.WorldRenderer.renderCables();
      V.WorldRenderer.renderThermalOverlay();
      V.WorldRenderer.renderAdjacency();
      V.WorldRenderer.renderAirflow();
      V.WorldRenderer.renderLighting();
      V.UIManager.updateAll();

      if (startImmediately) {
        V.UIManager.toast("Round started! Day 1 is now live.");
      } else {
        V.UIManager.toast("Loadout staged! Arrange or wire freely, then press Start Round.");
      }
    },

    openSetup() {
      if (GameState.roundPhase !== "setup") return;
      GameState.setupOpen = true;
      V.UIManager.renderSetupModal();
    },

    startRound() {
      if (GameState.roundPhase === "running") return;
      GameState.setupOpen = false;
      GameState.roundPhase = "running";
      GameState.paused = false;
      SimulationEngine.recomputeMetrics(0);
      V.UIManager.updateAll();
      V.UIManager.toast("Round started! Day 1 is now live.");
    },
  };

  /* ------------------------------------------------------------------------
     6. PowerSystem (ONI-Style Wire Circuits), ThermalSystem & SimulationEngine
     ------------------------------------------------------------------------ */
  const PowerSystem = {
    evaluateCircuits() {
      const N = CONFIG.GRID_SIZE;
      const cGrid = Array.from({ length: N }, () => Array(N).fill(-1));
      const circuits = [];
      let wireHarmonyPenalty = 0;
      let heavyWireExposedCount = 0;

      // Map entities by coordinate for fast lookup
      const entByTile = new Map();
      for (const ent of GameState.entities) {
        entByTile.set(`${ent.gx},${ent.gy}`, ent);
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
          if (wType === "heavy" && !(gx >= 4 && gy <= 5)) {
            wireHarmonyPenalty += WIRE_TYPES.heavy.harmonyPenalty;
            heavyWireExposedCount += 1;
          }
          if (cGrid[gx][gy] !== -1) continue;

          const cid = circuits.length;
          const queue = [[gx, gy]];
          cGrid[gx][gy] = cid;
          const tiles = [];
          let hasCopper = false;
          let capacity = 0;
          let estLoad = 0;
          const producers = [];
          const consumers = [];

          while (queue.length > 0) {
            const [cx, cy] = queue.shift();
            const tWire = GameState.wireGrid[cx][cy];
            if (tWire === "copper") hasCopper = true;
            tiles.push([cx, cy]);

            const ent = entByTile.get(`${cx},${cy}`);
            if (ent) {
              const def = EQUIPMENT_CATALOG[ent.typeId];
              if (def.powerCapacity) {
                const lvlScale = 1 + (ent.level - 1) * 0.28;
                capacity += def.powerCapacity * lvlScale;
                producers.push(ent);
              }
              if (def.powerDraw > 0) {
                const lvlPowerScale = 1 + (ent.level - 1) * 0.22;
                const loadFactor = def.category === "servers" ? 0.72 + 0.45 * ((ent.cpuUtil || def.baseCpu || 60) / 100) : 1;
                estLoad += def.powerDraw * lvlPowerScale * loadFactor;
                consumers.push(ent);
              }
            }

            for (const [dx, dy] of dirs) {
              const nx = cx + dx;
              const ny = cy + dy;
              if (nx >= 0 && ny >= 0 && nx < N && ny < N && GameState.wireGrid[nx][ny] && cGrid[nx][ny] === -1) {
                cGrid[nx][ny] = cid;
                queue.push([nx, ny]);
              }
            }
          }

          const wireLimit = hasCopper ? WIRE_TYPES.copper.maxLoadKw : WIRE_TYPES.heavy.maxLoadKw;
          let status = "ok";
          let deficitRatio = 1.0;
          if (capacity <= 0) {
            status = "no_source";
            deficitRatio = 0;
          } else if (estLoad > capacity) {
            status = "brownout";
            deficitRatio = Math.max(0.35, capacity / estLoad);
          } else if (estLoad > wireLimit) {
            status = "overload";
          }

          circuits.push({
            id: cid + 1,
            tiles,
            hasCopper,
            wireLimit,
            capacity,
            load: estLoad,
            status,
            deficitRatio,
            producers,
            consumers,
          });
        }
      }

      // Assign circuit & power status back onto every entity
      for (const ent of GameState.entities) {
        const def = EQUIPMENT_CATALOG[ent.typeId];
        const w = GameState.wireGrid[ent.gx][ent.gy];
        const cidIdx = cGrid[ent.gx][ent.gy];
        const circuit = cidIdx >= 0 ? circuits[cidIdx] : null;

        ent.circuitId = circuit ? circuit.id : null;
        ent.circuit = circuit;

        if (def.powerDraw > 0) {
          if (!w) {
            ent.powered = false;
            ent.powerIssue = "no_wire";
          } else if (!circuit || circuit.capacity <= 0) {
            ent.powered = false;
            ent.powerIssue = "no_source";
          } else {
            ent.powered = true;
            ent.powerIssue = circuit.status === "ok" ? null : circuit.status;
          }
        } else if (def.powerCapacity > 0) {
          ent.powered = !!w;
          ent.powerIssue = !w ? "no_wire" : circuit && circuit.status !== "ok" ? circuit.status : null;
        } else {
          ent.powered = true;
          ent.powerIssue = null;
        }
      }

      GameState.circuitGrid = cGrid;
      GameState.circuits = circuits;
      GameState._heavyWireExposedCount = heavyWireExposedCount;
      return Math.round(wireHarmonyPenalty);
    },

    placeWire(gx, gy, wireType, silent = false) {
      if (gx < 0 || gy < 0 || gx >= CONFIG.GRID_SIZE || gy >= CONFIG.GRID_SIZE) return false;
      const existing = GameState.wireGrid[gx][gy];
      if (existing === wireType) return false;
      // Don't downgrade Heavy-Watt to Copper accidentally during drag
      if (existing === "heavy" && wireType === "copper") return false;

      const spec = WIRE_TYPES[wireType];
      if (!spec) return false;
      const cost = existing === "copper" && wireType === "heavy" ? spec.price - WIRE_TYPES.copper.price : spec.price;

      if (GameState.money < cost) {
        if (!silent) V.UIManager.toast(`Need ${formatMoney(cost)} for ${spec.name}`, "warn");
        return false;
      }

      LedgerSystem.transact(-cost, {
        category: "wire",
        title: `${spec.name} (${gx},${gy})`,
      });
      GameState.wireGrid[gx][gy] = wireType;
      return true;
    },

    removeWire(gx, gy) {
      if (gx < 0 || gy < 0 || gx >= CONFIG.GRID_SIZE || gy >= CONFIG.GRID_SIZE) return false;
      const existing = GameState.wireGrid[gx][gy];
      if (!existing) return false;
      const refund = Math.round(WIRE_TYPES[existing].price * CONFIG.REFUND_RATE);
      GameState.wireGrid[gx][gy] = null;
      LedgerSystem.transact(refund, {
        category: "wire",
        title: `Snipped ${WIRE_TYPES[existing].name} (${gx},${gy})`,
      });
      V.SimulationEngine.recomputeMetrics(0);
      V.WorldRenderer.renderCables();
      V.WorldRenderer.renderEntities();
      V.WorldRenderer.renderAirflow();
      V.WorldRenderer.renderLighting();
      V.UIManager.updateAll();
      V.UIManager.toast(`Snipped ${WIRE_TYPES[existing].name} (+${formatMoney(refund)})`);
      return true;
    },
  };

  const ThermalSystem = {
    updateSeasonAndOutdoorTemp() {
      const seasonIdx = Math.floor((GameState.day - 1) / CONFIG.DAYS_PER_SEASON) % SEASONS.length;
      const season = SEASONS[seasonIdx];
      GameState.season = season;
      // Diurnal curve: coolest ~03:30 AM, warmest ~15:30 PM
      const diurnal = -season.diurnalAmp * Math.cos(((GameState.hour - 3.5) / 24) * Math.PI * 2);
      GameState.outdoorTemp = season.baseTemp + diurnal;
      // Insulated building keeps indoor ambient floor gently buffered in winter
      return Math.max(16.5, GameState.outdoorTemp);
    },

    step(deltaHours = 0) {
      const N = CONFIG.GRID_SIZE;
      const baseAmbient = this.updateSeasonAndOutdoorTemp();
      const season = GameState.season;
      const isDaytime = GameState.hour >= 7 && GameState.hour <= 18;
      const target = Array.from({ length: N }, (_, gx) =>
        Array.from({ length: N }, (__, gy) => {
          // Morning/afternoon sun warmth near window only during daylight hours
          const sunWarmth = isDaytime && gx <= 1 && gy >= 1 && gy <= 4 ? 0.85 : 0;
          return baseAmbient + sunWarmth;
        })
      );

      for (const ent of GameState.entities) {
        const def = EQUIPMENT_CATALOG[ent.typeId];
        const lvlScale = 1 + (ent.level - 1) * 0.25;
        const h = ent.heatOutputActual ?? (def.heatOutput || 0) * lvlScale;

        // Heat radiation across nearby tiles
        if (h > 0) {
          for (let dx = -2; dx <= 2; dx++) {
            for (let dy = -2; dy <= 2; dy++) {
              const nx = ent.gx + dx;
              const ny = ent.gy + dy;
              if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
              const dist = Math.hypot(dx, dy);
              if (dist === 0) target[nx][ny] += h * 0.72;
              else if (dist <= 1.5) target[nx][ny] += h * 0.26;
              else target[nx][ny] += h * 0.09;
            }
          }
        }

        // Cooling zones: directional chiller plume + botanical evaporative pockets
        if (def.coolingCapacity > 0 && (ent.typeId !== "cool_unit" || ent.powered)) {
          if (ent.typeId === "cool_unit") {
            const c = def.coolingCapacity * lvlScale;
            // Local radial cooling around chiller
            for (let dx = -1; dx <= 1; dx++) {
              for (let dy = -1; dy <= 1; dy++) {
                const nx = ent.gx + dx;
                const ny = ent.gy + dy;
                if (nx >= 0 && ny >= 0 && nx < N && ny < N) {
                  target[nx][ny] -= dx === 0 && dy === 0 ? c * 0.26 : c * 0.11;
                }
              }
            }
            // Directional cold airflow plume along chiller orientation
            const dir = IsoMath.rotateUV(0, 1, ent.rot);
            const fx = Math.round(dir[0]);
            const fy = Math.round(dir[1]);
            const px = -fy;
            const py = fx;
            [
              { step: 1, weight: 0.24 },
              { step: 2, weight: 0.17 },
              { step: 3, weight: 0.10 },
            ].forEach(({ step, weight }) => {
              const tx = ent.gx + fx * step;
              const ty = ent.gy + fy * step;
              if (tx >= 0 && ty >= 0 && tx < N && ty < N) {
                target[tx][ty] -= c * weight;
              }
              [-1, 1].forEach((side) => {
                const sx = tx + px * side;
                const sy = ty + py * side;
                if (sx >= 0 && sy >= 0 && sx < N && sy < N) {
                  target[sx][sy] -= c * weight * 0.45;
                }
              });
            });
          } else {
            // Moss Bio-Filter & Plants: gentle evaporative cooling pocket scaled by season
            const c = def.coolingCapacity * lvlScale * season.plantCoolMult;
            for (let dx = -1; dx <= 1; dx++) {
              for (let dy = -1; dy <= 1; dy++) {
                const nx = ent.gx + dx;
                const ny = ent.gy + dy;
                if (nx >= 0 && ny >= 0 && nx < N && ny < N) {
                  target[nx][ny] -= dx === 0 && dy === 0 ? c * 0.42 : c * 0.22;
                }
              }
            }
          }
        }
      }

      const iterations = deltaHours === 0 ? 6 : 1;
      const blend = deltaHours === 0 ? 0.55 : Math.min(0.45, deltaHours * 0.24);

      for (let it = 0; it < iterations; it++) {
        const next = Array.from({ length: N }, () => Array(N).fill(0));
        for (let gx = 0; gx < N; gx++) {
          for (let gy = 0; gy < N; gy++) {
            let sum = GameState.tempGrid[gx][gy] * 4;
            let w = 4;
            if (gx > 0) { sum += GameState.tempGrid[gx - 1][gy]; w++; }
            if (gx < N - 1) { sum += GameState.tempGrid[gx + 1][gy]; w++; }
            if (gy > 0) { sum += GameState.tempGrid[gx][gy - 1]; w++; }
            if (gy < N - 1) { sum += GameState.tempGrid[gx][gy + 1]; w++; }
            const diffused = sum / w;
            const blended = diffused + (target[gx][gy] - diffused) * blend;
            next[gx][gy] = Math.min(44, Math.max(15.5, blended));
          }
        }
        GameState.tempGrid = next;
      }

      let sumAll = 0;
      let maxTile = 0;
      for (let gx = 0; gx < N; gx++) {
        for (let gy = 0; gy < N; gy++) {
          const val = GameState.tempGrid[gx][gy];
          sumAll += val;
          if (val > maxTile) maxTile = val;
        }
      }
      GameState.roomTemp = sumAll / (N * N);
      GameState.maxZoneTemp = maxTile;
    },
  };

  const SimulationEngine = {
    recomputeMetrics(deltaHours = 0) {
      // 1. Evaluate ONI-style wire circuits first
      const wireHarmonyPenalty = PowerSystem.evaluateCircuits();

      let powerDraw = 0;
      let powerCap = 0;
      let heat = 0;
      let cooling = 4; // Natural cross-ventilation baseline from sunlit window
      let synergy = 1.0;
      let wearMult = 1.0;
      let topperHarmonySum = 0;

      for (const ent of GameState.entities) {
        const def = EQUIPMENT_CATALOG[ent.typeId];
        const lvlScale = 1 + (ent.level - 1) * 0.28;
        if (def.powerCapacity && ent.powered) powerCap += def.powerCapacity * lvlScale;
        if (def.coolingCapacity && (ent.typeId !== "cool_unit" || ent.powered)) {
          cooling += def.coolingCapacity * lvlScale;
        }
        if (def.synergyBonus && ent.powered) synergy += def.synergyBonus * (1 + (ent.level - 1) * 0.25);
        if (def.maintenanceReduction && (ent.typeId !== "furn_desk" && ent.typeId !== "furn_bench" || ent.powered)) {
          wearMult -= def.maintenanceReduction;
        }
      }

      wearMult = Math.max(0.35, wearMult);

      // Evaluate grid adjacency bonuses/penalties before telemetry
      const adjStats = AdjacencySystem.evaluateAll();
      const adjHarmonyDelta = adjStats.total;

      // Update per-entity telemetry & accumulate heat using per-circuit power + rack-plant combos
      let maintSum = 0;
      let maintCount = 0;
      let plantScore = 0;
      let plantCount = 0;
      let cozyScore = 0;
      let cozyCount = 0;
      let topperComboCount = 0;
      const seenTypes = new Set();
      const timePhase = GameState.day * 24 + GameState.hour;

      for (let i = 0; i < GameState.entities.length; i++) {
        const ent = GameState.entities[i];
        const def = EQUIPMENT_CATALOG[ent.typeId];
        const lvlPowerScale = 1 + (ent.level - 1) * 0.22;
        const harmonyWearBonus = GameState.harmony >= 75 ? 0.8 : 1.0;
        const overloadWearMult = ent.powerIssue === "overload" ? 2.2 : 1.0;
        const combo = def.category === "servers" ? getRackPlantCombo(ent.typeId, ent.topPlant) : null;
        ent.combo = combo;
        if (combo) {
          topperHarmonySum += combo.harmonyBonus || 0;
          topperComboCount += 1;
        }

        if (deltaHours > 0 && def.category === "servers" && ent.powered) {
          const comboWear = combo ? combo.wearMult : 1.0;
          const wear = 0.085 * wearMult * harmonyWearBonus * overloadWearMult * comboWear * deltaHours;
          ent.maintenance = Math.max(18, ent.maintenance - wear);
        } else if (deltaHours > 0 && (def.category === "cooling" || def.category === "power") && !def.fixed && ent.powered) {
          ent.maintenance = Math.max(30, ent.maintenance - 0.04 * wearMult * harmonyWearBonus * overloadWearMult * deltaHours);
        }

        if ((def.category === "servers" || def.category === "cooling" || def.category === "power") && !def.fixed) {
          maintSum += ent.maintenance;
          maintCount++;
        }

        if (isBotanicalType(ent.typeId)) {
          plantScore += seenTypes.has(ent.typeId) ? 3 : 5;
          plantCount += 1;
          seenTypes.add(ent.typeId);
        } else if (isComfortFurnType(ent.typeId) || ent.typeId === "dec_lamp") {
          cozyScore += seenTypes.has(ent.typeId) ? 2 : 4;
          cozyCount += 1;
          seenTypes.add(ent.typeId);
        }

        const circuitRatio = ent.circuit ? ent.circuit.deficitRatio : 0;

        if (def.category === "servers") {
          if (!ent.powered) {
            ent.cpuUtil = Math.max(0, ent.cpuUtil * 0.6);
            ent.memUtil = Math.max(0, ent.memUtil * 0.6);
            ent.powerDraw = 0;
            ent.heatOutputActual = 0;
          } else {
            const wave = Math.sin(timePhase * 0.35 + i * 1.7) * 7.5 + Math.cos(timePhase * 0.18 + i) * 4;
            const targetCpu = Math.min(98, Math.max(18, (def.baseCpu || 55) + wave + (ent.level - 1) * 4));
            const targetMem = Math.min(96, Math.max(24, (def.baseMem || 64) + wave * 0.45));
            ent.cpuUtil = ent.cpuUtil + (targetCpu - ent.cpuUtil) * 0.35;
            ent.memUtil = ent.memUtil + (targetMem - ent.memUtil) * 0.25;

            const loadFactor = 0.72 + 0.45 * (ent.cpuUtil / 100);
            const comboPwr = combo ? combo.powerMult : 1.0;
            ent.powerDraw = def.powerDraw * lvlPowerScale * loadFactor * circuitRatio * comboPwr;
            ent.heatOutputActual = def.heatOutput * lvlPowerScale * loadFactor * circuitRatio * comboPwr;
            powerDraw += ent.powerDraw;
            heat += ent.heatOutputActual;
          }
        } else {
          if (!ent.powered && def.powerDraw > 0) {
            ent.powerDraw = 0;
            ent.heatOutputActual = 0;
          } else {
            ent.powerDraw = (def.powerDraw || 0) * lvlPowerScale * (def.powerDraw > 0 ? circuitRatio : 1);
            ent.heatOutputActual = (def.heatOutput || 0) * lvlPowerScale;
            powerDraw += ent.powerDraw;
            heat += ent.heatOutputActual;
          }
        }
      }

      // 2D Spatial Thermal Zone Diffusion
      ThermalSystem.step(deltaHours);

      // Compute per-entity zone & chassis temp (including Rack+Plant Combo cooling!)
      let maxSrvTemp = GameState.roomTemp;
      for (const ent of GameState.entities) {
        const def = EQUIPMENT_CATALOG[ent.typeId];
        const zoneT = GameState.tempGrid[ent.gx][ent.gy];
        const comboCool = ent.combo ? ent.combo.tempDelta : 0;
        ent.zoneTemp = zoneT;
        ent.localTemp = zoneT + (ent.heatOutputActual || 0) * 0.25 - (ent.adjCooling || 0) * 0.35 + comboCool;

        if (def.category === "servers" && ent.powered && ent.localTemp > maxSrvTemp) {
          maxSrvTemp = ent.localTemp;
        }
      }
      GameState.maxServerTemp = maxSrvTemp;

      // Sanctuary Harmony Score (0-100)
      const avgMaint = maintCount > 0 ? maintSum / maintCount : 100;
      const thermalHarmony =
        maxSrvTemp <= 25.5 ? 10 : maxSrvTemp <= 28 ? 3 : maxSrvTemp <= 31 ? -6 : -14;
      const overloadCount = GameState.circuits.filter((c) => c.status === "overload").length;
      const powerHarmony =
        powerDraw > powerCap || overloadCount > 0 ? -12 - overloadCount * 4 : powerDraw / Math.max(1, powerCap) <= 0.85 ? 6 : 0;
      const maintHarmony = avgMaint >= 80 ? 6 : avgMaint >= 55 ? 0 : -10;
      const seasonHarmony = GameState.season ? GameState.season.harmonyBonus : 0;
      const plantCapped = Math.min(22, plantScore);
      const cozyCapped = Math.min(14, cozyScore);
      const heavyWireCount = GameState._heavyWireExposedCount || 0;
      const powerLoadRatio = powerDraw / Math.max(1, powerCap);
      const rawHarmony =
        24 +
        plantCapped +
        cozyCapped +
        adjHarmonyDelta +
        topperHarmonySum +
        thermalHarmony +
        powerHarmony +
        maintHarmony +
        seasonHarmony -
        wireHarmonyPenalty;
      const playerBuiltCount = GameState.entities.filter((e) => !EQUIPMENT_CATALOG[e.typeId]?.fixed).length;
      const clampedHarmony = Math.max(0, Math.min(100, Math.round(rawHarmony)));
      GameState.harmony = clampedHarmony;
      GameState.harmonyLabel =
        playerBuiltCount === 0
          ? "Empty Sanctuary Loft"
          : GameState.harmony >= 80
          ? "Harmonious Sanctuary"
          : GameState.harmony >= 62
          ? "Cozy & Balanced"
          : GameState.harmony >= 42
          ? "Industrial Strain"
          : "Stressed Facility";

      const seasonName = GameState.season ? GameState.season.name : "Spring";
      const thermalDetail =
        maxSrvTemp <= 25.5
          ? `Peak server ${maxSrvTemp.toFixed(1)}°C (≤ 25.5°C calm)`
          : maxSrvTemp <= 28
          ? `Peak server ${maxSrvTemp.toFixed(1)}°C (25.6–28°C warm)`
          : maxSrvTemp <= 31
          ? `Peak server ${maxSrvTemp.toFixed(1)}°C (28.1–31°C hot)`
          : `Peak server ${maxSrvTemp.toFixed(1)}°C (> 31°C critical)`;
      const powerDetail =
        powerDraw > powerCap || overloadCount > 0
          ? overloadCount > 0
            ? `${overloadCount} overloaded circuit${overloadCount > 1 ? "s" : ""}${powerDraw > powerCap ? " & over capacity" : ""}`
            : `Draw ${powerDraw.toFixed(1)} kW exceeds ${powerCap.toFixed(1)} kW cap`
          : powerLoadRatio <= 0.85
          ? `Load ${Math.round(powerLoadRatio * 100)}% of capacity (≤ 85% buffer)`
          : `Load ${Math.round(powerLoadRatio * 100)}% of capacity (86–100% tight)`;
      const maintDetail =
        maintCount === 0
          ? "No active equipment yet (defaults to 100%)"
          : `Avg health ${Math.round(avgMaint)}% across ${maintCount} unit${maintCount > 1 ? "s" : ""}`;

      GameState.harmonyBreakdown = {
        raw: Math.round(rawHarmony),
        score: clampedHarmony,
        label: GameState.harmonyLabel,
        greenActive: clampedHarmony >= 75,
        playerBuiltCount,
        maxSrvTemp,
        avgMaint,
        maintCount,
        overloadCount,
        powerOverCap: powerDraw > powerCap,
        powerLoadRatio,
        plantScore,
        plantCapped,
        plantCount,
        cozyScore,
        cozyCapped,
        cozyCount,
        adjFloraPairs: adjStats.floraPairs,
        adjFloraBonus: adjStats.floraBonus,
        adjNoisePairs: adjStats.noisePairs,
        adjNoisePenalty: adjStats.noisePenalty,
        topperComboCount,
        topperHarmonySum,
        thermalHarmony,
        powerHarmony,
        maintHarmony,
        seasonHarmony,
        seasonName,
        wireHarmonyPenalty,
        heavyWireCount,
        factors: [
          {
            id: "base",
            label: "Baseline Sanctuary",
            value: 24,
            detail: "Starting score for every room",
          },
          {
            id: "plants",
            label: "Botanicals & Greenery",
            value: plantCapped,
            cap: plantScore >= 22 ? "MAX 22" : `${plantCapped}/22`,
            detail: `${plantCount} placed · +5 first of each type, +3 dup`,
          },
          {
            id: "cozy",
            label: "Cozy Decor & Lamps",
            value: cozyCapped,
            cap: cozyScore >= 14 ? "MAX 14" : `${cozyCapped}/14`,
            detail: `${cozyCount} placed (desk, bench, rug, lamp) · +4 first, +2 dup`,
          },
          {
            id: "adj_flora",
            label: "Server ↔ Flora Pairing",
            value: adjStats.floraBonus,
            detail:
              adjStats.floraPairs > 0
                ? `${adjStats.floraPairs} adjacent pair${adjStats.floraPairs > 1 ? "s" : ""} (+4 each)`
                : "Put plants next to servers (+4 per pair)",
          },
          {
            id: "toppers",
            label: "Rack-Top Plant Combos",
            value: topperHarmonySum,
            detail:
              topperComboCount > 0
                ? `${topperComboCount} mounted combo${topperComboCount > 1 ? "s" : ""} (+3 to +8 each)`
                : "Mount a plant on top of a rack (+3 to +8)",
          },
          {
            id: "thermal",
            label: "Thermal Calm",
            value: thermalHarmony,
            detail: thermalDetail,
          },
          {
            id: "power",
            label: "Power Grid Stability",
            value: powerHarmony,
            detail: powerDetail,
          },
          {
            id: "maint",
            label: "Equipment Health",
            value: maintHarmony,
            detail: maintDetail,
          },
          {
            id: "season",
            label: `Season (${seasonName})`,
            value: seasonHarmony,
            detail: "Spring +4 · Autumn +2 · Summer/Winter +0",
          },
          {
            id: "adj_noise",
            label: "Acoustic Noise Penalty",
            value: -adjStats.noisePenalty,
            detail:
              adjStats.noisePairs > 0
                ? `${adjStats.noisePairs} server↔desk/bench/rug pair${adjStats.noisePairs > 1 ? "s" : ""} (-6 each)`
                : "No servers next to desks, benches, or rugs",
          },
          {
            id: "wires",
            label: "Exposed Heavy-Watt Wires",
            value: -wireHarmonyPenalty,
            detail:
              heavyWireCount > 0
                ? `${heavyWireCount} tile${heavyWireCount > 1 ? "s" : ""} outside back-right zone (−0.4 each)`
                : "Keep heavy conduit in back-right utility zone",
          },
        ],
      };

      GameState.totalPowerDraw = powerDraw;
      GameState.totalPowerCapacity = powerCap;
      GameState.totalHeat = heat;
      GameState.totalCooling = cooling;
      GameState.networkSynergy = synergy;
      GameState.maintenanceWearFactor = wearMult;
      GameState.monthlyElectricity = Math.round(powerDraw * CONFIG.ELECTRICITY_COST_PER_KW_MONTH);

      // Build Power Load Breakdown (single source of truth for UI panel)
      const consumers = [];
      const producers = [];
      let unpoweredConsumers = 0;
      let unpoweredProducers = 0;
      let serverDraw = 0;
      let coolingDraw = 0;
      let otherDraw = 0;
      let comboSavingsKw = 0;

      for (const ent of GameState.entities) {
        const def = EQUIPMENT_CATALOG[ent.typeId];
        if (!def) continue;

        if (def.powerCapacity > 0) {
          const lvlCapScale = 1 + (ent.level - 1) * 0.28;
          const capKw = def.powerCapacity * lvlCapScale;
          if (!ent.powered) unpoweredProducers += 1;
          producers.push({
            id: ent.id,
            name: def.name,
            level: ent.level,
            baseCap: def.powerCapacity,
            capKw: ent.powered ? capKw : 0,
            potentialCapKw: capKw,
            powered: ent.powered,
            powerIssue: ent.powerIssue,
            circuitId: ent.circuitId,
            lvlPct: Math.round((lvlCapScale - 1) * 100),
          });
        }

        if (def.powerDraw > 0) {
          const lvlPowerScale = 1 + (ent.level - 1) * 0.22;
          const isServer = def.category === "servers";
          const loadFactor = isServer ? 0.72 + 0.45 * (ent.cpuUtil / 100) : 1.0;
          const comboMult = ent.combo ? ent.combo.powerMult : 1.0;
          const circuitRatio = ent.circuit ? ent.circuit.deficitRatio : 0;
          const draw = ent.powerDraw || 0;
          if (!ent.powered) {
            unpoweredConsumers += 1;
          } else {
            if (isServer) serverDraw += draw;
            else if (def.category === "cooling") coolingDraw += draw;
            else otherDraw += draw;
            if (comboMult < 1) {
              const noComboDraw = def.powerDraw * lvlPowerScale * loadFactor * circuitRatio;
              comboSavingsKw += Math.max(0, noComboDraw - draw);
            }
          }
          consumers.push({
            id: ent.id,
            name: def.name,
            category: def.category,
            level: ent.level,
            baseDraw: def.powerDraw,
            drawKw: draw,
            powered: ent.powered,
            powerIssue: ent.powerIssue,
            circuitId: ent.circuitId,
            cpuUtil: isServer ? Math.round(ent.cpuUtil) : null,
            loadFactor: isServer ? loadFactor : 1,
            lvlPct: Math.round((lvlPowerScale - 1) * 100),
            comboName: ent.combo ? ent.combo.name : null,
            comboPct: comboMult !== 1 ? Math.round((comboMult - 1) * 100) : 0,
            brownoutPct: ent.powered && circuitRatio < 0.999 ? Math.round(circuitRatio * 100) : null,
          });
        }
      }

      consumers.sort((a, b) => (b.powered - a.powered) || (b.drawKw - a.drawKw));
      producers.sort((a, b) => (b.powered - a.powered) || (b.potentialCapKw - a.potentialCapKw));

      const circuitsSummary = GameState.circuits.map((c) => ({
        id: c.id,
        status: c.status,
        hasCopper: c.hasCopper,
        wireLimit: c.wireLimit,
        capacity: c.capacity,
        load: c.load,
        deficitRatio: c.deficitRatio,
        tileCount: c.tiles.length,
        consumerCount: c.consumers.length,
        producerCount: c.producers.length,
      }));

      GameState.powerBreakdown = {
        totalDraw: powerDraw,
        totalCap: powerCap,
        headroom: powerCap - powerDraw,
        loadPct: powerCap > 0 ? Math.round((powerDraw / powerCap) * 100) : powerDraw > 0 ? 999 : 0,
        monthlyElectricity: GameState.monthlyElectricity,
        ratePerKwMonth: CONFIG.ELECTRICITY_COST_PER_KW_MONTH,
        serverDraw,
        coolingDraw,
        otherDraw,
        comboSavingsKw,
        unpoweredConsumers,
        unpoweredProducers,
        overloadCount,
        brownoutCount: circuitsSummary.filter((c) => c.status === "brownout").length,
        noSourceCount: circuitsSummary.filter((c) => c.status === "no_source").length,
        consumers,
        producers,
        circuits: circuitsSummary,
        harmonyImpact: powerHarmony,
      };

      // Electricity cost drains continuously; client revenue is paid by ContractSystem!
      if (deltaHours > 0) {
        const elecCost = (GameState.monthlyElectricity / 30) * (deltaHours / 24);
        LedgerSystem.transact(-elecCost, {
          category: "utility",
          title: `Electricity Usage (Day ${GameState.day})`,
          coalesceKey: `elec_d${GameState.day}`,
        });
      }

      ContractSystem.step(deltaHours);
    },

    step(deltaHours) {
      if (GameState.paused || GameState.gameOver || GameState.roundPhase === "setup") return;
      const scaled = deltaHours * GameState.speed;
      GameState.hour += scaled;
      let dayAdvanced = false;
      if (GameState.hour >= 24) {
        GameState.hour -= 24;
        GameState.day += 1;
        dayAdvanced = true;
      }
      this.recomputeMetrics(scaled);
      if (dayAdvanced) {
        BankSystem.onDayAdvance();
      }
    },
  };

  /* ------------------------------------------------------------------------
     7. PlacementSystem & Actions
     ------------------------------------------------------------------------ */
  const PlacementSystem = {
    inBounds(gx, gy) {
      return gx >= 0 && gy >= 0 && gx < CONFIG.GRID_SIZE && gy < CONFIG.GRID_SIZE;
    },

    getEntityAt(gx, gy) {
      return GameState.entities.find((e) => e.gx === gx && e.gy === gy) || null;
    },

    getEntityById(id) {
      return GameState.entities.find((e) => e.id === id) || null;
    },

    canPlace(typeId, gx, gy) {
      if (!this.inBounds(gx, gy)) return { ok: false, reason: "Out of room bounds" };
      const def = EQUIPMENT_CATALOG[typeId];
      if (!def) return { ok: false, reason: "Unknown equipment" };
      if (GameState.money < def.price) return { ok: false, reason: "Insufficient funds" };

      const existing = this.getEntityAt(gx, gy);
      if (existing) {
        const existingDef = EQUIPMENT_CATALOG[existing.typeId];
        if (existingDef.category === "servers" && PLANT_TOPPER_TYPES.includes(typeId)) {
          return { ok: true, isTopperMount: true, targetEntity: existing };
        }
        return { ok: false, reason: "Tile occupied" };
      }
      return { ok: true };
    },

    place(typeId, gx, gy, rot) {
      const check = this.canPlace(typeId, gx, gy);
      if (!check.ok) {
        V.UIManager.toast(check.reason, "warn");
        return null;
      }
      const def = EQUIPMENT_CATALOG[typeId];
      LedgerSystem.transact(-def.price, {
        category: "build",
        title: check.isTopperMount ? `Rooftop ${def.name}` : `Installed ${def.name}`,
      });

      if (check.isTopperMount && check.targetEntity) {
        const rack = check.targetEntity;
        rack.topPlant = typeId;
        GameState.selectedId = rack.id;
        GameState.contractsOpen = false;
        GameState.harmonyOpen = false;
        GameState.powerOpen = false;
        const combo = getRackPlantCombo(rack.typeId, typeId);
        SimulationEngine.recomputeMetrics(0);
        V.WorldRenderer.renderEntities();
        V.WorldRenderer.renderThermalOverlay();
        V.UIManager.updateAll();
        V.UIManager.toast(`Combo Unlocked: ${combo.name} (-${formatMoney(def.price)})`);
        return rack;
      }

      const entity = {
        id: `ent_${GameState.nextEntitySeq++}`,
        typeId,
        gx,
        gy,
        rot: ((rot % 4) + 4) % 4,
        level: 1,
        topPlant: null,
        maintenance: 100,
        cpuUtil: def.baseCpu || 0,
        memUtil: def.baseMem || 0,
        powerDraw: def.powerDraw,
        localTemp: GameState.roomTemp,
        installedDay: GameState.day,
      };

      GameState.entities.push(entity);
      GameState.selectedId = entity.id;
      GameState.contractsOpen = false;
      GameState.bankOpen = false;
      GameState.harmonyOpen = false;
      GameState.powerOpen = false;
      SimulationEngine.recomputeMetrics(0);
      V.WorldRenderer.renderEntities();
      V.WorldRenderer.renderCables();
      V.WorldRenderer.renderThermalOverlay();
      V.WorldRenderer.renderAdjacency();
      V.WorldRenderer.renderAirflow();
      V.WorldRenderer.renderLighting();
      V.UIManager.updateAll();
      V.UIManager.toast(`Installed ${def.name} (-${formatMoney(def.price)})`);
      return entity;
    },

    setRackTopPlant(entityId, plantTypeId) {
      const rack = this.getEntityById(entityId);
      if (!rack) return;
      if (!plantTypeId) {
        if (!rack.topPlant) return;
        const oldDef = EQUIPMENT_CATALOG[rack.topPlant];
        const refund = Math.round(oldDef.price * CONFIG.REFUND_RATE);
        rack.topPlant = null;
        LedgerSystem.transact(refund, {
          category: "build",
          title: `Removed ${oldDef.name} Salvage`,
        });
        SimulationEngine.recomputeMetrics(0);
        V.WorldRenderer.renderEntities();
        V.WorldRenderer.renderThermalOverlay();
        V.UIManager.updateAll();
        V.UIManager.toast(`Removed ${oldDef.name} (+${formatMoney(refund)})`);
        return;
      }
      const pDef = EQUIPMENT_CATALOG[plantTypeId];
      if (!pDef || GameState.money < pDef.price) {
        V.UIManager.toast(`Need ${formatMoney(pDef ? pDef.price : 150)}`, "warn");
        return;
      }
      LedgerSystem.transact(-pDef.price, {
        category: "build",
        title: `Mounted ${pDef.name}`,
      });
      rack.topPlant = plantTypeId;
      const combo = getRackPlantCombo(rack.typeId, plantTypeId);
      SimulationEngine.recomputeMetrics(0);
      V.WorldRenderer.renderEntities();
      V.WorldRenderer.renderThermalOverlay();
      V.UIManager.updateAll();
      V.UIManager.toast(`Combo Active: ${combo.name}`);
    },

    demolish(entityId) {
      const idx = GameState.entities.findIndex((e) => e.id === entityId);
      if (idx === -1) return;
      const ent = GameState.entities[idx];
      const def = EQUIPMENT_CATALOG[ent.typeId];
      if (def.fixed) {
        V.UIManager.toast(`${def.name} is a built-in building utility fixture.`, "warn");
        return;
      }
      const totalInvested = def.price + (ent.level - 1) * def.upgradeBaseCost;
      const refund = Math.round(totalInvested * CONFIG.REFUND_RATE);

      GameState.entities.splice(idx, 1);
      LedgerSystem.transact(refund, {
        category: "build",
        title: `Salvaged ${def.name}`,
      });
      if (GameState.selectedId === entityId) {
        GameState.selectedId = null;
      }

      SimulationEngine.recomputeMetrics(0);
      V.WorldRenderer.renderEntities();
      V.WorldRenderer.renderCables();
      V.WorldRenderer.renderThermalOverlay();
      V.WorldRenderer.renderAdjacency();
      V.WorldRenderer.renderAirflow();
      V.WorldRenderer.renderLighting();
      V.UIManager.updateAll();
      V.UIManager.toast(`Removed ${def.name} (+${formatMoney(refund)} salvage)`);
    },

    rotateSelectedOrPreview() {
      if (GameState.tool === "build") {
        GameState.previewRot = (GameState.previewRot + 1) % 4;
        V.WorldRenderer.renderGhost();
        return;
      }
      if (GameState.selectedId) {
        const ent = this.getEntityById(GameState.selectedId);
        if (ent) {
          const def = EQUIPMENT_CATALOG[ent.typeId];
          if (def?.fixed) {
            V.UIManager.toast(`${def.name} is wall-mounted and cannot be rotated.`, "warn");
            return;
          }
          ent.rot = (ent.rot + 1) % 4;
          SimulationEngine.recomputeMetrics(0);
          V.WorldRenderer.renderEntities();
          V.WorldRenderer.renderThermalOverlay();
          V.WorldRenderer.renderAirflow();
          V.UIManager.updateHUD();
          V.UIManager.renderInspector();
        }
      }
    },

    upgrade(entityId) {
      const ent = this.getEntityById(entityId);
      if (!ent || ent.level >= CONFIG.MAX_LEVEL) return;
      const def = EQUIPMENT_CATALOG[ent.typeId];
      if (def.fixed) return;
      const cost = Math.round(def.upgradeBaseCost * ent.level);
      if (GameState.money < cost) {
        V.UIManager.toast(`Need ${formatMoney(cost)} to upgrade ${def.name}`, "warn");
        return;
      }
      LedgerSystem.transact(-cost, {
        category: "upgrade",
        title: `Upgraded ${def.name} → Lv.${ent.level + 1}`,
      });
      ent.level += 1;
      ent.maintenance = 100;
      SimulationEngine.recomputeMetrics(0);
      V.WorldRenderer.renderEntities();
      V.WorldRenderer.renderThermalOverlay();
      V.WorldRenderer.renderAirflow();
      V.UIManager.updateAll();
      V.UIManager.toast(`Upgraded ${def.name} to Lv.${ent.level}!`);
    },

    maintain(entityId) {
      const ent = this.getEntityById(entityId);
      if (!ent) return;
      const def = EQUIPMENT_CATALOG[ent.typeId];
      if (def.fixed) return;
      const cost = Math.max(25, Math.round((100 - ent.maintenance) * 2.5));
      if (ent.maintenance >= 99) {
        V.UIManager.toast(`${def.name} is already tuned to peak condition.`);
        return;
      }
      if (GameState.money < cost) {
        V.UIManager.toast(`Need ${formatMoney(cost)} for maintenance`, "warn");
        return;
      }
      LedgerSystem.transact(-cost, {
        category: "maint",
        title: `Serviced ${def.name}`,
      });
      ent.maintenance = 100;
      SimulationEngine.recomputeMetrics(0);
      V.UIManager.updateAll();
      V.UIManager.toast(`Serviced ${def.name} (-${formatMoney(cost)})`);
    },
  };

  V.GameState = GameState;
  V.LedgerSystem = LedgerSystem;
  V.SetupSystem = SetupSystem;
  V.RatingSystem = RatingSystem;
  V.AdjacencySystem = AdjacencySystem;
  V.ContractSystem = ContractSystem;
  V.BankSystem = BankSystem;
  V.PowerSystem = PowerSystem;
  V.ThermalSystem = ThermalSystem;
  V.SimulationEngine = SimulationEngine;
  V.PlacementSystem = PlacementSystem;
})(window.Verdant);
