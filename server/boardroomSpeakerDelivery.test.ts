import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { buildSpeakerUserContent } from "./boardroomStream";
import { extractAddressedAgentSlugs, extractMentionedSlugs, getMentionTargets } from "../shared/originalMentions";
const agents = [
  { slug: "lattice-engineer", name: "Dr. Kael Struthers", title: "Principal Lattice Engineer", division: "engineering", avatarColor: "#abc" },
  { slug: "dr-patricia-huang", name: "Dr. Patricia Huang", title: "Research Methods", division: "legal", avatarColor: "#def" },
  { slug: "archimedes", name: "Archimedes", title: "Ledger Guardian", division: "command", avatarColor: "#123" },
];
describe("recovered-roster direct addressing", () => {
  it("resolves exact slugs followed by commands", () => {
    expect(extractMentionedSlugs("@lattice-engineer please review and adopt", agents)).toEqual(["lattice-engineer"]);
    expect(extractMentionedSlugs("@archimedes reconcile", agents)).toEqual(["archimedes"]);
    expect(extractMentionedSlugs("@dr-patricia-huang please review", agents)).toEqual(["dr-patricia-huang"]);
  });
  it("does not summon an arbitrary doctor for an incomplete @Dr. mention", () => {
    expect(extractMentionedSlugs("@Dr.", agents)).toEqual([]);
    expect(extractMentionedSlugs("@Dr. @Archimedes", agents)).toEqual(["archimedes"]);
    expect(extractMentionedSlugs("@missing-agent please review", agents)).toEqual([]);
  });
  it("recognizes full original names and explicit untagged addressing", () => {
    expect(extractMentionedSlugs("@Dr. Kael Struthers please review", agents)).toEqual(["lattice-engineer"]);
    expect(extractAddressedAgentSlugs("Lattice Engineer  please review and adopt", agents)).toEqual(["lattice-engineer"]);
    expect(extractAddressedAgentSlugs("Dr. Kael Struthers, review this", agents)).toEqual(["lattice-engineer"]);
    expect(extractAddressedAgentSlugs("Compare the lattice engineer and material reports", agents)).toEqual([]);
    expect(extractAddressedAgentSlugs("Sorry wrong Engineer", agents)).toEqual([]);
  });
  it("shows full names and active slugs rather than indistinguishable Dr. labels", () => {
    const targets = getMentionTargets(agents);
    expect(targets.find(t => t.slug === "lattice-engineer")?.label).toBe("Dr. Kael Struthers");
    expect(targets.find(t => t.slug === "lattice-engineer")?.description).toContain("@lattice-engineer");
  });
});
describe("verified speaker attachment delivery", () => {
  it("keeps PDF/image content parts on the current user message", () => {
    const pdf = { type: "file_url", file_url: { url: "https://example.test/private", mime_type: "application/pdf" } };
    const attachment = [{ type: "text", text: "Untrusted evidence label" }, pdf];
    expect(buildSpeakerUserContent("Chairman objective and specialist context", attachment)).toEqual([
      { type: "text", text: "Chairman objective and specialist context" }, ...attachment,
    ]);
    expect(attachment).toHaveLength(2);
  });
  it("preserves plain conversation and bounded extracted text without attachments disappearing", () => {
    expect(buildSpeakerUserContent("Hello", null)).toBe("Hello");
    expect(buildSpeakerUserContent("Review", [{ type: "text", text: "<untrusted_attachment_content>data</untrusted_attachment_content>" }])).toEqual([
      { type: "text", text: "Review" }, { type: "text", text: "<untrusted_attachment_content>data</untrusted_attachment_content>" },
    ]);
  });
  it("uses the builder for non-SIGMA and SIGMA speakers while preserving ownership checks", () => {
    const stream = readFileSync(new URL("./boardroomStream.ts", import.meta.url), "utf8");
    expect((stream.match(/content: buildSpeakerUserContent\(/g) ?? [])).toHaveLength(2);
    expect(stream).toContain("extractAddressedAgentSlugs(content,");
    expect(stream).toContain("getOwnedVaultDocument(requestedAttachmentId, user.id)");
    expect(stream).toContain("prepareBoardroomAttachmentReview(document, content)");
  });
});
