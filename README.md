# Tata Steel KIM — CAP Reconciliation Dashboard

**Live Demo (GitHub Pages):** [https://ayushsahoo19.github.io/AI-Reconciliation-Dashboard/](https://ayushsahoo19.github.io/AI-Reconciliation-Dashboard/)

An interactive, modern executive web dashboard and Power BI template suite designed for **Tata Steel KIM Equipment Maintenance (OMQ — Raw Material)** to reconcile **CAP Value (Allocated Budget)** vs. **CAP & Non-Cap Consumption** across heavy mining fleet units (HD785-7 Dumpers: `N10706`, `N10710`, `N10711`, `N10712`).

## Key Features

- **Clean Segregated Workspace Views**:
  - **Overview**: Hero electric-blue CAP Value vs. Consumption summary banner with sparkline bars, 4 executive KPI cards, Category Spend Donut, Reconciliation Variance highlight cards, Year/Slab/Cumulative Spline Trend, and a Slab-wise CAP Value vs. CAP Consumption Bar & Trend comparison (`Bar + Trend`, `Bars Only`, `Net Variance`).
  - **Slab & Year Analysis**: Slab-wise column charts (`vs CAP Value`, `Cap vs Non-Cap`, `Stacked`), Monthly Fleet SMR & CAP Value Area Curve, Year-wise CAP Value Calculation Matrix (with Cost/Hr Rate Splits), HMR Interval Matrix (`0–30,000 HMR`), and clickable **UMC / Material Drill-Down**.
  - **Decomposition Trees**: Interactive 3-step root-cause drill-down trees for Year-wise CAP Value drivers (`Year → Cost/Hr & Parity → Monthly SMR`) and Material Consumption hierarchy (`Year/Slab → Material/UMC → Description & VMI Stock`).
  - **VMI & Slab 5 Fleet**: Page 2 VMI Stock Explorer (844 material PO lines with Deficit/Zero/In-Stock filters) and Page 3 Slab 5 Multi-Dumper Fleet benchmark (`N10706`–`N10712`).
  - **CAP Forecast**: Interactive Phase 2 planning calculator to forecast future slab budgets, predicted spend at historical burn ratios, contingency reserves, and high-impact UMC spares to pre-order.
- **Power BI Assets**:
  - `REconcilation v-3.pbix` (original Power BI report) and `REconcilation_Modern_Bsinx_v4.pbix` (upgraded layout)
  - `powerbi_templates/Bsinx_Modern_Theme.json` (importable Power BI JSON theme)
  - `powerbi_templates/Bsinx_Canvas_Page1_Main.svg` & `Bsinx_Canvas_Page2_VMI_Explorer.svg` (SVG canvas background templates)

## Running Locally

Start a lightweight local HTTP server from the project root:

```bash
python -m http.server 8085
```

Then open [http://localhost:8085/index.html](http://localhost:8085/index.html) in your browser.

## Project Structure

```text
├── index.html                           # Main interactive dashboard UI
├── styles.css                           # Clean executive design system (Light & Dark modes)
├── app.js                               # Filtering, Chart.js visuals, tables, trees & forecast engine
├── dashboard_data.js                    # Pre-parsed dataset extracted from Modified Dashboard.xlsx
├── Modified Dashboard.xlsx              # Source Excel reconciliation workbook
├── REconcilation v-3.pbix               # Original Power BI report
├── REconcilation_Modern_Bsinx_v4.pbix   # Upgraded Power BI report
├── Reconcillation Dashboard.pptx        # Dashboard documentation & Way Forward deck
└── powerbi_templates/                   # Power BI custom JSON theme & SVG canvas templates
```
