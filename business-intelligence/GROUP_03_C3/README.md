# GROUP_03 · C3 — Can admission-time data give FONASA an early estimate of each public hospital's case-mix load?

**Business Intelligence (IIB423T-1) · Universidad del Desarrollo**
**Team:** Miguel Figueroa, Sebastián Bünzli · **Group:** 03
**Version assessed:** C3 v1.0, 24 November 2026 (this folder as submitted through Canvas).

## Question and central message

**Question.** Can the relative GRD weight of each hospital discharge be estimated from information known at admission, and does adding those estimates up per hospital give a FONASA budget analyst a better early picture of each public hospital's annual case-mix load than a flat average?

**Central message.** Yes, with cautions. On the untouched 2024 test year, the ridge model's hospital-level error (WAPE) is 5.4% against 12.6% for the flat average, and 57 of 72 hospitals fall within ±10% of their observed load (24 with the flat average). The model overestimates the national total by 4.7%, it still takes each hospital's number of discharges as known, and last year's load is closer per hospital (3.9% on 68 hospitals). Insurance-group differences in severity that motivated C1 shrink after case-mix adjustment, but how much remains depends on the controls (22%–59% of the 2022–2024 gap).

**Audience (simulated, Presentation 1).** A budget analyst at FONASA or at a Servicio de Salud who plans the yearly case-mix load of public hospitals. FONASA pays each hospital *base price × GRD weight*, so the sum of weights per hospital is the volume part of its funding.

## Pipeline and reading order

Read the notebooks in this order. Every notebook is saved **executed, with its outputs**; nothing needs to be run.

| # | Notebook | Stage | What it does | Main saved outputs |
|---|---|---|---|---|
| 1 | `notebooks/01_C1_severity_by_insurance.ipynb` | C1 | Data-quality checks on the raw GRD files (encodings, malformed lines, 2022 "EXTERNO" file), cleaning rules, first KPIs: high-severity share, mean weight and urgent-admission share by insurance group, 2021–2024 | KPI tables and two trend charts in the notebook |
| 2 | `notebooks/02_C1_addendum_2020.ipynb` | C1 | Adds 2020 to test whether the 2021 anomaly is a pandemic effect | 2020–2024 KPI tables and charts |
| 3 | `notebooks/03_W2_explore_and_extract.ipynb` | W2 | Inspects raw headers for all years, detects key columns, joins the DEIS Establecimientos base, builds the processed extracts | Column checks, duplicate rates, extraction report |
| 4 | `notebooks/04_W2_validation.ipynb` | W2 | Feedback → action from W1/C1, data dictionary, validation checks, EDA, population and sampling, leakage audit, chronological split | `outputs/w2/fig1–fig3`, validation and split tables in the notebook |
| 5 | `notebooks/05_C2_model.ipynb` | C2 | Ridge regression of the GRD weight with admission-time inputs vs. a train-mean reference; tuning on 2023, single test on 2024; hospital-year load; severity gap by insurance with descriptive standardisation | `outputs/c2/c2_results_summary.json`, `outputs/c2/c2_hospital_load_observed_vs_predicted.png` |
| 6 | `notebooks/06_W3_visual_system.ipynb` | W3 | Audience and tasks, visual system guide (in code), three views with before/after versions, limits; checks that its values match C2 | `outputs/w3/view*_before/after.png|svg`, `pair*_before_after.png`, `w3_values.json` |

```
Raw FONASA GRD files 2020–2024 + DEIS Establecimientos
   │  01–02  C1: quality checks, cleaning rules, first KPIs by insurance group
   │  03     W2: extraction of the analytical columns + establishment join → processed extracts (not submitted)
   │  04     W2: validation, EDA, leakage audit, chronological split
   │  05     C2: model vs. reference, 2024 test, hospital-year load, adjusted severity gap → c2_results_summary.json
   ▼  06     W3: three views built from C2 results under one visual system → outputs/w3
Presentations (presentations/) use only numbers and charts from outputs/c2 and outputs/w3
```

Decisions, feedback use and how the study changed from W1 to C3 are in **`DECISIONS.md`**.

## Folder structure

```
GROUP_03_C3/
  README.md                     this file: question, reading order, data, software
  DECISIONS.md                  process record: decisions, feedback → action, W3 design selection, contributions, AI use
  notebooks/                    01–06, executed (see table above)
  outputs/
    w2/                         EDA figures saved by notebook 04
    c2/                         results summary (JSON) and hospital-load figure saved by notebook 05
    w3/                         final views and before/after versions (PNG + editable SVG), w3_values.json
  docs/earlier_deliverables/    W1 report, C1 slides, C2 brief, C2 presentation and W3 document as submitted
  presentations/                C3 Presentation 1 (Audience) and Presentation 2 (Internal Review)
```

