# Decisions and development record · GROUP_03

How the study moved from W1 to C3, which decisions changed or were kept, and the evidence for each. Section numbers (§) refer to the notebooks listed in `README.md`.

## 1. How the question evolved

| Stage | Question / focus | Why it changed or stayed | Evidence |
|---|---|---|---|
| W1 | Two candidates: (A) emergency care by age group and facility type; (B) public vs. private gap in hospital case complexity. Leaning to A. | A had a full file loaded (8.9 M rows); B rested on one GRD row. | `docs/earlier_deliverables/W1_report.pdf` |
| C1 | Line B, reframed: among privately insured patients (Isapre / Particular) treated in the **public** network, is their severity profile different from FONASA beneficiaries? | Open GRD data covers only the public network, so a public-vs-private hospital comparison was not possible; B was kept because the full GRD files proved workable. | Notebook 01 §4 |
| W2 | Same question, rebuilt on full 2020–2024 files with more columns; validation, leakage audit and a chronological split for a future predictive use. | C1 itself listed missing variables (age, sex, hospital, patient id) and a coarse duplicate check. | Notebook 04 §2, §7, §8 |
| C2 | Regression route: estimate each discharge's GRD weight at admission and add the estimates up per hospital-year (annual case-mix load). The severity gap by insurance was kept as a descriptive, adjusted analysis. | A weight model connects to how FONASA pays (base price × weight); the severity question remained, now controlled for age, hospital and diagnosis as the C2 instructions asked. | Notebook 05 §1, §7 |
| W3 / C3 | Same study, communicated to a FONASA budget analyst: can the model's estimates be used, and with which cautions? | Audience and tasks chosen for W3; C3 reuses them for Presentation 1. | Notebook 06 §1 |

## 2. Feedback → action

### W1 and C1 feedback, acted on in W2

| # | Issue | Action | Evidence |
|---|---|---|---|
| 1 | W1: GRD line checked on one record only | Full files 2020–2024 processed; encoding and malformed-line checks on all rows | 03 §2–§4; 04 §1, §4 |
| 2 | W1: README empty; notebook not fully executed | README rebuilt with provenance; notebook runs top to bottom with a fixed seed | 04 (all cells) |
| 3 | C1 §3.2: duplicate check limited to five columns | Patient identifier loaded and hashed; duplicate rates compared | 04 §1, §4 |
| 4 | C1 §6.5, §5.6: hospital code, age, sex and diagnosis group missing | `COD_HOSPITAL`, `SEXO`, `FECHA_NACIMIENTO`, `IR_29301_COD_GRD` loaded; Establecimientos join with coverage reported | 03 §5–§6; 04 §1, §3 |
| 5 | Self-audit: severity read as integer for 2020–2021 made the high-severity share 0% | Explicit string type on reload; values match C1 | 04 §1, §5 |

### W2 feedback, acted on in C2

| Code | Issue | Action | Evidence |
|---|---|---|---|
| C3 | Bad lines skipped without counting them | Raw lines counted per file and compared with loaded rows | 05 §3.1 |
| E3, F2 | Patient-level mitigation did not work: the identifier is one value per row | Claim withdrawn; no patient identifier used; patient-level separation stated as not verifiable | 05 §3.2 |
| F4 | GroupKFold mixed years for a prospective use | Replaced by a calendar split: train 2020–2022, validation 2023, test 2024 | 05 §4 |
| G1 | Windows paths and file names | Paths set once, overridable by environment variables | 05 §2 |
| Instruction 1 | Control the severity gap for age, diagnosis and hospital | Direct standardisation in three specifications | 05 §7 |
| Instruction 2 | Use the official MAI base price, not the MCC tariff | No peso conversion: the MAI base price was not found in an official open source; results stay in weight units | 05 §8 |

### C2 and W3 feedback, acted on in C3

- **C2:** the instructor's feedback raised no issues to correct. The C2 analysis is therefore kept as submitted; C3 changes only how it is organised and communicated (§5).
- **W3:** full marks with no comments. The three views and the visual system are kept as submitted (including the title and label corrections described in §4) and reused in the C3 presentations.

## 3. Main decisions and their reasons

