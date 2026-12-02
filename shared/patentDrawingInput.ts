import { PATENT_SCENE_JSON_SCHEMA } from "./patentDrawing";
import { PATENT_SCENE_V2_JSON_SCHEMA } from "./patentDrawingV2";

/** Version-specific strict schemas; v1 remains byte-for-byte compatible for stored drafts. */
export const PATENT_DRAWING_INPUT_JSON_SCHEMA = {
  anyOf: [PATENT_SCENE_JSON_SCHEMA, PATENT_SCENE_V2_JSON_SCHEMA],
  description: "Strict versioned vector scene: version1 preserves existing drafts; version2 adds bounded grouping frames, brackets, annotation labels and fixed vector icons. Independent source/meaning review remains required.",
};
