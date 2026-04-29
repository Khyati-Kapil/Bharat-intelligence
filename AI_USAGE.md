# AI Usage Notes

## Purpose of AI in this project
AI was used as a productivity accelerator for drafting code structure, generating UI scaffolding, and documenting findings faster. It was not treated as authoritative for forensic truth.

## Where AI helped materially
### 1) Fast scaffolding
- Generated initial modular structure for processing, API, and UI.
- Reduced setup time for end-to-end prototype.

### 2) Coverage of edge-case categories
- Helped enumerate likely failure dimensions: identity drift, timezone mismatch, effective-date overlap.

### 3) Documentation throughput
- Accelerated creation of first-pass incident docs and operational checklists.

## Where AI was insufficient
### 1) Domain-specific reconciliation nuance
- AI tends to propose simplistic matching heuristics.
- Payroll forensics required human constraints around explainability and risk containment.

### 2) Runtime and data validation
- AI-generated code still required local execution, debugging, and iterative correction.
- Correctness depended on human-led spot checks and output verification.

### 3) Product communication quality
- Early drafts were technically correct but not PM-friendly enough in tone and clarity.
- Human rewriting was necessary for stakeholder-ready artifacts.

## Where we overrode or corrected AI outputs
1. Rejected one-pass join-style logic in favor of staged forensic pipeline.
2. Enforced explicit uncertainty (`needs_manual_review`, `review_reason`) over silent assumptions.
3. Strengthened docs with falsifiability and decision-oriented framing.
4. Improved frontend interaction quality (pagination, distinct tab behaviors, export/action wiring).

## Quality controls used with AI
- Deterministic transforms and clear reason codes.
- Manual review gates for ambiguous rows.
- Independent recomputation checks for owed amounts.
- Iterative UI validation against reference layout and usability goals.

## Practical takeaway
AI improved speed and breadth, but final quality came from human product judgment, domain-specific constraints, and repeated verification.
