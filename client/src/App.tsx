import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import "./axi.css";
import { DashboardLayout as OriginalDashboardLayout } from "./components/OriginalDashboardLayout";

const Home = lazy(() => import("./pages/Home"));
const Login = lazy(() => import("./pages/Login"));
const InvestorPreview = lazy(() => import("./pages/InvestorPreview"));
const Technology = lazy(() => import("./pages/Technology"));
const PlasmaFacingDivertor = lazy(() => import("./pages/PlasmaFacingDivertor"));
const TranscriptSearchPage = lazy(() => import("./pages/TranscriptSearch"));
const PhoneFilesPage = lazy(() => import("./pages/PhoneFiles"));
const LicensingWorkspace = lazy(() => import("./pages/LicensingWorkspace"));
const ProvenanceWorkspace = lazy(() => import("./pages/ProvenanceWorkspace"));
const EngineeringWorkspace = lazy(() => import("./pages/EngineeringWorkspace"));
const IpEvidenceWorkspace = lazy(() => import("./pages/IpEvidenceWorkspace"));
const PlatformBlueprintPage = lazy(() => import("./pages/PlatformBlueprintPage"));
const ResearchSprintsPage = lazy(() => import("./pages/ResearchSprintsPage"));
const AgentEvaluationsPage = lazy(() => import("./pages/AgentEvaluationsPage"));
const LicenseOpportunitiesPage = lazy(() => import("./pages/LicenseOpportunitiesPage"));
const HistoricalLedger = lazy(() => import("./pages/HistoricalLedger"));
const SettingsPage = lazy(() => import("./pages/Settings"));
const ClientIntakePage = lazy(() => import("./pages/ClientIntake"));
const SecureDocumentsPage = lazy(() => import("./pages/SecureDocuments"));
const OriginalBoardroom = lazy(() => import("./pages/Boardroom"));

const workspaceModule = () => import("./pages/AxiWorkspace");
const BoardroomPage = lazy(() => workspaceModule().then(module => ({ default: module.BoardroomPage })));
const ProposalsPage = lazy(() => workspaceModule().then(module => ({ default: module.ProposalsPage })));
const AdminPage = lazy(() => workspaceModule().then(module => ({ default: module.AdminPage })));
const AgentsPage = lazy(() => workspaceModule().then(module => ({ default: module.AgentsPage })));
const LatticePage = lazy(() => workspaceModule().then(module => ({ default: module.LatticePage })));
const VaultPage = lazy(() => workspaceModule().then(module => ({ default: module.VaultPage })));
const LedgerPage = lazy(() => workspaceModule().then(module => ({ default: module.LedgerPage })));
const MasterEvidenceRegisterPage = lazy(() => workspaceModule().then(module => ({ default: module.MasterEvidenceRegisterPage })));
const RecoveryPage = lazy(() => workspaceModule().then(module => ({ default: module.RecoveryPage })));
const CryptologyValidationPage = lazy(() => workspaceModule().then(module => ({ default: module.CryptologyValidationPage })));

function RestoredOriginalBoardroom() {
  return <OriginalDashboardLayout><OriginalBoardroom /></OriginalDashboardLayout>;
}

function RestoredOriginalLedger() {
  return <OriginalDashboardLayout><HistoricalLedger /></OriginalDashboardLayout>;
}

function LoadingRoute() {
  return <main className="flex min-h-screen items-center justify-center bg-background px-6 text-foreground" aria-busy="true" aria-live="polite"><p className="text-sm text-muted-foreground">Loading workspace…</p></main>;
}

function Router() {
  return <Suspense fallback={<LoadingRoute />}><Switch>
    <Route path="/" component={Home} />
    <Route path="/login" component={Login} />
    <Route path="/preview" component={InvestorPreview} />
    <Route path="/technology" component={Technology} />
    <Route path="/plasma-divertor" component={PlasmaFacingDivertor} />
    <Route path="/boardroom" component={RestoredOriginalBoardroom} />
    <Route path="/transcripts" component={TranscriptSearchPage} />
    <Route path="/phone-files" component={PhoneFilesPage} />
    <Route path="/recovery-boardroom" component={BoardroomPage} />
    <Route path="/proposals" component={ProposalsPage} />
    <Route path="/client-intake" component={ClientIntakePage} />
    <Route path="/secure-documents" component={SecureDocumentsPage} />
    <Route path="/licensing" component={LicensingWorkspace} />
    <Route path="/license-opportunities" component={LicenseOpportunitiesPage} />
    <Route path="/provenance" component={ProvenanceWorkspace} />
    <Route path="/engineering" component={EngineeringWorkspace} />
    <Route path="/ip-evidence" component={IpEvidenceWorkspace} />
    <Route path="/architecture" component={PlatformBlueprintPage} />
    <Route path="/research-sprints" component={ResearchSprintsPage} />
    <Route path="/agent-evaluations" component={AgentEvaluationsPage} />
    <Route path="/cryptology" component={CryptologyValidationPage} />
    <Route path="/agents" component={AgentsPage} />
    <Route path="/lattice" component={LatticePage} />
    <Route path="/vault" component={VaultPage} />
    <Route path="/ledger" component={RestoredOriginalLedger} />
    <Route path="/master-evidence" component={MasterEvidenceRegisterPage} />
    <Route path="/settings" component={SettingsPage} />
    <Route path="/recovery" component={RecoveryPage} />
    <Route path="/admin" component={AdminPage} />
    <Route component={Home} />
  </Switch></Suspense>;
}

export default function App() {
  return <ErrorBoundary><ThemeProvider defaultTheme="dark"><TooltipProvider><Router /><Toaster /></TooltipProvider></ThemeProvider></ErrorBoundary>;
}
