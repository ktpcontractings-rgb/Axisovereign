import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import "./axi.css";
import Home from "./pages/Home";
import { AdminPage, AgentsPage, BoardroomPage, LatticePage, LedgerPage, ProposalsPage, RecoveryPage, VaultPage } from "./pages/AxiWorkspace";

function Router() {
  return <Switch>
    <Route path="/" component={Home}/>
    <Route path="/boardroom" component={BoardroomPage}/>
    <Route path="/proposals" component={ProposalsPage}/>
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
