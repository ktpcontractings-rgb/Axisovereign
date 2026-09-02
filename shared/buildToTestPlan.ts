export const BUILD_TO_TEST_PLAN_VERSION = "AXS-BTT-1.0" as const;

export type BuildToTestReleaseImpact = "blocks_manifest" | "blocks_prototype" | "blocks_delivery" | "advisory";
export type BuildToTestStage = "intake" | "design_control" | "process_development" | "build" | "inspection" | "testing" | "disposition" | "counsel" | "release";

export type BuildToTestPlanItem = {
  workCode: string;
  sequence: number;
  stage: BuildToTestStage;
  title: string;
  responsibleRole: string;
  predecessorCodes: string[];
  requiredArtifactTypes: string[];
  requiredPackageArtifactRoles: Array<"design" | "specification" | "drawing" | "gcode" | "simulation" | "license_agreement" | "test_protocol" | "other">;
  completionCriteria: string;
  releaseImpact: BuildToTestReleaseImpact;
};

export const BUILD_TO_TEST_PLAN: readonly BuildToTestPlanItem[] = [
  {
    workCode: "BTT-01",
    sequence: 1,
    stage: "intake",
    title: "Controlled design-input and evidence intake",
    responsibleRole: "Technical Package Coordinator",
    predecessorCodes: [],
    requiredArtifactTypes: ["design-input register", "source geometry with declared units", "material specification", "load-case and acceptance-target definition"],
    requiredPackageArtifactRoles: ["design", "specification"],
    completionCriteria: "Every input is stored in the Vault, checksum-linked, revision identified, classified, and separated into verified evidence, owner-supplied assertion, engineering assumption, and unresolved input.",
    releaseImpact: "blocks_manifest",
  },
  {
    workCode: "BTT-02",
    sequence: 2,
    stage: "design_control",
    title: "Geometry, revision, and confidential-IP boundary review",
    responsibleRole: "Lattice Engineering Lead",
    predecessorCodes: ["BTT-01"],
    requiredArtifactTypes: ["geometry inspection report", "revision record", "units confirmation", "Dynamic Root metadata-only custody reference"],
    requiredPackageArtifactRoles: ["design", "drawing"],
    completionCriteria: "A qualified reviewer confirms the exact geometry revision and units, records inspectability/manifold findings, and verifies that no Dynamic Root substance is present in the package record.",
    releaseImpact: "blocks_manifest",
  },
  {
    workCode: "BTT-03",
    sequence: 3,
    stage: "process_development",
    title: "Ti-6Al-4V powder and material qualification basis",
    responsibleRole: "Materials Engineering Lead",
    predecessorCodes: ["BTT-01"],
    requiredArtifactTypes: ["powder certificate", "chemistry and particle-size distribution", "lot and reuse-history record", "material allowables or cited test basis"],
    requiredPackageArtifactRoles: ["specification"],
    completionCriteria: "The material lot, condition, powder history, governing specification, and any limitations are identified and accepted by a qualified materials reviewer.",
    releaseImpact: "blocks_prototype",
  },
  {
    workCode: "BTT-04",
    sequence: 4,
    stage: "process_development",
    title: "LPBF machine qualification and parameter-development plan",
    responsibleRole: "Additive Manufacturing Process Engineer",
    predecessorCodes: ["BTT-02", "BTT-03"],
    requiredArtifactTypes: ["machine and firmware profile", "calibration status", "shielding-gas and oxygen-control plan", "parameter matrix or DOE", "scan/orientation/support strategy"],
    requiredPackageArtifactRoles: ["specification", "test_protocol"],
    completionCriteria: "A named machine, firmware, calibrated configuration, powder lot, candidate parameter matrix, monitoring plan, and bounded development procedure are accepted; no generic machine-ready recipe is inferred.",
    releaseImpact: "blocks_prototype",
  },
  {
    workCode: "BTT-05",
    sequence: 5,
    stage: "design_control",
    title: "Simulation and analytical basis",
    responsibleRole: "Simulation and Structural Analysis Lead",
    predecessorCodes: ["BTT-02", "BTT-03"],
    requiredArtifactTypes: ["model identity", "geometry/material hashes", "loads and boundary conditions", "mesh and convergence record", "solver outputs", "uncertainty statement"],
    requiredPackageArtifactRoles: ["simulation", "specification"],
    completionCriteria: "The analysis is reproducible from identified inputs and states uncertainty and review status; simulation is not represented as physical validation.",
    releaseImpact: "blocks_manifest",
  },
  {
    workCode: "BTT-06",
    sequence: 6,
    stage: "process_development",
    title: "Build-readiness review and controlled traveler",
    responsibleRole: "Qualified Manufacturing Reviewer",
    predecessorCodes: ["BTT-02", "BTT-03", "BTT-04", "BTT-05"],
    requiredArtifactTypes: ["build traveler", "orientation/support record", "slicer and post-processor identity", "inspection plan", "safety envelope", "deviation process"],
    requiredPackageArtifactRoles: ["design", "specification", "drawing", "test_protocol"],
    completionCriteria: "The exact pre-build file set, traveler, machine/material configuration, inspection plan, and stop/deviation criteria are reviewed and approved for a bounded independent prototype build.",
    releaseImpact: "blocks_prototype",
  },
  {
    workCode: "BTT-07",
    sequence: 7,
    stage: "build",
    title: "Independent coupon build execution record",
    responsibleRole: "Independent LPBF Fabricator",
    predecessorCodes: ["BTT-06"],
    requiredArtifactTypes: ["signed build traveler", "machine log", "powder-lot traceability", "in-process monitoring record", "build report", "deviation report and photographs"],
    requiredPackageArtifactRoles: ["gcode", "other"],
    completionCriteria: "The independent fabricator returns the executed traveler, actual machine/material parameters, logs, deviations, build identifier, and custody references as submitted evidence.",
    releaseImpact: "blocks_delivery",
  },
  {
    workCode: "BTT-08",
    sequence: 8,
    stage: "inspection",
    title: "Post-processing, dimensional inspection, and NDE",
    responsibleRole: "Independent Metrology and Materials Laboratory",
    predecessorCodes: ["BTT-07"],
    requiredArtifactTypes: ["post-process record", "dimensional or CT inspection", "surface-condition record", "NDE results", "coupon acceptance and nonconformance record"],
    requiredPackageArtifactRoles: ["other"],
    completionCriteria: "Post-processing and inspection results are traceable to the build/coupon IDs, calibrated equipment, methods, acceptance criteria, and recorded nonconformances.",
    releaseImpact: "blocks_delivery",
  },
  {
    workCode: "BTT-09",
    sequence: 9,
    stage: "testing",
    title: "Physical stress-test execution",
    responsibleRole: "Independent Qualified Test Laboratory",
    predecessorCodes: ["BTT-08"],
    requiredArtifactTypes: ["approved test procedure", "fixture and load-path definition", "calibration certificates", "raw data", "failure/termination record", "uncertainty statement", "chain-of-custody record"],
    requiredPackageArtifactRoles: ["test_protocol", "other"],
    completionCriteria: "A qualified independent laboratory returns raw and reduced data tied to coupon identity, calibrated instrumentation, specified acceptance criteria, uncertainty, deviations, and termination conditions.",
    releaseImpact: "blocks_delivery",
  },
  {
    workCode: "BTT-10",
    sequence: 10,
    stage: "disposition",
    title: "Simulation correlation and technical disposition",
    responsibleRole: "Independent Qualified Technical Reviewer",
    predecessorCodes: ["BTT-05", "BTT-09"],
    requiredArtifactTypes: ["simulation-to-test correlation", "deviation disposition", "claim-evidence matrix", "limitations", "recommended revision or acceptance disposition"],
    requiredPackageArtifactRoles: ["simulation", "other"],
    completionCriteria: "A qualified reviewer records what the evidence supports, rejects unsupported claims, identifies uncertainty and limitations, and issues a bounded disposition for the exact package revision.",
    releaseImpact: "blocks_delivery",
  },
  {
    workCode: "BTT-11",
    sequence: 11,
    stage: "counsel",
    title: "Counsel review of prototype terms and controlled use",
    responsibleRole: "Axi Sovereign Counsel",
    predecessorCodes: ["BTT-06"],
    requiredArtifactTypes: ["counsel review reference", "permitted-use language", "recipient and confidentiality scope", "IP/export-control issue disposition"],
    requiredPackageArtifactRoles: ["license_agreement", "specification"],
    completionCriteria: "Counsel records the agreement/review reference and unresolved conditions; the application records the review but does not determine legal sufficiency or enforceability.",
    releaseImpact: "blocks_prototype",
  },
  {
    workCode: "BTT-12",
    sequence: 12,
    stage: "release",
    title: "Final manifest and controlled-release disposition",
    responsibleRole: "Technical Package Coordinator",
    predecessorCodes: ["BTT-10", "BTT-11"],
    requiredArtifactTypes: ["frozen approved-artifact manifest", "technical disposition", "counsel reference", "release authorization or explicit non-release disposition"],
    requiredPackageArtifactRoles: ["design", "specification", "test_protocol", "license_agreement"],
    completionCriteria: "The coordinator records whether the exact package is withheld, approved for bounded prototype use, or approved for controlled delivery; no external transfer occurs through this record.",
    releaseImpact: "blocks_delivery",
  },
] as const;

export const BUILD_TO_TEST_WORK_CODES = new Set(BUILD_TO_TEST_PLAN.map(item => item.workCode));
