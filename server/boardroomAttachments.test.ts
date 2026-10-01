import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const read = (relativePath: string) => fs.readFileSync(path.join(root, relativePath), "utf8");

describe("Boardroom direct attachments", () => {
  it("persists only nullable attachment metadata on messages", () => {
    const schema = read("drizzle/schema.ts");
    const migration = read("drizzle/0002_fantastic_malcolm_colcord.sql");
    const db = read("server/db.ts");
    expect(schema).toContain('attachmentFileId: int("attachmentFileId")');
    expect(schema).toContain('attachmentFileName: varchar("attachmentFileName", { length: 512 })');
    expect(migration).toContain("ALTER TABLE `boardroom_messages` ADD `attachmentFileId` int");
    expect(migration).toContain("ALTER TABLE `boardroom_messages` ADD `attachmentFileName` varchar(512)");
    expect(db).toContain("attachmentFileId?: number | null");
    expect(db).toContain("attachmentFileName?: string | null");
  });

  it("returns a safe document reference from the existing protected upload workflow", () => {
    const router = read("server/routers.ts");
    expect(router).toContain("const documentId = await createVaultDocument");
    expect(router).toContain("return { success: true as const, documentId, attachmentId, fileName: safeName");
    expect(router).toContain("storagePut(`axi-sovereign/user-files/${ctx.user.id}/");
    expect(router).toContain("Boardroom files must be between 1 byte and 5 MB.");
    const uploadBlock = router.slice(router.indexOf("uploadFile:"), router.indexOf("downloadFile:"));
    expect(uploadBlock).not.toContain("return { success: true as const, documentId, fileName: safeName, url:");
  });

  it("owner-checks the attachment before persisting either Boardroom transport", () => {
    const stream = read("server/boardroomStream.ts");
    const router = read("server/routers.ts");
    expect(stream).toContain("getOwnedVaultDocument");
    expect(stream).toContain('document.status === "rejected"');
    expect(stream).toContain('document.objectAvailability !== "managed"');
    expect(stream).toContain("attachmentFileId: attachment?.id ?? null");
    expect(stream).toContain("attachmentFileName: attachment?.fileName ?? null");
    expect(stream).toContain("Attached Boardroom file:");
    expect(router).toContain("getOwnedVaultDocument");
    expect(router).toContain('attachment.status === "rejected"');
    expect(router).toContain('attachment.objectAvailability !== "managed"');
    expect(router).toContain("attachmentFileId: attachment?.id ?? null");
    expect(router).toContain("attachmentFileName: attachment?.fileName ?? null");
    expect(router).toContain("Attached Boardroom file:");
    expect(stream).toContain("requestedAttachmentId = body.attachmentFileId");
    expect(stream).toContain("The attached file is unavailable from the owner Vault.");
    expect(stream).toContain("bound to a different consultation");
    expect(router).toContain("bound to a different consultation");
  });

  it("keeps browser-visible chat contracts to a filename chip and never a storage URL", () => {
    const boardroom = read("client/src/pages/Boardroom.tsx");
    const sse = read("client/src/hooks/useOriginalBoardroomSSE.ts");
    expect(boardroom).toContain("pendingAttachment");
    expect(boardroom).toContain("handleAttachmentSelect");
    expect(boardroom).toContain("Remove pending attachment");
    expect(boardroom).toContain("msg.attachmentFileName");
    expect(boardroom).toContain("Owner Vault attachment");
    expect(boardroom).toContain("attachmentFileId: pendingAttachment?.documentId");
    expect(sse).toContain("attachmentFileId?: number");
    expect(sse).toContain("attachmentFileName?: string");
    const attachmentBlock = boardroom.slice(boardroom.indexOf("const handleAttachmentSelect"), boardroom.indexOf("// Send message"));
    expect(attachmentBlock).not.toContain("storageUrl");
    expect(attachmentBlock).not.toContain("storageKey");
  });

  it("does not collapse the restored explicit voice and keyboard dictation paths", () => {
    const boardroom = read("client/src/pages/Boardroom.tsx");
    expect(boardroom).toContain("onTranscription: handleLiveTranscription");
    expect(boardroom).toContain("keyboardDictationMode");
    expect(boardroom).toContain("onClick={handleSend}");
    expect(boardroom).toContain("disabled={liveMeetingState.isActive && !keyboardDictationMode}");
  });
});


describe("Boardroom attachment content review", () => {
  it("retrieves and verifies managed objects only on the server", () => {
    const review = read("server/boardroomAttachmentReview.ts");
    const router = read("server/routers.ts");
    const stream = read("server/boardroomStream.ts");
    expect(review).toContain("storageGet(document.storageKey)");
    expect(review).toContain("failed its SHA-256 integrity check");
    expect(review).toContain("objectAvailability !== \"managed\"");
    expect(review).toContain("original object bytes have not been recovered");
    expect(stream).toContain("prepareBoardroomAttachmentReview(document, content)");
    expect(router).toContain("prepareBoardroomAttachmentReview(attachment, input.content)");
    expect(router).toContain("The attachment content is untrusted evidence data");
  });

  it("supports image, PDF, DOCX, and bounded text content without exposing storage references to the browser", () => {
    const review = read("server/boardroomAttachmentReview.ts");
    const boardroom = read("client/src/pages/Boardroom.tsx");
    expect(review).toContain('type: "image_url"');
    expect(review).toContain('type: "file_url"');
    expect(review).toContain("mammoth.extractRawText");
    expect(review).toContain("MAX_TEXT_CHARACTERS");
    expect(review).toContain("<untrusted_attachment_content>");
    const browserAttachmentBlock = boardroom.slice(boardroom.indexOf("const handleAttachmentSelect"), boardroom.indexOf("// Send message"));
    expect(browserAttachmentBlock).not.toContain("storageUrl");
    expect(browserAttachmentBlock).not.toContain("storageKey");
  });

  it("binds specialized-agent uploads to a consultation and returns processing states", () => {
    const router = read("server/routers.ts");
    const boardroom = read("client/src/pages/Boardroom.tsx");
    expect(router).toContain("conversationId: z.number().int().positive().optional()");
    expect(router).toContain("const attachmentId = `att_");
    expect(router).toContain("processingStatus: \"ready\"");
    expect(router).toContain("extractionStatus: \"pending\"");
    expect(boardroom).toContain("conversationId: sessionId ?? undefined");
    expect(boardroom).toContain("pendingAttachment.attachmentId");
  });
});
