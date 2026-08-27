import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './Tickets.css';
import api, { extractError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import useDebounce from '../lib/useDebounce';
import StatusBadge from '../components/StatusBadge';
import PriorityBadge from '../components/PriorityBadge';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import Avatar from '../components/Avatar';
import CreateTicketModal from '../components/CreateTicketModal';
import {
  IconSearch,
  IconPlus,
  IconInbox,
  IconChevronLeft,
  IconChevronRight,
  IconMessage,
  IconX,
} from '../components/icons';
import {
  STATUS_OPTIONS,
  PRIORITY_OPTIONS,
  ORDERING_OPTIONS,
  PAGE_SIZE,
} from '../lib/constants';
import { formatDate, formatDateTime, displayName } from '../lib/format';

const INITIAL_FILTERS = {
  status: '',
  priority: '',
  category: '',
  assigned_to: '',
  ordering: '-created_at',
};

function SkeletonRows({ columns }) {
  const widths = ['40%', '80%', '60%', '55%', '50%', '70%', '45%'];
  return Array.from({ length: 6 }).map((_, r) => (
    <tr key={r}>
      {Array.from({ length: columns }).map((__, c) => (
        <td key={c}>
          <span
            className="skeleton skeleton-text"
            style={{ width: widths[c % widths.length] }}
          />
        </td>
      ))}
    </tr>
  ));
}

export default function Tickets() {
  const { isStaff } = useAuth();
  const navigate = useNavigate();

  const [searchInput, setSearchInput] = useState('');
  const search = useDebounce(searchInput, 350);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);

  const [data, setData] = useState({ count: 0, results: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [categories, setCategories] = useState([]);
  const [users, setUsers] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);

  // Any filter/search change returns to the first page.
  useEffect(() => {
    setPage(1);
  }, [search, filters]);

  // Load categories (all roles) and users (staff only) once.
  useEffect(() => {
    let active = true;
    api
      .get('/categories/')
      .then((r) => {
        if (active) setCategories(Array.isArray(r.data) ? r.data : []);
      })
      .catch(() => {});
    if (isStaff) {
      api
        .get('/users/')
        .then((r) => {
          if (active) setUsers(Array.isArray(r.data) ? r.data : []);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [isStaff]);

  const fetchTickets = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, ordering: filters.ordering };
      if (search.trim()) params.search = search.trim();
      if (filters.status) params.status = filters.status;
      if (filters.priority) params.priority = filters.priority;
      if (filters.category) params.category = filters.category;
      if (filters.assigned_to) params.assigned_to = filters.assigned_to;

      const res = await api.get('/tickets/', { params });
      setData({
        count: res.data.count || 0,
        results: Array.isArray(res.data.results) ? res.data.results : [],
      });
    } catch (err) {
      setError(extractError(err, 'We couldn’t load tickets.'));
    } finally {
      setLoading(false);
    }
  }, [page, search, filters]);

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  function setFilter(key, value) {
    setFilters((f) => ({ ...f, [key]: value }));
  }

  function clearFilters() {
    setSearchInput('');
    setFilters(INITIAL_FILTERS);
  }

  function handleCreated() {
    setModalOpen(false);
    if (page === 1) fetchTickets();
    else setPage(1);
  }

  const count = data.count || 0;
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const hasFilters =
    !!search.trim() ||
    !!filters.status ||
    !!filters.priority ||
    !!filters.category ||
    !!filters.assigned_to;

  const columnCount = isStaff ? 7 : 7; // id, title, status, priority, category, assignee, created
  const showSkeleton = loading && data.results.length === 0;
  const showEmpty = !loading && !error && data.results.length === 0;
  const showTable = data.results.length > 0;

  const rangeStart = count === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * PAGE_SIZE, count);

  return (
    <div className="page container">
      <div className="page-head">
        <div>
          <h1 className="page-title">Tickets</h1>
          <p className="page-subtitle">Track, filter, and resolve every request.</p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setModalOpen(true)}
        >
          <IconPlus size={16} />
          New ticket
        </button>
      </div>

      <div className="tickets-toolbar">
        <div className="input-group tickets-search">
          <span className="input-icon">
            <IconSearch size={16} />
          </span>
          <input
            className="input"
            type="search"
            placeholder="Search by title or description…"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label="Search tickets"
          />
        </div>

        <div className="tickets-filters">
          <select
            className="select"
            value={filters.status}
            onChange={(e) => setFilter('status', e.target.value)}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>

          <select
            className="select"
            value={filters.priority}
            onChange={(e) => setFilter('priority', e.target.value)}
            aria-label="Filter by priority"
          >
            <option value="">All priorities</option>
            {PRIORITY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>

          <select
            className="select"
            value={filters.category}
            onChange={(e) => setFilter('category', e.target.value)}
            aria-label="Filter by category"
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          {isStaff && (
            <select
              className="select"
              value={filters.assigned_to}
              onChange={(e) => setFilter('assigned_to', e.target.value)}
              aria-label="Filter by assignee"
            >
              <option value="">Anyone</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {displayName(u)}
                </option>
              ))}
            </select>
          )}

          <select
            className="select"
            value={filters.ordering}
            onChange={(e) => setFilter('ordering', e.target.value)}
            aria-label="Sort tickets"
          >
            {ORDERING_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button type="button" className="btn btn-ghost" onClick={clearFilters}>
              <IconX size={15} />
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="card tickets-table-card">
        {error ? (
          <ErrorState message={error} onRetry={fetchTickets} />
        ) : showEmpty ? (
          hasFilters ? (
            <EmptyState
              icon={<IconSearch size={24} />}
              title="No tickets match these filters"
              description="Try a different search term, or clear the filters to see everything."
              action={
                <button type="button" className="btn" onClick={clearFilters}>
                  Clear filters
                </button>
              }
            />
          ) : (
            <EmptyState
              icon={<IconInbox size={24} />}
              title="No tickets yet"
              description="When requests come in they’ll show up here. Create the first one to get started."
              action={
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setModalOpen(true)}
                >
                  <IconPlus size={16} />
                  New ticket
                </button>
              }
            />
          )
        ) : (
          <>
            <div className="table-wrap">
              <table
                className={`table tickets-table ${loading ? 'is-loading' : ''}`}
              >
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Title</th>
                    <th>Status</th>
                    <th>Priority</th>
                    <th className="col-category">Category</th>
                    <th className="col-assignee">Assignee</th>
                    <th className="col-created">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {showSkeleton ? (
                    <SkeletonRows columns={columnCount} />
                  ) : (
                    data.results.map((t) => (
                      <tr
                        key={t.id}
                        className="ticket-row is-clickable"
                        data-priority={t.priority}
                        onClick={() => navigate(`/tickets/${t.id}`)}
                      >
                        <td className="mono ticket-id">#{t.id}</td>
                        <td>
                          <Link
                            to={`/tickets/${t.id}`}
                            className="ticket-title-link truncate"
                            onClick={(e) => e.stopPropagation()}
                            title={t.title}
                          >
                            {t.title}
                          </Link>
                          {t.comments_count > 0 && (
                            <span className="ticket-comments">
                              <IconMessage size={13} />
                              {t.comments_count}
                            </span>
                          )}
                        </td>
                        <td>
                          <StatusBadge status={t.status} />
                        </td>
                        <td>
                          <PriorityBadge priority={t.priority} />
                        </td>
                        <td className="col-category">
                          {t.category ? (
                            <span className="tag">{t.category.name}</span>
                          ) : (
                            <span className="muted">—</span>
                          )}
                        </td>
                        <td className="col-assignee">
                          {t.assigned_to ? (
                            <span className="assignee-cell">
                              <Avatar person={t.assigned_to} size={24} />
                              <span className="truncate">
                                {displayName(t.assigned_to)}
                              </span>
                            </span>
                          ) : (
                            <span className="muted">Unassigned</span>
                          )}
                        </td>
                        <td
                          className="col-created muted"
                          title={formatDateTime(t.created_at)}
                        >
                          {formatDate(t.created_at)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {showTable && (
              <div className="tickets-pagination">
                <span className="tickets-pagination__info">
                  Showing <strong>{rangeStart}</strong>–<strong>{rangeEnd}</strong>{' '}
                  of <strong>{count}</strong>
                </span>
                <div className="tickets-pagination__controls">
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={page <= 1 || loading}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <IconChevronLeft size={15} />
                    Prev
                  </button>
                  <span className="tickets-pagination__page">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={page >= totalPages || loading}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                    <IconChevronRight size={15} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <CreateTicketModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        categories={categories}
        users={users}
        isStaff={isStaff}
        onCreated={handleCreated}
      />
    </div>
  );
}
