import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { AppShell } from '@astryxdesign/core/AppShell';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { CodeBlock } from '@astryxdesign/core/CodeBlock';
import { Divider } from '@astryxdesign/core/Divider';
import { Drawer, DrawerHeader } from '@astryxdesign/core/Drawer';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Item } from '@astryxdesign/core/Item';
import { List } from '@astryxdesign/core/List';
import { Layout, LayoutContent, LayoutHeader } from '@astryxdesign/core/Layout';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Section } from '@astryxdesign/core/Section';
import { Selector } from '@astryxdesign/core/Selector';
import { SideNav, SideNavHeading, SideNavItem, SideNavSection } from '@astryxdesign/core/SideNav';
import { Spinner } from '@astryxdesign/core/Spinner';
import { Table, pixel, proportional, type TableColumn } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { Token } from '@astryxdesign/core/Token';
import {
  Activity,
  Building2,
  KeyRound,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  ScrollText,
  ShieldAlert,
  Store,
  Tag,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ApiError,
  DEFAULT_API_BASE_URL,
  LicenseBadge,
  RasavaApiClient,
  formatINR,
  formatISTDate,
  formatISTDateTime,
  makeIdempotencyKey,
  previewNewValidUntil,
  type AdminOutletDetailResponse,
  type AdminOutletListItem,
  type AdminOverviewResponse,
  type AdminTenantItem,
  type AuditLogDto,
  type AuthResponse,
  type CreatedSyncCodeResponse,
  type PlanDto,
  type UserProfile,
} from './lib/index.ts';

const API_BASE = import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL;

type AdminTab = 'overview' | 'outlets' | 'tenants' | 'plans' | 'audit';
type OutletRow = AdminOutletListItem & Record<string, unknown>;
type TenantRow = AdminTenantItem & Record<string, unknown>;
type AuditRow = AuditLogDto & Record<string, unknown>;

const STATUS_FILTER_OPTIONS = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'PENDING_ACTIVATION', label: 'Pending Activation' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'GRACE_PERIOD', label: 'Grace Period' },
  { value: 'EXPIRED', label: 'Expired' },
  { value: 'SUSPENDED', label: 'Suspended' },
];

const PAYMENT_MODE_OPTIONS = [
  { value: 'UPI', label: 'UPI' },
  { value: 'NEFT', label: 'NEFT / RTGS' },
  { value: 'IMPS', label: 'IMPS' },
  { value: 'CARD', label: 'Card' },
  { value: 'CASH', label: 'Cash' },
  { value: 'ADMIN_COMP', label: 'Admin Complimentary' },
];

