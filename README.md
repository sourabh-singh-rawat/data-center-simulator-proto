# Verdant Rack — Cozy Botanical Isometric Data Center Simulator

An interactive 2:1 isometric HTML5/CSS3/Vanilla JS prototype exploring the visual identity, environment composition, UI layout, and core management mechanics for a cozy botanical data center simulator before Unity implementation.

## Running the Prototype

This prototype has **zero external dependencies** and runs offline.

### Option 1: Open Directly
Double-click `index.html` (or open it in Chrome, Edge, or Firefox).

### Option 2: Local Development Server
```bash
# Python 3
python -m http.server 8080
```
Then open `http://localhost:8080` in your browser.

## Controls & Interactions

- **Pre-Round Setup Draft**: Every round opens in a **Pre-Round Setup** screen where you choose your opening bank loan tier (`Microloan 3%`, `Standard 4%`, `Expansion 5%`), pick starter servers, cooling, wiring bundles, and plants (or use a Quick Loadout preset), then either **Place & Arrange First** on the live floor before starting the clock or click **Start Round ▶** right away.
- **Select & Inspect (`1`)**: Click any server rack, cooling unit, power cabinet, workstation, or plant to inspect live telemetry, upgrade (`Lv. 1–3`), perform maintenance, rotate, or salvage.
- **Build Mode (`2` / `B` to toggle menu)**: Pick any item from **Servers, Networking, Cooling, Power, Furniture, or Decorations** and click an empty floor tile to place it.
- **Power Wires & Circuits (`W` / `P` for Power Grid Overlay)**: Just like *Oxygen Not Included*, equipment only runs when connected by player-drawn power lines to the **pre-installed Utility Wall Socket (`+8.0 kW` on the back-right wall)** or to extra PDUs / UPS Banks you build. Choose **Copper Power Wire (`6 kW` max)** or **Heavy-Watt Conduit (`18 kW` max)** from the **Power** tab or press `W`, click/drag across floor tiles starting from the `⚡ SOCKET` tile to wire equipment, and right-click (or use Demolish `X`) to snip wires. Split overloaded Copper circuits or upgrade to Heavy-Watt Conduit to prevent wire overloads.
- **Rotate (`R`)**: Rotate the placement preview or currently selected object in 90° increments (shows front LEDs/screens and rear exhaust/cabling).
- **Demolish (`X`)**: Click placed equipment to remove it for a 65% salvage refund.
- **Simulation Controls (`Space` / `1×` `2×` `3×`)**: Pause, resume, or speed up time while watching funds, power draw, room temperature, and hardware wear update live.
- **Bank Loan & Transaction Ledger (`L` / `M`)**: You begin with a chosen bank loan (`3–5%` interest billed every `3` days). Press `L` or click the **Loan** pill to pay interest early or repay principal (failing a deadline causes **Bank Foreclosure**). Press `M` or click **Ledger** (or click your **Funds** pill) to toggle the live **Transaction Ledger** sidebar tracking every loan, build, wire, maintenance, upgrade, electricity, and client payout entry with running balance.
- **Clients, Strict SLAs & Rating (`C`)**: Open the Clients panel from the Top HUD (`Clients`) to view **all** available **Personal**, **Studio**, and **Large Cloud** contracts. With zero active clients you earn zero revenue—build equipment, wire it up, and sign clients whose SLAs you can maintain (breaching an SLA drains **SLA Integrity**, cancels the contract at `0%`, and lowers your **Operator Rating (`★`)**). Reach `4.5★+` for a `+10%` reputation payout bonus; drop to **`1.0★` or lower** and clients **Blacklist** your data center (**Game Over**).
- **Day/Night & 4-Season Cycle**: Time progresses through **Spring, Summer, Autumn, and Winter** (`5` days each), shifting outdoor temperatures between cool nights and warm afternoons while updating sunlit and nighttime sanctuary lighting.
- **Rack + Plant Rooftop Combos**: Mount a Monstera, Fiddle-Leaf Fig, Snake Plant, or Terrarium directly on top of any server rack (via Build Mode or the Inspector) to unlock unique combos like *Silent Airflow Blade* or *Symbiotic Tensor Core*.
- **Sanctuary Harmony & Grid Adjacency**: Plants and Moss Bio-Filters cool adjacent servers and boost Harmony (`≥75` grants a Green Sanctuary revenue premium), Network Hubs boost adjacent server revenue, and placing servers directly next to desks/rugs creates acoustic noise penalties.
- **Room Heatmap (`T` / Room Heatmap button)**: Heat diffuses across the `10×10` grid rather than using one global temperature—click **Room Heatmap** in the top-right of the room (or **Thermal** in the bottom toolbar) to view the full-room color gradient, all 100 zone temperatures, and the live Min–Max legend. Rotate chillers (`R`) to aim cool airflow plumes at hot server clusters.
- **Camera**: Drag anywhere on the room to pan, scroll wheel to zoom, or click **Center** in the bottom toolbar.

## Architecture

- `index.html` — Desktop-first `1920×1080` responsive game layout, Top HUD, isometric SVG stage, collapsible Construction Menu, Inspector, and Bottom Toolbar.
- `styles.css` — Cozy botanical-industrial color palette (`#252C32`, `#987354`, `#78977A`, `#E6D9BD`, `#548E91`, `#D9A65B`) and restrained CSS animations (LEDs, fan rotor, plant sway, airflow, coffee steam).
- `js/config.js` — `CONFIG`, `PALETTE`, `CURRENCIES`, `EQUIPMENT_CATALOG`, and `CONTRACT_CATALOG`.
- `js/iso.js` — `IsoMath` (true 2:1 projection + 4-way rotated 3D faces) and `SpriteRenderer`.
- `js/simulation.js` — `GameState`, `AdjacencySystem`, `ThermalSystem`, `ContractSystem`, `SimulationEngine`, and `PlacementSystem`.
- `js/renderer.js` — `WorldRenderer` (architecture, flooring, full-room thermal heatmap, cables, depth-sorted entities, adjacency links, airflow, lighting).
- `js/ui.js` — `UIManager` (HUD, currency selector, construction menu, inspector, contracts drawer, heatmap legend).
- `app.js` — `InputController` and simulation loop bootstrapper.
