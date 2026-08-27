import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  LabelList,
  PieChart,
  Pie,
  Legend,
} from 'recharts';
import './Dashboard.css';
import api, { extractError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import StatCard from '../components/StatCard';
import { PageLoader } from '../components/Spinner';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import {
  IconTicket,
  IconInbox,
  IconCheckCircle,
  IconUser,
  IconClock,
  IconPlus,
  IconRefresh,
  IconBarChart,
} from '../components/icons';
import {
  STATUS_OPTIONS,
  PRIORITY_OPTIONS,
  STATUS_CHART_COLORS,
  PRIORITY_CHART_COLORS,
} from '../lib/constants';
import { formatDuration, formatNumber } from '../lib/format';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

function ChartTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0];
  const name = (item.payload && item.payload.name) || item.name;
  return (
    <div className="chart-tooltip">
      <span
        className="chart-tooltip__dot"
        style={{ background: item.payload && item.payload.fill }}
      />
      <span className="chart-tooltip__name">{name}</span>
      <span className="chart-tooltip__value mono">{formatNumber(item.value)}</span>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/stats/');
      setStats(res.data);
    } catch (err) {
      setError(extractError(err, 'We couldn’t load your dashboard.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const statusData = useMemo(() => {
    const by = (stats && stats.by_status) || {};
    return STATUS_OPTIONS.map((o) => ({
      key: o.value,
      name: o.label,
      value: by[o.value] || 0,
      fill: STATUS_CHART_COLORS[o.value],
    }));
  }, [stats]);

  const priorityData = useMemo(() => {
    const by = (stats && stats.by_priority) || {};
    return PRIORITY_OPTIONS.map((o) => ({
      key: o.value,
      name: o.label,
      value: by[o.value] || 0,
      fill: PRIORITY_CHART_COLORS[o.value],
    })).filter((d) => d.value > 0);
  }, [stats]);

  if (loading) {
    return (
      <div className="page container">
        <PageLoader label="Loading your dashboard…" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="page container">
        <ErrorState message={error} onRetry={load} />
      </div>
    );
  }

  const total = (stats && stats.total) || 0;

  return (
    <div className="page container">
      <div className="page-head">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">
            {greeting()}, {user && user.first_name ? user.first_name : 'there'} —
            here’s where things stand.
          </p>
        </div>
        <button type="button" className="btn" onClick={load}>
          <IconRefresh size={16} />
          Refresh
        </button>
      </div>

      <section className="dash-stats">
        <StatCard
          label="Total tickets"
          value={formatNumber(total)}
          icon={<IconTicket size={18} />}
          accent="indigo"
        />
        <StatCard
          label="Open"
          value={formatNumber(stats && stats.total_open)}
          icon={<IconInbox size={18} />}
          accent="blue"
          hint="Awaiting action"
        />
        <StatCard
          label="Resolved"
          value={formatNumber(stats && stats.total_resolved)}
          icon={<IconCheckCircle size={18} />}
          accent="green"
        />
        <StatCard
          label="Assigned to me"
          value={formatNumber(stats && stats.assigned_to_me)}
          icon={<IconUser size={18} />}
          accent="amber"
          hint="On your plate"
        />
        <StatCard
          label="Avg. resolution"
          value={formatDuration(stats && stats.avg_resolution_hours)}
          icon={<IconClock size={18} />}
          accent="slate"
          hint="Time to resolve"
        />
      </section>

      {total === 0 ? (
        <div className="card dash-empty">
          <EmptyState
            icon={<IconBarChart size={26} />}
            title="No ticket data yet"
            description="Once tickets start coming in, you’ll see live breakdowns by status and priority here."
            action={
              <Link to="/tickets" className="btn btn-primary">
                <IconPlus size={16} />
                Create your first ticket
              </Link>
            }
          />
        </div>
      ) : (
        <section className="dash-charts">
          <div className="card chart-card">
            <div className="card-header">
              <h2 className="card-title">Tickets by status</h2>
            </div>
            <div className="card-body chart-body">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={statusData}
                  margin={{ top: 16, right: 8, left: -18, bottom: 0 }}
                  barCategoryGap="28%"
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#e2e8f0"
                  />
                  <XAxis
                    dataKey="name"
                    tickLine={false}
                    axisLine={{ stroke: '#e2e8f0' }}
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    interval={0}
                  />
                  <YAxis
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 12, fill: '#94a3b8' }}
                    width={40}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(79,70,229,0.06)' }}
                    content={<ChartTooltip />}
                  />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={64}>
                    {statusData.map((entry) => (
                      <Cell key={entry.key} fill={entry.fill} />
                    ))}
                    <LabelList
                      dataKey="value"
                      position="top"
                      style={{ fontSize: 12, fill: '#334155', fontWeight: 600 }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card chart-card">
            <div className="card-header">
              <h2 className="card-title">Tickets by priority</h2>
            </div>
            <div className="card-body chart-body">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Tooltip content={<ChartTooltip />} />
                  <Legend
                    verticalAlign="bottom"
                    height={28}
                    iconType="circle"
                    wrapperStyle={{ fontSize: 12, color: '#475569' }}
                  />
                  <Pie
                    data={priorityData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={58}
                    outerRadius={92}
                    paddingAngle={2}
                    stroke="var(--surface)"
                    strokeWidth={2}
                  >
                    {priorityData.map((entry) => (
                      <Cell key={entry.key} fill={entry.fill} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
