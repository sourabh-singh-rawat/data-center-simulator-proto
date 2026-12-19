/* ==========================================================================
   VERDANT RACK — Config, Palette, Currency & Equipment/Contract Catalogs
   ========================================================================== */
window.Verdant = window.Verdant || {};

(function (V) {
  "use strict";

  /* ------------------------------------------------------------------------
     1. CONFIG & PALETTE
     ------------------------------------------------------------------------ */
  const CONFIG = {
    GRID_SIZE: 10,
    TILE_W: 88,
    TILE_H: 44, // Exact 2:1 isometric ratio
    STARTING_MONEY: 12500,
    STARTING_RATING: 3.5,
    BLACKLIST_RATING: 1.0,
    MAX_RATING: 5.0,
    LOAN_INTEREST_RATE: 0.04,
    LOAN_INTERVAL_DAYS: 3,
    AMBIENT_OUTDOOR_TEMP: 20.5,
    ELECTRICITY_COST_PER_KW_MONTH: 112,
    REFUND_RATE: 0.65,
    MAX_LEVEL: 3,
    DAYS_PER_SEASON: 5,
    TICK_MS: 250,
    HOURS_PER_TICK: 0.45,
    BASE_VIEWBOX: { x: -560, y: -185, w: 1120, h: 700 },
  };

  const SEASONS = [
    {
      id: "spring",
      name: "Spring",
      baseTemp: 19.5,
      diurnalAmp: 2.8,
      plantCoolMult: 1.15,
      harmonyBonus: 4,
      foliageColor: "#78977A",
      windowTint: "#D7CEB0",
    },
    {
      id: "summer",
      name: "Summer",
      baseTemp: 24.8,
      diurnalAmp: 3.8,
      plantCoolMult: 0.95,
      harmonyBonus: 0,
      foliageColor: "#63855E",
      windowTint: "#E5CFA0",
    },
    {
      id: "autumn",
      name: "Autumn",
      baseTemp: 18.2,
      diurnalAmp: 3.0,
      plantCoolMult: 1.0,
      harmonyBonus: 2,
      foliageColor: "#C58954",
      windowTint: "#D9BC94",
    },
    {
      id: "winter",
      name: "Winter",
      baseTemp: 15.0,
      diurnalAmp: 2.4,
      plantCoolMult: 0.85,
      harmonyBonus: 0,
      foliageColor: "#5C7678",
      windowTint: "#BACAD1",
    },
  ];

  const PALETTE = {
    charcoalDeep: "#181E23",
    charcoal: "#252C32",
    charcoalMid: "#313A42",
    charcoalLight: "#434E58",
    woodDark: "#6E5038",
    wood: "#987354",
    woodLight: "#B38E6E",
    sageDark: "#58755A",
    sage: "#78977A",
    sageLight: "#9CB99E",
    creamDark: "#B9AA8F",
    cream: "#E6D9BD",
    creamBright: "#F5ECD8",
    tealDark: "#3C6C6F",
    teal: "#548E91",
    tealLight: "#76B2B5",
    amberDark: "#A77A3A",
    amber: "#D9A65B",
    amberLight: "#EDC382",
    terracotta: "#B0684E",
    terracottaDark: "#894E39",
    danger: "#C56D5C",
  };

  const CURRENCIES = {
    USD: { code: "USD", symbol: "$", rate: 1, locale: "en-US", label: "USD ($)" },
    INR: { code: "INR", symbol: "₹", rate: 84, locale: "en-IN", label: "INR (₹)" },
    EUR: { code: "EUR", symbol: "€", rate: 0.92, locale: "en-IE", label: "EUR (€)" },
    GBP: { code: "GBP", symbol: "£", rate: 0.79, locale: "en-GB", label: "GBP (£)" },
    JPY: { code: "JPY", symbol: "¥", rate: 152, locale: "ja-JP", label: "JPY (¥)" },
    CAD: { code: "CAD", symbol: "C$", rate: 1.38, locale: "en-CA", label: "CAD (C$)" },
    AUD: { code: "AUD", symbol: "A$", rate: 1.54, locale: "en-AU", label: "AUD (A$)" },
    BRL: { code: "BRL", symbol: "R$", rate: 5.7, locale: "pt-BR", label: "BRL (R$)" },
  };

  function detectDefaultCurrency() {
    try {
      const saved = localStorage.getItem("verdant_currency");
      if (saved && CURRENCIES[saved]) return saved;
    } catch {}
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
      const lang = (navigator.language || "").toLowerCase();
      if (tz.includes("Kolkata") || tz.includes("Calcutta") || lang.includes("-in")) return "INR";
      if (lang.includes("-gb") || tz.includes("London")) return "GBP";
      if (lang.startsWith("ja") || tz.includes("Tokyo")) return "JPY";
      if (lang.includes("-ca")) return "CAD";
      if (lang.includes("-au")) return "AUD";
      if (lang.includes("-br") || tz.includes("Sao_Paulo")) return "BRL";
      if (tz.startsWith("Europe/")) return "EUR";
    } catch {}
    return "USD";
  }

  function formatMoney(usdAmount, signed = false) {
    const cur = CURRENCIES[V.GameState.currency] || CURRENCIES.USD;
    const raw = Math.round(usdAmount * cur.rate);
    const absStr = Math.abs(raw).toLocaleString(cur.locale);
    const sign = raw < 0 ? "-" : signed && raw > 0 ? "+" : "";
    return `${sign}${cur.symbol}${absStr}`;
  }

  const CATEGORIES = [
    { id: "servers", label: "Servers" },
    { id: "networking", label: "Networking" },
    { id: "cooling", label: "Cooling" },
    { id: "power", label: "Power" },
    { id: "furniture", label: "Furniture" },
    { id: "decorations", label: "Decorations" },
  ];

  /* ------------------------------------------------------------------------
     2. EQUIPMENT_CATALOG (Data-Driven Definitions)
     ------------------------------------------------------------------------ */
  const EQUIPMENT_CATALOG = {
    // --- SERVERS ---
    rack_blade: {
      id: "rack_blade",
      category: "servers",
      name: "Blade Server Rack",
      price: 1200,
      description: "Balanced compute blades with quiet acoustic dampening.",
      powerDraw: 1.6,
      heatOutput: 5.4,
      baseRevenue: 1450,
      coolingCapacity: 0,
      powerCapacity: 0,
      synergyBonus: 0,
      baseCpu: 64,
      baseMem: 68,
      upgradeBaseCost: 900,
      spriteType: "server_blade",
    },
    rack_storage: {
      id: "rack_storage",
      category: "servers",
      name: "Archival Storage Rack",
      price: 1600,
      description: "High-capacity warm-oak trimmed NAS vault. Low heat output.",
      powerDraw: 1.1,
      heatOutput: 3.5,
      baseRevenue: 1680,
      coolingCapacity: 0,
      powerCapacity: 0,
      synergyBonus: 0,
      baseCpu: 46,
      baseMem: 82,
      upgradeBaseCost: 1150,
      spriteType: "server_storage",
    },
    rack_ai: {
      id: "rack_ai",
      category: "servers",
      name: "Botanical Tensor Rack",
      price: 2600,
      description: "High-yield compute cluster. Needs strong cooling & power.",
      powerDraw: 2.5,
      heatOutput: 8.2,
      baseRevenue: 2750,
      coolingCapacity: 0,
      powerCapacity: 0,
      synergyBonus: 0,
      baseCpu: 81,
      baseMem: 76,
      upgradeBaseCost: 1700,
      spriteType: "server_ai",
    },

    // --- NETWORKING ---
    net_core: {
      id: "net_core",
      category: "networking",
      name: "Core Fiber Switch",
      price: 950,
      description: "Boosts all server revenue by +8% via low-latency optical fabric.",
      powerDraw: 0.45,
      heatOutput: 1.4,
      baseRevenue: 0,
      coolingCapacity: 0,
      powerCapacity: 0,
      synergyBonus: 0.08,
      upgradeBaseCost: 700,
      spriteType: "net_core",
    },
    net_uplink: {
      id: "net_uplink",
      category: "networking",
      name: "Patch & Cable Hub",
      price: 550,
      description: "Braided conduit hub. Adds +4% server efficiency.",
      powerDraw: 0.25,
      heatOutput: 0.7,
      baseRevenue: 0,
      coolingCapacity: 0,
      powerCapacity: 0,
      synergyBonus: 0.04,
      upgradeBaseCost: 450,
      spriteType: "net_uplink",
    },

    // --- COOLING ---
    cool_unit: {
      id: "cool_unit",
      category: "cooling",
      name: "Precision Air Handler",
      price: 1400,
      description: "Quiet variable-speed chiller with animated cool airflow.",
      powerDraw: 1.2,
      heatOutput: 0,
      baseRevenue: 0,
      coolingCapacity: 22,
      powerCapacity: 0,
      synergyBonus: 0,
      upgradeBaseCost: 950,
      spriteType: "cool_unit",
    },
    cool_passive: {
      id: "cool_passive",
      category: "cooling",
      name: "Moss Bio-Filter Tower",
      price: 780,
      description: "Botanical evaporative cooler. Gentle cooling at tiny wattage.",
      powerDraw: 0.3,
      heatOutput: 0,
      baseRevenue: 0,
      coolingCapacity: 11,
      powerCapacity: 0,
      synergyBonus: 0,
      upgradeBaseCost: 580,
      spriteType: "cool_moss",
    },

    // --- POWER ---
    wall_socket: {
      id: "wall_socket",
      category: "power",
      buildable: false,
      fixed: true,
      name: "Utility Wall Socket",
      price: 0,
      description: "Main grid power outlet (+8.0 kW). Draw wires from this tile to power racks.",
      powerDraw: 0,
      heatOutput: 0.4,
      baseRevenue: 0,
      coolingCapacity: 0,
      powerCapacity: 8.0,
      synergyBonus: 0,
      upgradeBaseCost: 0,
      spriteType: "wall_socket",
    },
    wire_copper: {
      id: "wire_copper",
      category: "power",
      isWireTool: true,
      wireType: "copper",
      name: "Copper Power Wire",
      price: 30,
      description: "Drag to connect equipment. Safe up to 6.0 kW per circuit.",
      powerDraw: 0,
      heatOutput: 0,
      baseRevenue: 0,
      coolingCapacity: 0,
      powerCapacity: 0,
      maxCircuitKw: 6.0,
      synergyBonus: 0,
      spriteType: "wire_copper",
    },
    wire_heavy: {
      id: "wire_heavy",
      category: "power",
      isWireTool: true,
      wireType: "heavy",
      name: "Heavy-Watt Conduit",
      price: 75,
      description: "High-capacity trunk wire (18.0 kW max). Slight decor penalty.",
      powerDraw: 0,
      heatOutput: 0,
      baseRevenue: 0,
      coolingCapacity: 0,
      powerCapacity: 0,
      maxCircuitKw: 18.0,
      synergyBonus: 0,
      spriteType: "wire_heavy",
    },
    pwr_pdu: {
      id: "pwr_pdu",
      category: "power",
      name: "Distribution Cabinet",
      price: 1100,
      description: "Copper-busbar PDU providing +12.5 kW regulated power.",
      powerDraw: 0,
      heatOutput: 1.2,
      baseRevenue: 0,
      coolingCapacity: 0,
      powerCapacity: 12.5,
      synergyBonus: 0,
      upgradeBaseCost: 850,
      spriteType: "pwr_pdu",
    },
    pwr_battery: {
      id: "pwr_battery",
      category: "power",
      name: "Timber-Clad UPS Bank",
      price: 1550,
      description: "Quiet solid-state battery array adding +16.0 kW capacity.",
      powerDraw: 0,
      heatOutput: 1.0,
      baseRevenue: 0,
      coolingCapacity: 0,
      powerCapacity: 16.0,
      synergyBonus: 0,
      upgradeBaseCost: 1100,
      spriteType: "pwr_battery",
    },

    // --- FURNITURE ---
    furn_desk: {
      id: "furn_desk",
      category: "furniture",
      name: "Technician Workstation",
      price: 850,
      description: "Oak desk with dual monitors & coffee. Reduces hardware wear.",
      powerDraw: 0.25,
      heatOutput: 0.5,
      baseRevenue: 0,
      coolingCapacity: 0,
      powerCapacity: 0,
      synergyBonus: 0,
      maintenanceReduction: 0.28,
      upgradeBaseCost: 600,
      spriteType: "furn_desk",
    },
    furn_bench: {
      id: "furn_bench",
      category: "furniture",
      name: "Diagnostic Workbench",
      price: 680,
      description: "Hardware repair station with oscilloscope & spare drives.",
      powerDraw: 0.2,
      heatOutput: 0.4,
      baseRevenue: 0,
      coolingCapacity: 0,
      powerCapacity: 0,
      synergyBonus: 0,
      maintenanceReduction: 0.18,
      upgradeBaseCost: 500,
      spriteType: "furn_bench",
    },
    furn_rug: {
      id: "furn_rug",
      category: "furniture",
      name: "Woven Lounge Rug",
      price: 220,
      description: "Warm terracotta & sage woven textile with cozy side stool.",
      powerDraw: 0,
      heatOutput: 0,
      baseRevenue: 0,
      coolingCapacity: 0.5,
      powerCapacity: 0,
      synergyBonus: 0,
      upgradeBaseCost: 180,
      spriteType: "furn_rug",
    },

    // --- DECORATIONS ---
    dec_monstera: {
      id: "dec_monstera",
      category: "decorations",
      name: "Potted Monstera",
      price: 180,
      description: "Lush split-leaf botanical in terracotta. Gently cools air.",
      powerDraw: 0,
      heatOutput: 0,
      baseRevenue: 0,
      coolingCapacity: 1.4,
      powerCapacity: 0,
      synergyBonus: 0,
      upgradeBaseCost: 140,
      spriteType: "plant_monstera",
    },
    dec_fiddle: {
      id: "dec_fiddle",
      category: "decorations",
      name: "Fiddle-Leaf Fig",
      price: 240,
      description: "Tall indoor tree in a sage-glazed stoneware planter.",
      powerDraw: 0,
      heatOutput: 0,
      baseRevenue: 0,
      coolingCapacity: 1.8,
      powerCapacity: 0,
      synergyBonus: 0,
      upgradeBaseCost: 180,
      spriteType: "plant_fiddle",
    },
    dec_snake: {
      id: "dec_snake",
      category: "decorations",
      name: "Sansevieria Planter",
      price: 140,
      description: "Architectural snake plant thriving beside warm racks.",
      powerDraw: 0,
      heatOutput: 0,
      baseRevenue: 0,
      coolingCapacity: 1.1,
      powerCapacity: 0,
      synergyBonus: 0,
      upgradeBaseCost: 120,
      spriteType: "plant_snake",
    },
    dec_lamp: {
      id: "dec_lamp",
      category: "decorations",
      name: "Warm Brass Floor Lamp",
      price: 210,
      description: "Casts soft amber reading light across the sanctuary.",
      powerDraw: 0.05,
      heatOutput: 0.1,
      baseRevenue: 0,
      coolingCapacity: 0,
      powerCapacity: 0,
      synergyBonus: 0,
      upgradeBaseCost: 150,
      spriteType: "decor_lamp",
    },
    dec_terrarium: {
      id: "dec_terrarium",
      category: "decorations",
      name: "Glass Terrarium Stand",
      price: 340,
      description: "Illuminated oak biosphere cabinet with ferns & moss.",
      powerDraw: 0,
      heatOutput: 0,
      baseRevenue: 0,
      coolingCapacity: 2.1,
      powerCapacity: 0,
      synergyBonus: 0,
      upgradeBaseCost: 240,
      spriteType: "decor_terrarium",
    },
  };


  /* ------------------------------------------------------------------------
     5b. CONTRACT_CATALOG, AdjacencySystem & ContractSystem
     ------------------------------------------------------------------------ */
  const CONTRACT_CATALOG = [
    // --- SMALL / PERSONAL CLIENTS ---
    {
      id: "c_maya_photos",
      tier: "small",
      tierLabel: "Personal",
      title: "Maya's Family Photo Vault",
      client: "Maya Lin (Local)",
      durationDays: 2.0,
      dailyPay: 145,
      completionBonus: 950,
      reqs: { minServers: 1, maxTemp: 27.5, minHarmony: 52 },
    },
    {
      id: "c_weather_node",
      tier: "small",
      tierLabel: "Personal",
      title: "Neighborhood Weather Node",
      client: "Civic Garden Club",
      durationDays: 2.5,
      dailyPay: 175,
      completionBonus: 1200,
      reqs: { minServers: 2, maxTemp: 26.5, minHarmony: 58 },
    },
    {
      id: "c_indie_site",
      tier: "small",
      tierLabel: "Personal",
      title: "Cozy Bakery Webshop",
      client: "Hearth & Crumb",
      durationDays: 2.0,
      dailyPay: 160,
      completionBonus: 1100,
      reqs: { minServers: 1, minStorage: 1, maxTemp: 27.0, minHarmony: 55 },
    },

    // --- STUDIO / LAB CLIENTS ---
    {
      id: "c_fernlab",
      tier: "studio",
      tierLabel: "Studio",
      title: "Botanical Genomics Node",
      client: "FernLab Research",
      durationDays: 3.0,
      dailyPay: 290,
      completionBonus: 2200,
      reqs: { minServers: 4, maxTemp: 25.0, minHarmony: 68 },
    },
    {
      id: "c_solstice",
      tier: "studio",
      tierLabel: "Studio",
      title: "Indie Game Build Farm",
      client: "Solstice Co-op",
      durationDays: 3.0,
      dailyPay: 315,
      completionBonus: 2500,
      reqs: { minServers: 4, maxTemp: 25.5, minHarmony: 64 },
    },
    {
      id: "c_quietwood",
      tier: "studio",
      tierLabel: "Studio",
      title: "Archival Sanctuary Vault",
      client: "QuietWood Library",
      durationDays: 3.5,
      dailyPay: 340,
      completionBonus: 2900,
      reqs: { minServers: 4, minStorage: 1, maxTemp: 24.8, minHarmony: 74 },
    },

    // --- LARGE CLOUD CONTRACTS ---
    {
      id: "c_mossgrid",
      tier: "cloud",
      tierLabel: "Large Cloud",
      title: "VerdantCloud Regional Mesh",
      client: "MossGrid Cloud",
      durationDays: 4.5,
      dailyPay: 560,
      completionBonus: 5400,
      reqs: { minServers: 5, maxTemp: 24.2, minHarmony: 76, noOverload: true },
    },
    {
      id: "c_amberleaf",
      tier: "cloud",
      tierLabel: "Large Cloud",
      title: "Global Hydroponics AI Mesh",
      client: "AmberLeaf Cloud",
      durationDays: 5.0,
      dailyPay: 720,
      completionBonus: 7200,
      reqs: { minServers: 6, minTensor: 1, maxTemp: 23.8, minHarmony: 80, noOverload: true },
    },
    {
      id: "c_omniflora",
      tier: "cloud",
      tierLabel: "Large Cloud",
      title: "DeepCanopy Climate Cluster",
      client: "OmniFlora Cloud",
      durationDays: 5.0,
      dailyPay: 840,
      completionBonus: 8800,
      reqs: { minServers: 6, minTensor: 2, minStorage: 1, maxTemp: 23.5, minHarmony: 82, noOverload: true },
    },
  ];

  const PLANT_TOPPER_TYPES = ["dec_monstera", "dec_fiddle", "dec_snake", "dec_terrarium"];

  const RACK_PLANT_COMBOS = {
    "rack_blade|dec_snake": {
      name: "Silent Airflow Blade",
      tempDelta: -1.8,
      wearMult: 0.82,
      powerMult: 1.0,
      computeBonus: 0.08,
      harmonyBonus: 4,
      summary: "-1.8°C · -18% Wear · +8% Compute",
    },
    "rack_blade|dec_monstera": {
      name: "Verdant Compute Cluster",
      tempDelta: -1.3,
      wearMult: 0.92,
      powerMult: 1.0,
      computeBonus: 0.14,
      harmonyBonus: 6,
      summary: "+14% Compute · -1.3°C · +6 Harmony",
    },
    "rack_storage|dec_fiddle": {
      name: "Canopy Archive",
      tempDelta: -1.2,
      wearMult: 0.9,
      powerMult: 0.85,
      computeBonus: 0.08,
      harmonyBonus: 6,
      summary: "-15% Power · -1.2°C · +6 Harmony",
    },
    "rack_storage|dec_terrarium": {
      name: "Biosphere Vault",
      tempDelta: -1.6,
      wearMult: 0.85,
      powerMult: 0.94,
      computeBonus: 0.18,
      harmonyBonus: 7,
      summary: "+18% Compute · -1.6°C · +7 Harmony",
    },
    "rack_ai|dec_terrarium": {
      name: "Symbiotic Tensor Core",
      tempDelta: -2.4,
      wearMult: 0.86,
      powerMult: 0.92,
      computeBonus: 0.22,
      harmonyBonus: 8,
      summary: "+22% Compute · -2.4°C · +8 Harmony",
    },
    "rack_ai|dec_monstera": {
      name: "Tropical Heat-Sink",
      tempDelta: -2.8,
      wearMult: 0.9,
      powerMult: 0.95,
      computeBonus: 0.1,
      harmonyBonus: 5,
      summary: "-2.8°C Cooling · -5% Power · +5 Harmony",
    },
  };

  function getRackPlantCombo(rackTypeId, plantTypeId) {
    if (!plantTypeId) return null;
    const exact = RACK_PLANT_COMBOS[`${rackTypeId}|${plantTypeId}`];
    if (exact) return exact;
    return {
      name: "Botanical Rack Topper",
      tempDelta: -1.0,
      wearMult: 0.95,
      powerMult: 1.0,
      computeBonus: 0.05,
      harmonyBonus: 3,
      summary: "-1.0°C · +5% Compute · +3 Harmony",
    };
  }

  const LOAN_OPTIONS = [
    {
      id: "microloan",
      name: "Seed Microloan",
      principal: 8000,
      rate: 0.03,
      tag: "3% / 3d",
      description: "Lean bootstrap funding with lighter periodic interest.",
    },
    {
      id: "standard",
      name: "Sanctuary Loan",
      principal: 12500,
      rate: 0.04,
      tag: "4% / 3d",
      description: "Balanced starting capital for servers, cooling & flora.",
    },
    {
      id: "expansion",
      name: "Expansion Credit",
      principal: 20000,
      rate: 0.05,
      tag: "5% / 3d",
      description: "Large Studio/Cloud capital with heavier 5% interest bills.",
    },
  ];

  const SETUP_CATALOG = [
    {
      id: "rack_blade",
      typeId: "rack_blade",
      name: "Blade Server Rack",
      price: 1200,
      stat: "1.6 kW · Compute",
      maxQty: 4,
      spriteType: "server_blade",
      slots: [[7, 0], [6, 0], [5, 0], [4, 0]],
      rot: 0,
    },
    {
      id: "rack_storage",
      typeId: "rack_storage",
      name: "Archival Storage Rack",
      price: 1600,
      stat: "1.1 kW · Storage",
      maxQty: 2,
      spriteType: "server_storage",
      slots: [[7, 1], [6, 1]],
      rot: 0,
    },
    {
      id: "rack_ai",
      typeId: "rack_ai",
      name: "Botanical Tensor Rack",
      price: 2600,
      stat: "2.5 kW · Tensor AI",
      maxQty: 2,
      spriteType: "server_ai",
      slots: [[5, 1], [4, 1]],
      rot: 0,
    },
    {
      id: "cool_unit",
      typeId: "cool_unit",
      name: "Precision Air Handler",
      price: 1400,
      stat: "-22 Heat · Chiller",
      maxQty: 2,
      spriteType: "cool_unit",
      slots: [[7, 2], [5, 2]],
      rot: 3, // Blows cool air North toward racks at gy=0..1
    },
    {
      id: "cool_passive",
      typeId: "cool_passive",
      name: "Moss Bio-Filter Tower",
      price: 780,
      stat: "-11 Heat · Bio-Cool",
      maxQty: 2,
      spriteType: "cool_moss",
      slots: [[6, 2], [4, 2]],
      rot: 0,
    },
    {
      id: "net_uplink",
      typeId: "net_uplink",
      name: "Patch & Cable Hub",
      price: 550,
      stat: "+4% Net · +Uplinks",
      maxQty: 2,
      spriteType: "net_uplink",
      slots: [[8, 2], [8, 3]],
      rot: 0,
    },
    {
      id: "pwr_pdu",
      typeId: "pwr_pdu",
      name: "Distribution Cabinet",
      price: 1100,
      stat: "+12.5 kW · PDU",
      maxQty: 2,
      spriteType: "pwr_pdu",
      slots: [[8, 1], [9, 1]],
      rot: 0,
    },
    {
      id: "wire_bundle",
      typeId: "wire_bundle",
      isWireBundle: true,
      name: "Copper Trunk Wiring",
      price: 180,
      stat: "Connects Picks → ⚡ Socket",
      maxQty: 1,
      spriteType: "wire_copper",
      slots: [],
      rot: 0,
    },
    {
      id: "dec_monstera",
      typeId: "dec_monstera",
      name: "Potted Monstera",
      price: 180,
      stat: "-0.9°C Adj · +Harmony",
      maxQty: 3,
      spriteType: "plant_monstera",
      slots: [[6, 3], [5, 3], [4, 3]],
      rot: 0,
    },
    {
      id: "furn_desk",
      typeId: "furn_desk",
      name: "Technician Workstation",
      price: 850,
      stat: "-28% Hardware Wear",
      maxQty: 1,
      spriteType: "furn_desk",
      slots: [[2, 4]],
      rot: 0,
    },
  ];

  const SETUP_PRESETS = [
    {
      id: "empty",
      name: "Empty Loft",
      picks: {},
    },
    {
      id: "solo",
      name: "Cozy Starter Node",
      picks: { rack_blade: 1, cool_passive: 1, dec_monstera: 1, wire_bundle: 1 },
    },
    {
      id: "studio",
      name: "Green Studio Cluster",
      picks: { rack_blade: 2, cool_unit: 1, net_uplink: 1, dec_monstera: 2, furn_desk: 1, wire_bundle: 1 },
    },
  ];

  const WIRE_TYPES = {
    copper: {
      id: "copper",
      name: "Copper Wire",
      price: 30,
      maxLoadKw: 6.0,
      harmonyPenalty: 0,
    },
    heavy: {
      id: "heavy",
      name: "Heavy-Watt Conduit",
      price: 75,
      maxLoadKw: 18.0,
      harmonyPenalty: 0.4,
    },
  };

  const CIRCUIT_COLORS = [
    "#5EA8AD", // 1: Teal
    "#8EB87E", // 2: Sage Green
    "#E0B462", // 3: Warm Gold
    "#9B8FD1", // 4: Soft Lavender
    "#DF8FA0", // 5: Dusty Rose
    "#6EA6D8", // 6: Sky Blue
    "#D99066", // 7: Peach Copper
    "#B4B87A", // 8: Moss Olive
  ];

  const getCircuitColor = (circuitId) =>
    CIRCUIT_COLORS[(Math.max(1, circuitId || 1) - 1) % CIRCUIT_COLORS.length];

  const isBotanicalType = (typeId) =>
    ["dec_monstera", "dec_fiddle", "dec_snake", "dec_terrarium", "cool_passive"].includes(typeId);
  const isComfortFurnType = (typeId) => ["furn_desk", "furn_bench", "furn_rug"].includes(typeId);


  V.CONFIG = CONFIG;
  V.SEASONS = SEASONS;
  V.PALETTE = PALETTE;
  V.CURRENCIES = CURRENCIES;
  V.detectDefaultCurrency = detectDefaultCurrency;
  V.formatMoney = formatMoney;
  V.CATEGORIES = CATEGORIES;
  V.EQUIPMENT_CATALOG = EQUIPMENT_CATALOG;
  V.LOAN_OPTIONS = LOAN_OPTIONS;
  V.SETUP_CATALOG = SETUP_CATALOG;
  V.SETUP_PRESETS = SETUP_PRESETS;
  V.WIRE_TYPES = WIRE_TYPES;
  V.CIRCUIT_COLORS = CIRCUIT_COLORS;
  V.getCircuitColor = getCircuitColor;
  V.CONTRACT_CATALOG = CONTRACT_CATALOG;
  V.PLANT_TOPPER_TYPES = PLANT_TOPPER_TYPES;
  V.RACK_PLANT_COMBOS = RACK_PLANT_COMBOS;
  V.getRackPlantCombo = getRackPlantCombo;
  V.isBotanicalType = isBotanicalType;
  V.isComfortFurnType = isComfortFurnType;
})(window.Verdant);
