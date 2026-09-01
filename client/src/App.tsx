import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import "./axi.css";
import Home from "./pages/Home";
import { AdminPage, AgentsPage, BoardroomPage, LatticePage, LedgerPage, ProposalsPage, RecoveryPage, VaultPage } from "./pages/AxiWorkspace";
import LicensingWorkspace from "./pages/LicensingWorkspace";
import ProvenanceWorkspace from "./pages/ProvenanceWorkspace";
import EngineeringWorkspace from "./pages/EngineeringWorkspace";
import IpEvidenceWorkspace from "./pages/IpEvidenceWorkspace";
import PlatformBlueprintPage from "./pages/PlatformBlueprintPage";
import ResearchSprintsPage from "./pages/ResearchSprintsPage";
import AgentEvaluationsPage from "./pages/AgentEvaluationsPage";
import LicenseOpportunitiesPage from "./pages/LicenseOpportunitiesPage";

function Router() {
  return <Switch>
    <Route path="/" component={Home}/>
    <Route path="/boardroom" component={BoardroomPage}/>
    <Route path="/proposals" component={ProposalsPage}/>
    <Route path="/licensing" component={LicensingWorkspace}/>
    <Route path="/license-opportunities" component={LicenseOpportunitiesPage}/>
    <Route path="/provenance" component={ProvenanceWorkspace}/>
    <Route path="/engineering" component={EngineeringWorkspace}/>
    <Route path="/ip-evidence" component={IpEvidenceWorkspace}/>
    <Route path="/architecture" component={PlatformBlueprintPage}/>
    <Route path="/research-sprints" component={ResearchSprintsPage}/>
    <Route path="/agent-evaluations" component={AgentEvaluationsPage}/>
    <Route path="/agents" component={AgentsPage}/>
    <Route path="/lattice" component={LatticePage}/>
    <Route path="/vault" component={VaultPage}/>
    <Route path="/ledger" component={LedgerPage}/>
    <Route path="/recovery" component={RecoveryPage}/>
    <Route path="/admin" component={AdminPage}/>
    <Route component={Home}/>
  </Switch>;
}

export default function App() {
  return <ErrorBoundary><ThemeProvider defaultTheme="dark"><TooltipProvider><Router/><Toaster/></TooltipProvider></ThemeProvider></ErrorBoundary>;
}
