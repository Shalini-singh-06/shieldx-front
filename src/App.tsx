import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppShell, ProtectedRoute, PublicOnlyRoute } from '@/components/layout/AppShell';
import { LoginPage } from '@/pages/auth/LoginPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { SecurityOverviewPage } from '@/pages/overview/SecurityOverviewPage';
import { WebsitesPage } from '@/pages/websites/WebsitesPage';
import { AddWebsitePage } from '@/pages/websites/AddWebsitePage';
import { WebsiteSecurityPage } from '@/pages/websites/WebsiteSecurityPage';
import { SecurityPoliciesPage } from '@/pages/policies/SecurityPoliciesPage';
import { EnvironmentsPage } from '@/pages/environments/EnvironmentsPage';
import { TrafficAnalyticsPage } from '@/pages/traffic/TrafficAnalyticsPage';
import { WafManagementPage } from '@/pages/waf/WafManagementPage';
import { WafRuleEditorPage } from '@/pages/waf/WafRuleEditorPage';
import { IpReputationPage } from '@/pages/ip/IpReputationPage';
import { BotManagementPage } from '@/pages/bots/BotManagementPage';
import { ThreatIntelligencePage } from '@/pages/threat/ThreatIntelligencePage';
import { InvestigationPage } from '@/pages/investigation/InvestigationPage';
import { ApiSecurityPage } from '@/pages/api-security/ApiSecurityPage';
import { SecurityEventsPage } from '@/pages/events/SecurityEventsPage';
import { SecurityIncidentsPage } from '@/pages/incidents/SecurityIncidentsPage';
import { IncidentDetailPage } from '@/pages/incidents/IncidentDetailPage';
import { IncidentReportsPage } from '@/pages/incidents/IncidentReportsPage';
import { IncidentSlaSettingsPage } from '@/pages/incidents/IncidentSlaSettingsPage';
import { AiSecurityAnalystPage } from '@/pages/ai/AiSecurityAnalystPage';
import { ReportsPage } from '@/pages/reports/ReportsPage';
import { IntegrationsPage } from '@/pages/integrations/IntegrationsPage';
import { TeamManagementPage } from '@/pages/team/TeamManagementPage';
import { RolesPage } from '@/pages/roles/RolesPage';
import { BillingPage } from '@/pages/billing/BillingPage';
import { AuditLogsPage } from '@/pages/audit/AuditLogsPage';
import { OrganizationSettingsPage } from '@/pages/settings/OrganizationSettingsPage';
import { ProfilePage } from '@/pages/profile/ProfilePage';
import { ExecutiveOverviewPage } from '@/pages/executive/ExecutiveOverviewPage';
import { RiskPosturePage } from '@/pages/executive/RiskPosturePage';
import { BusinessImpactPage } from '@/pages/executive/BusinessImpactPage';
import { SecurityTrendsPage } from '@/pages/executive/SecurityTrendsPage';
import { ComplianceOverviewPage } from '@/pages/executive/ComplianceOverviewPage';
import { IncidentSummaryPage } from '@/pages/executive/IncidentSummaryPage';
import { RecommendationsPage } from '@/pages/executive/RecommendationsPage';
import { ExecutiveReportsPage } from '@/pages/executive/ExecutiveReportsPage';
import { SecurityHealthPage } from '@/pages/security-health/SecurityHealthPage';
import { RequirePermission } from '@/components/common/RequirePermission';
import { NotFoundPage } from '@/pages/NotFoundPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route index element={<SecurityOverviewPage />} />
            <Route path="/overview" element={<SecurityOverviewPage />} />
            <Route path="/websites" element={<WebsitesPage />} />
            <Route path="/websites/new" element={<AddWebsitePage />} />
            <Route path="/websites/:websiteId/security" element={<WebsiteSecurityPage />} />
            <Route path="/policies" element={<SecurityPoliciesPage />} />
            <Route path="/environments" element={<EnvironmentsPage />} />
            <Route path="/traffic" element={<TrafficAnalyticsPage />} />
            <Route path="/waf" element={<WafManagementPage />} />
            <Route path="/waf/:ruleId" element={<WafRuleEditorPage />} />
            <Route path="/ip-reputation" element={<IpReputationPage />} />
            <Route path="/bot-management" element={<BotManagementPage />} />
            <Route path="/threat-intelligence" element={<ThreatIntelligencePage />} />
            <Route path="/investigation" element={<InvestigationPage />} />
            <Route path="/investigation/:eventId" element={<InvestigationPage />} />
            <Route path="/api-security" element={<ApiSecurityPage />} />
            <Route path="/events" element={<SecurityEventsPage />} />
            <Route path="/incidents" element={<SecurityIncidentsPage />} />
            <Route path="/incidents/reports" element={<IncidentReportsPage />} />
            <Route path="/incidents/sla" element={<IncidentSlaSettingsPage />} />
            <Route path="/incidents/:incidentId" element={<IncidentDetailPage />} />
            <Route path="/ai-analyst" element={<AiSecurityAnalystPage />} />
            <Route
              path="/executive"
              element={
                <RequirePermission permission="executive:read" title="Executive Overview">
                  <ExecutiveOverviewPage />
                </RequirePermission>
              }
            />
            <Route
              path="/executive/risk"
              element={
                <RequirePermission permission="executive:read" title="Risk & Security Posture">
                  <RiskPosturePage />
                </RequirePermission>
              }
            />
            <Route
              path="/executive/business-impact"
              element={
                <RequirePermission permission="executive:read" title="Business Impact">
                  <BusinessImpactPage />
                </RequirePermission>
              }
            />
            <Route
              path="/executive/trends"
              element={
                <RequirePermission permission="executive:read" title="Security Trends">
                  <SecurityTrendsPage />
                </RequirePermission>
              }
            />
            <Route
              path="/executive/compliance"
              element={
                <RequirePermission permission="executive:read" title="Compliance Overview">
                  <ComplianceOverviewPage />
                </RequirePermission>
              }
            />
            <Route
              path="/executive/incidents"
              element={
                <RequirePermission permission="executive:read" title="Incident Summary">
                  <IncidentSummaryPage />
                </RequirePermission>
              }
            />
            <Route
              path="/executive/recommendations"
              element={
                <RequirePermission permission="executive:read" title="Recommendations">
                  <RecommendationsPage />
                </RequirePermission>
              }
            />
            <Route
              path="/executive/reports"
              element={
                <RequirePermission permission="executive:read" title="Executive Reports">
                  <ExecutiveReportsPage />
                </RequirePermission>
              }
            />
            <Route
              path="/security-health"
              element={
                <RequirePermission permission="security_health:read" title="Security Health Score">
                  <SecurityHealthPage />
                </RequirePermission>
              }
            />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/integrations" element={<IntegrationsPage />} />
            <Route path="/team" element={<TeamManagementPage />} />
            <Route path="/roles" element={<RolesPage />} />
            <Route path="/billing" element={<BillingPage />} />
            <Route path="/audit-logs" element={<AuditLogsPage />} />
            <Route path="/settings/organization" element={<OrganizationSettingsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