## Data

**No data files are included**, as the C3 brief requires. The notebooks show compact summary tables and charts only.

| Source | Version / files | Period | Provenance |
|---|---|---|---|
| FONASA GRD open data (public hospital network) | `GRD_PUBLICO_2020.txt`, `GRD_PUBLICO_2021.txt`, `GRD_PUBLICO_EXTERNO_2022.txt`, `GRD_PUBLICO_2023.txt`, `GRD_PUBLICO_2024.txt`; pipe-separated; latin1 (2020, 2021, 2024) and UTF-16 (2022, 2023) | Discharges 2020–2024 | [FONASA Datos Abiertos](https://datosabiertos.fonasa.cl/) (files delivered dynamically by the portal, retrieved September 2026 with the course download script) |
| DEIS Base de Establecimientos + data dictionaries | Annual bases 2020–2024 | 2020–2024 | [DEIS datos abiertos](https://deis.minsal.cl/#datosabiertos) |

- **One row** = one hospital discharge (*egreso*) from a public hospital; not one patient.
- **Records:** 4,657,061 discharges read (2020: 781,912 · 2021: 816,909 · 2022: 932,840 · 2023: 1,039,587 · 2024: 1,085,813). The analytical population (known insurance group, not an ambulatory-surgery record without clinical grouping, known severity) has 3,889,686 discharges: training 2020–2022 (2,169,991), validation 2023 (845,984), test 2024 (873,711); 72 hospitals in the test year.
- **Key variables:** `IR_29301_PESO` → `PESO_num` (relative GRD weight, dimensionless, the target); `IR_29301_SEVERIDAD` (severity 1–3); `PREVISION` → insurance group (FONASA / PRIVATE = Isapre + Particular / MILITARY); `TIPO_INGRESO`; age from `FECHA_NACIMIENTO`; `SEXO`; hospital code (`COD_HOSPITAL` → `ESTAB`).
- **Units:** weights in weight units (an average case ≈ 1); hospital annual load in weight units (thousands in W3); errors in %; severity gaps in percentage points. No peso amounts: the official MAI base price was not found in an open, citable source (see `DECISIONS.md`).
- Details of each check (encodings, malformed lines, duplicates, identifier quality, rows lost) are in notebooks 01, 03, 04 and 05 §3.

## Visual system

The rules are written in `06_W3_visual_system.ipynb` §2 and implemented once in code in the same notebook (colour dictionary `C`, labels `LABEL`, markers `MARK`, `apply_style()`, `frame()`); every final view calls them. Final views and their earlier versions are saved in `outputs/w3/` as PNG (for slides) and SVG (editable, text kept as text). The presentation charts reuse these files. Earlier charts from C1, W2 and C2 are kept as they were produced, as evidence of the development; they do not follow the W3 rules.

## Software

- Python 3.13 with pandas, NumPy, scikit-learn (Ridge, ColumnTransformer, OneHotEncoder, StandardScaler, SimpleImputer), Matplotlib, Pillow, IPython.
- Versions on the machine that produced the C3 executions: pandas 3.0.1, NumPy 2.4.4, scikit-learn 1.8.0, Matplotlib 3.10.8, IPython 9.11.
- No installation or setup is needed to review the work: read the executed notebooks and the saved outputs.

## How each notebook was executed

| Notebook | Execution |
|---|---|
| 01, 02 (C1) | Re-executed for C3 on 23 November 2026 on the original raw files, top to bottom. Two changes from the C1 versions: charts are shown inline (C1 saved them to disk only), and the final export cell, which wrote raw extracts and cleaned tables to `data/`, is not run, because data files are not submitted. Both changes are marked in the notebooks. |
| 03, 04 (W2) | Saved outputs as executed for W2. In 04, a display cell was added after each figure so the saved figure is visible without running code. |
| 05 (C2) | Saved outputs as executed for C2 (10 November 2026). Re-running it on 22 November 2026 reproduced `c2_results_summary.json` exactly (only fitting times differed). |
| 06 (W3) | Executed for C3 on 23 November 2026; it reads the tables produced by 05 and checks its headline values against C2 (all agree). |

## AI use

We used Claude (Anthropic) throughout the project: to troubleshoot environment and encoding errors, to draft and debug analysis and plotting code, to draft first versions of explanations, and to organise this repository. We checked its suggestions by running the code on the real files, comparing values across notebooks and with earlier deliverables, and verifying cited sources ourselves. Analytical and design decisions, and their explanations, are ours. Stage-level AI notes are in each notebook.
