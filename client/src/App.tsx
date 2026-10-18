import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import "./axi.css";
import Home from "./pages/Home";
import InvestorPreview from "./pages/InvestorPreview";
import Login from "./pages/Login";
import PlasmaFacingDivertor from "./pages/PlasmaFacingDivertor";
import Technology from "./pages/Technology";
import { AdminPage, AgentsPage, BoardroomPage, CryptologyValidationPage, LatticePage, LedgerPage, MasterEvidenceRegisterPage, ProposalsPage, RecoveryPage, VaultPage } from "./pages/AxiWorkspace";
import LicensingWorkspace from "./pages/LicensingWorkspace";
import ProvenanceWorkspace from "./pages/ProvenanceWorkspace";
import EngineeringWorkspace from "./pages/EngineeringWorkspace";
import IpEvidenceWorkspace from "./pages/IpEvidenceWorkspace";
import PlatformBlueprintPage from "./pages/PlatformBlueprintPage";
import ResearchSprintsPage from "./pages/ResearchSprintsPage";
import AgentEvaluationsPage from "./pages/AgentEvaluationsPage";
import LicenseOpportunitiesPage from "./pages/LicenseOpportunitiesPage";
import TranscriptSearchPage from "./pages/TranscriptSearch";
import PhoneFilesPage from "./pages/PhoneFiles";
import OriginalBoardroom from "./pages/Boardroom";
import HistoricalLedger from "./pages/HistoricalLedger";
import SettingsPage from "./pages/Settings";
import ClientIntakePage from "./pages/ClientIntake";
import SecureDocumentsPage from "./pages/SecureDocuments";
import { DashboardLayout as OriginalDashboardLayout } from "./components/OriginalDashboardLayout";

function RestoredOriginalBoardroom() {
  return <OriginalDashboardLayout><OriginalBoardroom/></OriginalDashboardLayout>;
}

function RestoredOriginalLedger() {
  return <OriginalDashboardLayout><HistoricalLedger/></OriginalDashboardLayout>;
}

function Router() {
  return <Switch>
    <Route path="/" component={Home}/>
    <Route path="/login" component={Login}/>
    <Route path="/preview" component={InvestorPreview}/>
    <Route path="/technology" component={Technology}/>
    <Route path="/plasma-divertor" component={PlasmaFacingDivertor}/>
    <Route path="/boardroom" component={RestoredOriginalBoardroom}/>
    <Route path="/transcripts" component={TranscriptSearchPage}/>
    <Route path="/phone-files" component={PhoneFilesPage}/>
    <Route path="/recovery-boardroom" component={BoardroomPage}/>
    <Route path="/proposals" component={ProposalsPage}/>
    <Route path="/client-intake" component={ClientIntakePage}/>
    <Route path="/secure-documents" component={SecureDocumentsPage}/>
    <Route path="/licensing" component={LicensingWorkspace}/>
    <Route path="/license-opportunities" component={LicenseOpportunitiesPage}/>
    <Route path="/provenance" component={ProvenanceWorkspace}/>
    <Route path="/engineering" component={EngineeringWorkspace}/>
    <Route path="/ip-evidence" component={IpEvidenceWorkspace}/>
    <Route path="/architecture" component={PlatformBlueprintPage}/>
    <Route path="/research-sprints" component={ResearchSprintsPage}/>
    <Route path="/agent-evaluations" component={AgentEvaluationsPage}/>
    <Route path="/cryptology" component={CryptologyValidationPage}/>
    <Route path="/agents" component={AgentsPage}/>
    <Route path="/lattice" component={LatticePage}/>
    <Route path="/vault" component={VaultPage}/>
    <Route path="/ledger" component={RestoredOriginalLedger}/>
    <Route path="/master-evidence" component={MasterEvidenceRegisterPage}/>
    <Route path="/settings" component={SettingsPage}/>
    <Route path="/recovery" component={RecoveryPage}/>
    <Route path="/admin" component={AdminPage}/>
    <Route component={Home}/>
  </Switch>;
}

export default function App() {
  return <ErrorBoundary><ThemeProvider defaultTheme="dark"><TooltipProvider><Router/><Toaster/></TooltipProvider></ThemeProvider></ErrorBoundary>;
}