export default function AdminApp() {
  const toast = useToast();
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [outlets, setOutlets] = useState<AdminOutletListItem[]>([]);
  const [tenants, setTenants] = useState<AdminTenantItem[]>([]);
  const [plans, setPlans] = useState<PlanDto[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDto[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Outlet Detail Drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [detail, setDetail] = useState<AdminOutletDetailResponse | null>(null);
  const [detailBusy, setDetailBusy] = useState(false);
  const [drawerErr, setDrawerErr] = useState<string | null>(null);
  const [drawerOk, setDrawerOk] = useState<string | null>(null);

  // License actions
  const [selectedPlanCode, setSelectedPlanCode] = useState('YEARLY');
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [paymentRef, setPaymentRef] = useState('');
  const [licenseNotes, setLicenseNotes] = useState('');
  const [extendDays, setExtendDays] = useState<number>(7);
  const [extendReason, setExtendReason] = useState('');
  const [suspendReason, setSuspendReason] = useState('');
  const [adminSyncCode, setAdminSyncCode] = useState<CreatedSyncCodeResponse | null>(null);

  // Plan editing
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planPriceRupees, setPlanPriceRupees] = useState<number>(0);
  const [planBonusMonths, setPlanBonusMonths] = useState<number>(0);
  const [planGraceDays, setPlanGraceDays] = useState<number>(7);

  const api = useMemo(
    () =>
      new RasavaApiClient({
        baseUrl: API_BASE,
        scope: 'ADMIN',
        onAuthLost: () => setUser(null),
      }),
    [],
  );

  const loadAll = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter !== 'ALL') qs.set('status', statusFilter);

      const [ov, outList, tenList, planList, logs] = await Promise.all([
        api.request<AdminOverviewResponse>('/api/v1/admin/overview'),
        api.request<AdminOutletListItem[]>(`/api/v1/admin/outlets?${qs.toString()}`),
        api.request<AdminTenantItem[]>('/api/v1/admin/tenants'),
        api.request<PlanDto[]>('/api/v1/plans', { skipAuth: true }),
        api.request<AuditLogDto[]>('/api/v1/admin/audit-logs'),
      ]);
      setOverview(ov);
      setOutlets(outList);
      setTenants(tenList);
      setPlans(planList);
      setAuditLogs(logs);
    } catch (e) {
      toast({
        type: 'error',
        body: e instanceof Error ? e.message : 'Failed to load admin data',
      });
    }
  }, [api, search, statusFilter, toast]);

  const openOutlet = useCallback(
    async (outletId: string) => {
      setDrawerOpen(true);
      setDrawerErr(null);
      setDrawerOk(null);
      setAdminSyncCode(null);
      setDetailBusy(true);
      try {
        const res = await api.request<AdminOutletDetailResponse>(`/api/v1/admin/outlets/${outletId}`);
        setDetail(res);
      } catch (e) {
        setDrawerErr(e instanceof Error ? e.message : 'Failed to load outlet');
      } finally {
        setDetailBusy(false);
      }
    },
    [api],
  );

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await api.refresh();
      if (active && res && ['SUPER_ADMIN', 'SUPPORT_ADMIN'].includes(res.user.role)) {
        setUser(res.user);
      }
      if (active) setBooting(false);
    })();
    return () => {
      active = false;
    };
  }, [api]);

  useEffect(() => {
    if (user) void loadAll();
  }, [user, loadAll]);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await api.request<AuthResponse>('/api/v1/auth/login', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ email: loginEmail, password: loginPassword, scope: 'ADMIN' }),
      });
      api.setAccessToken(res.access_token);
      setUser(res.user);
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : 'Unable to reach API server');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLogout() {
    try {
      await api.request('/api/v1/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ scope: 'ADMIN' }),
      });
    } catch {
      // ignore
    }
    api.setAccessToken(null);
    setUser(null);
  }

  async function handleActivateOrRenew(action: 'activate' | 'renew') {
    if (!detail) return;
    setDrawerErr(null);
    setDrawerOk(null);
    setDetailBusy(true);
    try {
      const res = await api.request<{ receipt_number: string; total_months_added: number }>(
        `/api/v1/admin/outlets/${detail.outlet.id}/license/${action}`,
        {
          method: 'POST',
          idempotencyKey: makeIdempotencyKey(),
          body: JSON.stringify({
            plan_code: selectedPlanCode,
            payment_mode: paymentMode,
            payment_reference: paymentRef || undefined,
            notes: licenseNotes || undefined,
          }),
        },
      );
      setPaymentRef('');
      setLicenseNotes('');
      setDrawerOk(`Added ${res.total_months_added} month(s). Receipt: ${res.receipt_number} (₹0 GST).`);
      await openOutlet(detail.outlet.id);
      await loadAll();
    } catch (err) {
      setDrawerErr(err instanceof ApiError ? err.message : 'Action failed');
    } finally {
      setDetailBusy(false);
    }
  }

  async function handleExtendDays(e: FormEvent) {
    e.preventDefault();
    if (!detail) return;
    setDrawerErr(null);
    setDrawerOk(null);
    setDetailBusy(true);
    try {
      await api.request(`/api/v1/admin/outlets/${detail.outlet.id}/license/extend`, {
        method: 'POST',
        body: JSON.stringify({ days: extendDays, reason: extendReason }),
      });
      setExtendReason('');
      setDrawerOk(`Extended by ${extendDays} day(s).`);
      await openOutlet(detail.outlet.id);
      await loadAll();
    } catch (err) {
      setDrawerErr(err instanceof ApiError ? err.message : 'Extension failed');
    } finally {
      setDetailBusy(false);
    }
  }

  async function handleSuspend(e: FormEvent) {
    e.preventDefault();
    if (!detail) return;
    setDrawerErr(null);
    setDrawerOk(null);
    setDetailBusy(true);
    try {
      await api.request(`/api/v1/admin/outlets/${detail.outlet.id}/license/suspend`, {
        method: 'POST',
        body: JSON.stringify({ reason: suspendReason }),
      });
      setSuspendReason('');
      setDrawerOk('Outlet license suspended immediately.');
      await openOutlet(detail.outlet.id);
      await loadAll();
    } catch (err) {
      setDrawerErr(err instanceof ApiError ? err.message : 'Suspend failed');
    } finally {
      setDetailBusy(false);
    }
  }

  async function handleReactivate() {
    if (!detail) return;
    setDrawerErr(null);
    setDrawerOk(null);
    setDetailBusy(true);
    try {
      await api.request(`/api/v1/admin/outlets/${detail.outlet.id}/license/reactivate`, {
        method: 'POST',
      });
      setDrawerOk('Outlet license reactivated.');
      await openOutlet(detail.outlet.id);
      await loadAll();
    } catch (err) {
      setDrawerErr(err instanceof ApiError ? err.message : 'Reactivate failed');
    } finally {
      setDetailBusy(false);
    }
  }

  async function handleAdminGenerateSyncCode() {
    if (!detail) return;
    setDrawerErr(null);
    setDetailBusy(true);
    try {
      const res = await api.request<CreatedSyncCodeResponse>(
        `/api/v1/admin/outlets/${detail.outlet.id}/sync-codes`,
        { method: 'POST', body: JSON.stringify({ target_role: 'MASTER_PC', ttl_minutes: 60 }) },
      );
      setAdminSyncCode(res);
      await loadAll();
    } catch (err) {
      setDrawerErr(err instanceof ApiError ? err.message : 'Could not generate sync code');
    } finally {
      setDetailBusy(false);
    }
  }

  async function handleAdminRevokeDevice(deviceId: string) {
    if (!detail) return;
    setDrawerErr(null);
    try {
      await api.request(`/api/v1/admin/devices/${deviceId}/revoke`, { method: 'POST' });
      setDrawerOk('Device revoked.');
      await openOutlet(detail.outlet.id);
      await loadAll();
    } catch (err) {
      setDrawerErr(err instanceof ApiError ? err.message : 'Revoke failed');
    }
  }

  async function handleSavePlan(plan: PlanDto) {
    try {
      await api.request(`/api/v1/admin/plans/${plan.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          price_minor: Math.round(planPriceRupees * 100),
          bonus_months: planBonusMonths,
          grace_days: planGraceDays,
        }),
      });
      setEditingPlanId(null);
      toast({ type: 'info', body: `Plan "${plan.name}" updated.` });
      await loadAll();
    } catch (err) {
      toast({
        type: 'error',
        body: err instanceof ApiError ? err.message : 'Failed to update plan',
      });
    }
  }

  const outletColumns: TableColumn<OutletRow>[] = [
    {
      key: 'trade_name',
      header: 'Outlet',
      width: proportional(2, { minWidth: 170 }),
      renderCell: (o) => (
        <VStack gap={0.5}>
          <Text weight="medium">{o.trade_name}</Text>
          <Text type="code" color="secondary">{o.outlet_code}</Text>
        </VStack>
      ),
    },
    { key: 'tenant_name', header: 'Tenant', width: proportional(1.4, { minWidth: 130 }) },
    {
      key: 'location',
      header: 'Location / Phone',
      width: proportional(1.5, { minWidth: 150 }),
      renderCell: (o) => (
        <VStack gap={0.5}>
          <Text>{o.city}, {o.state_name}</Text>
          <Text type="code" color="secondary">{o.phone}</Text>
        </VStack>
      ),
    },
    {
      key: 'gstin',
      header: 'GSTIN',
      width: pixel(155),
      renderCell: (o) => <Text type="code">{o.gstin || '—'}</Text>,
    },
    {
      key: 'status',
      header: 'Status',
      width: pixel(150),
      renderCell: (o) => <LicenseBadge status={o.license.status} />,
    },
    {
      key: 'valid_until',
      header: 'Valid Until (IST)',
      width: pixel(130),
      renderCell: (o) => (
        <VStack gap={0.5}>
          <Text>{formatISTDate(o.license.valid_until)}</Text>
          {o.license.allows_pos_access && (
            <Text color="secondary">{o.license.days_remaining}d left</Text>
          )}
        </VStack>
      ),
    },
    {
      key: 'active_devices_count',
      header: 'Devices',
      width: pixel(80),
      align: 'end',
      renderCell: (o) => <Text>{String(o.active_devices_count)}</Text>,
    },
    {
      key: 'actions',
      header: 'Action',
      width: pixel(110),
      align: 'end',
      renderCell: (o) => (
        <Button
          label="Manage"
          size="sm"
          variant="primary"
          onClick={() => void openOutlet(o.id)}
        />
      ),
    },
  ];

  const tenantColumns: TableColumn<TenantRow>[] = [
    {
      key: 'code',
      header: 'Code',
      width: pixel(120),
      renderCell: (t) => <Text type="code">{t.code}</Text>,
    },
    {
      key: 'display_name',
      header: 'Brand Name',
      width: proportional(2, { minWidth: 160 }),
      renderCell: (t) => <Text weight="medium">{t.display_name}</Text>,
    },
    { key: 'primary_email', header: 'Owner Email', width: proportional(2, { minWidth: 180 }) },
    {
      key: 'primary_phone',
      header: 'Phone',
      width: pixel(140),
      renderCell: (t) => <Text type="code">{t.primary_phone}</Text>,
    },
    { key: 'outlets_count', header: 'Outlets', width: pixel(85), align: 'end' },
    { key: 'active_outlets_count', header: 'Active', width: pixel(85), align: 'end' },
    {
      key: 'created_at',
      header: 'Created',
      width: pixel(120),
      renderCell: (t) => <Text>{formatISTDate(t.created_at)}</Text>,
    },
  ];

  const auditColumns: TableColumn<AuditRow>[] = [
    {
      key: 'created_at',
      header: 'Time (IST)',
      width: pixel(165),
      renderCell: (l) => <Text>{formatISTDateTime(l.created_at)}</Text>,
    },
    {
      key: 'action',
      header: 'Action',
      width: pixel(190),
      renderCell: (l) => <Token label={l.action} color="gray" size="sm" />,
    },
    {
      key: 'actor_role',
      header: 'Role',
      width: pixel(130),
      renderCell: (l) => <Text>{l.actor_role || '—'}</Text>,
    },
    {
      key: 'entity_type',
      header: 'Entity',
      width: pixel(130),
      renderCell: (l) => <Text type="code">{l.entity_type}</Text>,
    },
    {
      key: 'ip_address',
      header: 'IP',
      width: pixel(130),
      renderCell: (l) => <Text type="code">{l.ip_address || '—'}</Text>,
    },
    {
      key: 'metadata_json',
      header: 'Details',
      width: proportional(2, { minWidth: 200 }),
      renderCell: (l) => <Text type="code" color="secondary">{JSON.stringify(l.metadata_json)}</Text>,
    },
  ];

  if (booting) {
    return (
      <Center height="100dvh">
        <Spinner size="lg" />
      </Center>
    );
  }

  if (!user) {
    return (
      <Center role="main" minHeight="100dvh" padding={6}>
        <VStack gap={4} width="100%" maxWidth={420}>
          <VStack gap={1} hAlign="center">
            <Heading level={2}>Rasava Admin</Heading>
            <Text color="secondary">License & Sync Control · admin.rasava.in</Text>
          </VStack>

          <Card padding={6} width="100%">
            <VStack gap={4}>
              {authError && <Banner status="error" title="Sign-In Failed" description={authError} />}
              <form onSubmit={handleLogin}>
                <FormLayout>
                  <VStack gap={4}>
                    <TextInput
                      label="Admin Email"
                      type="email"
                      isRequired
                      value={loginEmail}
                      onChange={setLoginEmail}
                      placeholder="admin@rasava.in"
                    />
                    <TextInput
                      label="Password"
                      type="password"
                      isRequired
                      value={loginPassword}
                      onChange={setLoginPassword}
                      placeholder="Enter password"
                    />
                    <Button
                      type="submit"
                      label="Sign In to Admin Panel"
                      variant="primary"
                      isLoading={authBusy}
                      width="100%"
                    />
                  </VStack>
                </FormLayout>
              </form>
            </VStack>
          </Card>

          <Text color="secondary">
            API: <Text type="code">{API_BASE}</Text>
          </Text>
        </VStack>
      </Center>
    );
  }

  const planOptions = plans.map((p) => ({
    value: p.code,
    label: `${p.name} — ${formatINR(p.price_minor)} (${p.total_months} mo${p.bonus_months > 0 ? ', 1 free' : ''})`,
  }));
  const chosenPlan = plans.find((p) => p.code === selectedPlanCode);
  const previewExpiry =
    detail && chosenPlan
      ? previewNewValidUntil(detail.license.valid_until, detail.license.status, chosenPlan.total_months)
      : '—';

  const pageTitle =
    tab === 'overview'
      ? 'Platform License Overview'
      : tab === 'outlets'
        ? 'Outlets & License Manager'
        : tab === 'tenants'
          ? 'Restaurant Tenants'
          : tab === 'plans'
            ? 'Subscription Plans (₹0 GST)'
            : 'Security & Licensing Audit Log';

  return (
    <AppShell
      height="fill"
      variant="elevated"
      sideNav={
        <SideNav
          header={
            <SideNavHeading
              heading="Rasava Admin"
              subheading={user.role}
              icon={<Icon icon={LayoutDashboard} />}
            />
          }
          footer={
            <VStack gap={2}>
              <Text color="secondary">{user.email}</Text>
              <Button
                label="Sign Out"
                variant="ghost"
                width="100%"
                icon={<Icon icon={LogOut} />}
                clickAction={handleLogout}
              />
            </VStack>
          }
        >
          <SideNavSection title="Platform">
            <SideNavItem
              label="Overview"
              icon={<Icon icon={LayoutDashboard} />}
              isSelected={tab === 'overview'}
              onClick={() => setTab('overview')}
            />
            <SideNavItem
              label="Outlets & Licenses"
              icon={<Icon icon={Store} />}
              isSelected={tab === 'outlets'}
              endContent={<Badge label={outlets.length} variant="neutral" />}
              onClick={() => setTab('outlets')}
            />
            <SideNavItem
              label="Tenants"
              icon={<Icon icon={Building2} />}
              isSelected={tab === 'tenants'}
              endContent={<Badge label={tenants.length} variant="neutral" />}
              onClick={() => setTab('tenants')}
            />
            <SideNavItem
              label="Subscription Plans"
              icon={<Icon icon={Tag} />}
              isSelected={tab === 'plans'}
              onClick={() => setTab('plans')}
            />
            <SideNavItem
              label="Audit Logs"
              icon={<Icon icon={ScrollText} />}
              isSelected={tab === 'audit'}
              onClick={() => setTab('audit')}
            />
          </SideNavSection>
        </SideNav>
      }
    >
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={4}>
            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={3}>
              <VStack gap={0.5}>
                <Heading level={3}>{pageTitle}</Heading>
                <Text color="secondary">Flat pricing · No free trial · Unlimited terminals per outlet</Text>
              </VStack>
              <Button label="Refresh" variant="secondary" icon={<Icon icon={RefreshCw} />} clickAction={loadAll} />
            </HStack>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={6}>
            {tab === 'overview' && overview && (
              <VStack gap={6}>
                <Grid columns={{ minWidth: 200, max: 5, repeat: 'fit' }} gap={4}>
                  <Card padding={4}>
                    <VStack gap={1}>
                      <Text color="secondary">Monthly Recurring (MRR)</Text>
                      <Heading level={3}>{formatINR(overview.mrr_minor)}</Heading>
                      <Text color="secondary">ARR ~{formatINR(overview.arr_minor)}</Text>
                    </VStack>
                  </Card>
                  <Card padding={4}>
                    <VStack gap={1}>
                      <Text color="secondary">Active Outlets</Text>
                      <Heading level={3}>{String(overview.active_outlets)}</Heading>
                      <Text color="secondary">of {overview.total_outlets} ({overview.total_tenants} tenants)</Text>
                    </VStack>
                  </Card>
                  <Card padding={4}>
                    <VStack gap={1}>
                      <Text color="secondary">Pending Activation</Text>
                      <Heading level={3}>{String(overview.pending_activation_outlets)}</Heading>
                      <Text color="secondary">Awaiting paid license</Text>
                    </VStack>
                  </Card>
                  <Card padding={4}>
                    <VStack gap={1}>
                      <Text color="secondary">Expiring ≤7d / Grace</Text>
                      <Heading level={3}>{String(overview.expiring_in_7_days)}</Heading>
                      <Text color="secondary">{overview.expired_outlets} exp · {overview.suspended_outlets} susp</Text>
                    </VStack>
                  </Card>
                  <Card padding={4}>
                    <VStack gap={1}>
                      <Text color="secondary">Active Devices</Text>
                      <Heading level={3}>{String(overview.active_devices)}</Heading>
                      <Text color="secondary">Across all outlets</Text>
                    </VStack>
                  </Card>
                </Grid>

                <VStack gap={3}>
                  <HStack hAlign="between" vAlign="center">
                    <Heading level={4}>Recent Outlets</Heading>
                    <Button label="Manage All Outlets" variant="secondary" size="sm" onClick={() => setTab('outlets')} />
                  </HStack>
                  {outlets.length === 0 ? (
                    <EmptyState
                      title="No outlets registered yet"
                      description="Restaurants signing up at app.rasava.in will appear here."
                      icon={<Icon icon={Store} size="lg" />}
                    />
                  ) : (
                    <Table<OutletRow>
                      data={outlets.slice(0, 12) as OutletRow[]}
                      columns={outletColumns}
                      idKey="id"
                      hasHover
                    />
                  )}
                </VStack>
              </VStack>
            )}

            {tab === 'outlets' && (
              <VStack gap={4}>
                <Grid columns={{ minWidth: 240, max: 3, repeat: 'fit' }} gap={3} align="end">
                  <TextInput
                    label="Search Outlets"
                    startIcon="search"
                    value={search}
                    onChange={setSearch}
                    placeholder="Trade name, brand, city, phone, GSTIN..."
                  />
                  <Selector
                    label="License Status"
                    options={STATUS_FILTER_OPTIONS}
                    value={statusFilter}
                    onChange={(v) => setStatusFilter(v || 'ALL')}
                  />
                </Grid>
                {outlets.length === 0 ? (
                  <EmptyState
                    title="No outlets match your filter"
                    description="Try clearing your search text or selecting All Statuses."
                    icon={<Icon icon={Store} size="lg" />}
                  />
                ) : (
                  <Table<OutletRow>
                    data={outlets as OutletRow[]}
                    columns={outletColumns}
                    idKey="id"
                    hasHover
                  />
                )}
              </VStack>
            )}

            {tab === 'tenants' && (
              <VStack gap={3}>
                {tenants.length === 0 ? (
                  <EmptyState
                    title="No tenants yet"
                    description="Tenants are created when restaurant owners register."
                    icon={<Icon icon={Building2} size="lg" />}
                  />
                ) : (
                  <Table<TenantRow>
                    data={tenants as TenantRow[]}
                    columns={tenantColumns}
                    idKey="id"
                    hasHover
                  />
                )}
              </VStack>
            )}

            {tab === 'plans' && (
              <Grid columns={{ minWidth: 260, max: 3, repeat: 'fit' }} gap={4}>
                {plans.map((p) => {
                  const editing = editingPlanId === p.id;
                  return (
                    <Card key={p.id} padding={5}>
                      <VStack gap={3}>
                        <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
                          <Heading level={4}>{p.name}</Heading>
                          {p.bonus_months > 0 && (
                            <Token label={`+${p.bonus_months} Free Month`} color="green" size="sm" />
                          )}
                        </HStack>
                        <VStack gap={0.5}>
                          <Heading level={2}>{formatINR(p.price_minor)}</Heading>
                          <Text color="secondary">
                            {p.paid_months} paid + {p.bonus_months} free = {p.total_months} months · ₹0 GST
                          </Text>
                        </VStack>
                        <Text color="secondary">{p.description}</Text>
                        <Divider />
                        <MetadataList columns="single">
                          <MetadataListItem label="Device Cap">Unlimited</MetadataListItem>
                          <MetadataListItem label="Grace Period">{p.grace_days} days</MetadataListItem>
                        </MetadataList>
                        {editing ? (
                          <FormLayout>
                            <VStack gap={3}>
                              <NumberInput label="Flat Price (INR)" value={planPriceRupees} onChange={setPlanPriceRupees} min={0} />
                              <NumberInput label="Bonus Free Months" value={planBonusMonths} onChange={setPlanBonusMonths} min={0} max={24} />
                              <NumberInput label="Grace Days" value={planGraceDays} onChange={setPlanGraceDays} min={0} max={90} />
                              <HStack gap={2}>
                                <Button label="Save" size="sm" variant="primary" clickAction={() => handleSavePlan(p)} />
                                <Button label="Cancel" size="sm" variant="secondary" onClick={() => setEditingPlanId(null)} />
                              </HStack>
                            </VStack>
                          </FormLayout>
                        ) : (
                          <Button
                            label="Edit Plan"
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setEditingPlanId(p.id);
                              setPlanPriceRupees(p.price_minor / 100);
                              setPlanBonusMonths(p.bonus_months);
                              setPlanGraceDays(p.grace_days);
                            }}
                          />
                        )}
                      </VStack>
                    </Card>
                  );
                })}
              </Grid>
            )}

            {tab === 'audit' && (
              <VStack gap={3}>
                {auditLogs.length === 0 ? (
                  <EmptyState
                    title="No audit events yet"
                    description="Logins, license activations, renewals, and device pairings appear here."
                    icon={<Icon icon={ScrollText} size="lg" />}
                  />
                ) : (
                  <Table<AuditRow>
                    data={auditLogs as AuditRow[]}
                    columns={auditColumns}
                    idKey="id"
                    hasHover
                  />
                )}
              </VStack>
            )}
          </LayoutContent>
        }
      />

      <Drawer
        label="Outlet License Management"
        isOpen={drawerOpen}
        onOpenChange={setDrawerOpen}
        side="end"
        width={540}
        purpose="info"
      >
        <Layout
          height="fill"
          header={
            <DrawerHeader
              title={detail?.outlet.trade_name || 'Outlet License'}
              subtitle={
                detail
                  ? `${detail.outlet.tenant_name} · ${detail.outlet.outlet_code} · ${detail.outlet.city}`
                  : undefined
              }
              onOpenChange={setDrawerOpen}
            />
          }
          content={
            <LayoutContent padding={4}>
              {detailBusy && !detail ? (
                <Center padding={6}>
                  <Spinner size="lg" />
                </Center>
              ) : detail ? (
                <VStack gap={4}>
                  {drawerErr && <Banner status="error" title="Action Error" description={drawerErr} />}
                  {drawerOk && <Banner status="success" title="Updated" description={drawerOk} />}

                  <Card padding={4}>
                    <MetadataList columns="multi">
                      <MetadataListItem label="Status">
                        <LicenseBadge status={detail.license.status} />
                      </MetadataListItem>
                      <MetadataListItem label="Plan">
                        {detail.license.plan_name || 'Unassigned'}
                      </MetadataListItem>
                      <MetadataListItem label="Valid Until (IST)">
                        {formatISTDate(detail.license.valid_until)}
                      </MetadataListItem>
                      <MetadataListItem label="Days Left">
                        {detail.license.allows_pos_access ? `${detail.license.days_remaining}d` : '—'}
                      </MetadataListItem>
                    </MetadataList>
                  </Card>

                  <Section variant="section" padding={4}>
                    <FormLayout>
                      <VStack gap={3}>
                        <Heading level={5}>
                          {detail.license.status === 'PENDING_ACTIVATION'
                            ? 'Activate Paid License'
                            : 'Renew / Upgrade License'}
                        </Heading>
                        <Selector
                          label="Select Plan"
                          options={planOptions}
                          value={selectedPlanCode}
                          onChange={(v) => v && setSelectedPlanCode(v)}
                        />
                        <Banner
                          status="info"
                          title={`New Valid Until: ${previewExpiry}`}
                          description={`Payable: ${chosenPlan ? formatINR(chosenPlan.price_minor) : '—'} flat (₹0 GST)`}
                        />
                        <Grid columns={{ minWidth: 180, max: 2, repeat: 'fit' }} gap={3}>
                          <Selector
                            label="Payment Mode"
                            options={PAYMENT_MODE_OPTIONS}
                            value={paymentMode}
                            onChange={(v) => v && setPaymentMode(v)}
                          />
                          <TextInput
                            label="UTR / Payment Ref"
                            isOptional
                            value={paymentRef}
                            onChange={setPaymentRef}
                            placeholder="Optional ref"
                          />
                        </Grid>
                        <TextInput
                          label="Notes"
                          isOptional
                          value={licenseNotes}
                          onChange={setLicenseNotes}
                          placeholder="Receipt notes"
                        />
                        <Button
                          label={
                            detail.license.status === 'PENDING_ACTIVATION'
                              ? 'Activate License'
                              : 'Apply Renewal'
                          }
                          variant="primary"
                          isLoading={detailBusy}
                          width="100%"
                          clickAction={() =>
                            handleActivateOrRenew(
                              detail.license.status === 'PENDING_ACTIVATION' ? 'activate' : 'renew',
                            )
                          }
                        />
                      </VStack>
                    </FormLayout>
                  </Section>

                  <Section variant="section" padding={4}>
                    <VStack gap={3}>
                      <HStack hAlign="between" vAlign="center">
                        <Heading level={5}>Support Sync Code</Heading>
                        <Button
                          label="Generate Sync Code"
                          size="sm"
                          variant="secondary"
                          icon={<Icon icon={KeyRound} />}
                          isDisabled={!detail.license.allows_pos_access}
                          clickAction={handleAdminGenerateSyncCode}
                        />
                      </HStack>
                      {adminSyncCode && (
                        <VStack gap={3}>
                          <CodeBlock
                            title="Sync Code"
                            code={adminSyncCode.code}
                            hasLanguageLabel={false}
                            hasCopyButton
                            width="100%"
                            onCopy={() => toast({ type: 'info', body: 'Copied!' })}
                          />
                          <Center>
                            <Card padding={3}>
                              <QRCodeSVG value={adminSyncCode.qr_payload} size={132} />
                            </Card>
                          </Center>
                        </VStack>
                      )}
                    </VStack>
                  </Section>

                  <Section variant="section" padding={4}>
                    <VStack gap={4}>
                      <form onSubmit={handleExtendDays}>
                        <FormLayout>
                          <VStack gap={3}>
                            <Heading level={5}>Manual Day Extension</Heading>
                            <Grid columns={{ minWidth: 120, max: 2, repeat: 'fit' }} gap={3}>
                              <NumberInput label="Days" value={extendDays} onChange={setExtendDays} min={1} max={365} />
                              <TextInput
                                label="Reason"
                                isRequired
                                value={extendReason}
                                onChange={setExtendReason}
                                placeholder="Support compensation"
                              />
                            </Grid>
                            <Button
                              type="submit"
                              label="Extend Days"
                              size="sm"
                              variant="secondary"
                              icon={<Icon icon={Activity} />}
                              isLoading={detailBusy}
                            />
                          </VStack>
                        </FormLayout>
                      </form>
                      <Divider />
                      {detail.license.status === 'SUSPENDED' ? (
                        <Button
                          label="Reactivate License"
                          variant="primary"
                          width="100%"
                          isLoading={detailBusy}
                          clickAction={handleReactivate}
                        />
                      ) : (
                        <form onSubmit={handleSuspend}>
                          <FormLayout>
                            <VStack gap={3}>
                              <TextInput
                                label="Suspend Outlet Reason"
                                isRequired
                                value={suspendReason}
                                onChange={setSuspendReason}
                                placeholder="Non-payment / abuse"
                              />
                              <Button
                                type="submit"
                                label="Suspend License Immediately"
                                size="sm"
                                variant="destructive"
                                icon={<Icon icon={ShieldAlert} />}
                                isLoading={detailBusy}
                              />
                            </VStack>
                          </FormLayout>
                        </form>
                      )}
                    </VStack>
                  </Section>

                  <Section variant="section" padding={4}>
                    <VStack gap={3}>
                      <HStack gap={2} vAlign="center">
                        <Heading level={5}>Paired Devices</Heading>
                        <Badge label={detail.devices.length} variant="neutral" />
                      </HStack>
                      {detail.devices.length === 0 ? (
                        <Text color="secondary">No devices paired yet.</Text>
                      ) : (
                        <List hasDividers>
                          {detail.devices.map((d) => (
                            <Item
                              key={d.id}
                              label={d.device_name}
                              description={`${d.device_code} · ${d.role}`}
                              endContent={
                                <HStack gap={2} vAlign="center">
                                  <Token
                                    label={d.status}
                                    color={d.status === 'ACTIVE' ? 'green' : 'red'}
                                    size="sm"
                                  />
                                  {d.status === 'ACTIVE' && (
                                    <Button
                                      label="Revoke"
                                      size="sm"
                                      variant="ghost"
                                      clickAction={() => handleAdminRevokeDevice(d.id)}
                                    />
                                  )}
                                </HStack>
                              }
                            />
                          ))}
                        </List>
                      )}
                    </VStack>
                  </Section>

                  <Section variant="section" padding={4}>
                    <VStack gap={3}>
                      <Heading level={5}>License Transaction Ledger</Heading>
                      {detail.history.length === 0 ? (
                        <Text color="secondary">No transactions yet.</Text>
                      ) : (
                        <List hasDividers>
                          {detail.history.map((h) => (
                            <Item
                              key={h.id}
                              label={`${h.action}${h.plan_name ? ` — ${h.plan_name}` : ''}`}
                              description={`${formatISTDateTime(h.created_at)}${h.receipt_number ? ` · ${h.receipt_number}` : ''}${h.new_valid_until ? ` · → ${formatISTDate(h.new_valid_until)}` : ''}`}
                              endContent={
                                h.total_amount_minor > 0 ? (
                                  <Text weight="medium">{formatINR(h.total_amount_minor)}</Text>
                                ) : undefined
                              }
                            />
                          ))}
                        </List>
                      )}
                    </VStack>
                  </Section>
                </VStack>
              ) : null}
            </LayoutContent>
          }
        />
      </Drawer>
    </AppShell>
  );
}
