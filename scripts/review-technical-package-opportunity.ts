import { mkdir, writeFile } from "node:fs/promises";
import { ENV } from "../server/_core/env";
import { getRecoveredAgents, getResearchSprint, getSessionMessages, getUserByOpenId, listLicenseOpportunities, listLicensePackages, listVaultDocuments } from "../server/db";

const OPPORTUNITY_NUMBER = "AXS-OPP-2026-MTIY6O4U";
const SESSION_ID = 30001;

const owner = await getUserByOpenId(ENV.ownerOpenId);
if (!owner) throw new Error("Project owner account is not present");

const opportunities = await listLicenseOpportunities(owner.id);
const opportunity = opportunities.find(item => item.opportunityNumber === OPPORTUNITY_NUMBER);
if (!opportunity) throw new Error(`Opportunity ${OPPORTUNITY_NUMBER} was not found`);
if (!opportunity.sourceSprintId) throw new Error("Opportunity has no linked research sprint");

const [sprint, messages, agents, vaultDocuments, packages] = await Promise.all([
  getResearchSprint(opportunity.sourceSprintId),
  getSessionMessages(SESSION_ID),
  getRecoveredAgents(),
  listVaultDocuments(),
  listLicensePackages(),
]);
if (!sprint) throw new Error(`Research sprint ${opportunity.sourceSprintId} was not found`);

const agentById = new Map(agents.map(agent => [agent.id, { slug: agent.slug, name: agent.name, sourceReference: agent.sourceReference }]));
const startedAt = sprint.startedAt ? new Date(sprint.startedAt).getTime() : 0;
const runMessages = messages
  .filter(message => new Date(message.createdAt).getTime() >= startedAt - 2_000)
  .map(message => ({
    id: message.id,
    role: message.role,
    agent: message.agentId ? agentById.get(message.agentId) ?? null : null,
    content: message.content,
    createdAt: message.createdAt,
  }));

const record = {
  reviewType: "internal_technical_package_opportunity_review",
  reviewedAt: new Date().toISOString(),
  ownerId: owner.id,
  opportunity,
  sprint,
  boardroomSessionId: SESSION_ID,
  runMessages,
  vaultDocuments: vaultDocuments.map(document => ({ id: document.id, fileName: document.fileName, sha256Hash: document.sha256Hash, classification: document.classification, status: document.status })),
  existingPackages: packages.map(item => ({ id: item.id, sourceOpportunityId: item.sourceOpportunityId, packageNumber: item.packageNumber, status: item.status, manifestStatus: item.manifestStatus })),
};

await mkdir("docs/package-reviews", { recursive: true });
await writeFile(`docs/package-reviews/${OPPORTUNITY_NUMBER}.json`, JSON.stringify(record, null, 2));
console.log(JSON.stringify({ opportunityId: opportunity.id, sprintId: sprint.id, runMessageCount: runMessages.length, vaultDocumentCount: vaultDocuments.length, verifiedVaultDocumentCount: vaultDocuments.filter(document => document.status === "verified").length, existingPackageCount: packages.length }, null, 2));