| Decision | Reason | Effect on the results | Status in C3 |
|---|---|---|---|
| Add 2020 to test the 2021 anomaly | 2021 was the first year in C1 and already a pandemic year | The raw severity gap is +0.1 pp in 2020 and −1.8 pp in 2021, against +4.9 to +5.5 pp in 2022–2024: the reversal covers both pandemic years, so 2020–2021 are read as a pandemic period, not a one-year anomaly (02 §4) | Kept |
| Unit = one discharge, not one patient | The identifier cannot link patients (05 §3.2) | Repeated admissions may make errors correlated; stated as a limit | Kept |
| Exclude ambulatory-surgery records without clinical grouping (severity 0, mortality 0) | Severity scales are not meaningful for same-day procedures | Removes 80–212 K records per year, 2020–2024 (01 §5, 02 §4) | Kept |
| Insurance groups FONASA / PRIVATE (Isapre + Particular) / MILITARY; "DESCONOCIDO" excluded | Matches the business question | PRIVATE is about 1% of the test discharges (8,435 of 873,711) | Kept |
| Only admission-time inputs (age, sex, insurance, admission type, hospital) | The estimate must exist before the GRD code is assigned; post-discharge fields leak the target | Model R² on discharges is low (0.083) but hospital totals are useful | Kept |
| Calendar split; 2024 used once for testing | A prospective use cannot look into the future | Test results are a fair check of the setting chosen on 2023 | Kept |
| Ridge regression vs. train-mean reference | Simple, explainable, scales to millions of rows; minimises squared error, so it estimates the average weight of each type of admission, the quantity that adds up over a hospital-year | WAPE 5.4% vs 12.6%; national total +4.7% vs +2.1% | Kept |
| Report weight units, not pesos | No verified MAI base price; MCC tariff must not be used | No fiscal amount is claimed | Kept |
| Show previous-year load as a context baseline | An analyst would compare against it | It beats the model per hospital (3.9% on 68 hospitals), which the W3 title now states | Kept, with the W3 change below |

## 4. W3 design selection

From the C2 outputs we selected three views that serve one decision (*can the analyst use the model's estimates, and with which cautions?*):

1. **Estimated vs. observed load per hospital** (scatter, log scale, ±10% band): the hospital-level behaviour the analyst would rely on.
2. **Error of three methods** (bars, two panels on one % scale): ranks the model against the flat average and last year's load, per hospital and for the national total.
3. **Severity gap before and after adjustment** (paired points with arrows, three panels): checks whether the insurance-group difference behind the model's largest bias is mostly case mix.

Each view has a first draft and a final version on the same values (`outputs/w3/pair*_before_after.png`). Changes made after the first W3 draft: the View 2 title now names that last year's load is closer per hospital, instead of only the gain over the flat average; the View 3 title states the pattern shared by all specifications (22%–59% of the gap remains) instead of the most favourable one; label overlaps were removed; the View 3 source note was corrected (descriptive 2020–2024 comparison, not the model test). The full reasoning, rules and limits are in notebook 06 and in the W3 document.

## 5. Changes made for C3

- Notebooks renumbered in reading order (01–06) in one repository, with a README and this record.
- C1 notebooks re-executed so their outputs are complete and readable; the earlier C1 main notebook had failed cells (`ParserError`, `IndexError`) and the polished version had never been executed. The data-export cell is not run (no data files submitted).
- W2 figures made visible inside notebook 04.
- W3 notebook pointed to the C2 notebook in this repository and re-executed; values unchanged.
- All data files and data extracts removed from the delivery; only summary outputs remain.

## 6. Contributions

| Stage | Miguel Figueroa | Sebastián Bünzli |
|---|---|---|
| W1 | Candidate A: sources, Urgencias data check | Candidate B: sources, GRD data check; report assembly |
| C1 | Joint work: no specific tasks were delegated; both members worked on the data checks, analysis, report and slides | (same) |
| W2 | Joint work: no specific tasks were delegated; both members worked on extraction, validation, EDA and the split | (same) |
| C2 | Brief and presentation; review of interpretation and limits; checked that brief and slides match the notebook | Data pipeline from W1/C1/W2; feature design; model code and execution |
| W3 | Visual system notebook: audience, design rules, three views, first explanations | Execution; title and label corrections; W3 document |
| C3 | Joint work: no specific tasks were delegated; both members prepared the repository and the two presentations | (same) |

## 7. AI use

See `README.md` and the AI notes in each notebook. In C3, Claude (Anthropic) helped assemble the repository, re-execute notebooks and draft this record; the team checked every statement against the notebooks' saved outputs.
