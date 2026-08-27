import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import './TicketDetail.css';
import api, { extractError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import StatusBadge from '../components/StatusBadge';
import PriorityBadge from '../components/PriorityBadge';
import RoleBadge from '../components/RoleBadge';
import Avatar from '../components/Avatar';
import Spinner, { PageLoader } from '../components/Spinner';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import Modal from '../components/Modal';
import {
  IconArrowLeft,
  IconTrash,
  IconSend,
  IconMessage,
  IconLock,
} from '../components/icons';
import { STATUS_OPTIONS, PRIORITY_OPTIONS } from '../lib/constants';
import {
  formatDateTime,
  formatRelative,
  displayName,
} from '../lib/format';

export default function TicketDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isStaff } = useAuth();
  const toast = useToast();

  const [ticket, setTicket] = useState(null);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);

  const [categories, setCategories] = useState([]);
  const [users, setUsers] = useState([]);

  const [savingField, setSavingField] = useState(null);

  const [body, setBody] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [posting, setPosting] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    setNotFound(false);
    try {
      const [tRes, cRes] = await Promise.all([
        api.get(`/tickets/${id}/`),
        api.get(`/tickets/${id}/comments/`),
      ]);
      setTicket(tRes.data);
      setComments(Array.isArray(cRes.data) ? cRes.data : []);
    } catch (err) {
      if (err && err.response && err.response.status === 404) {
        setNotFound(true);
      } else {
        setError(extractError(err, 'We couldn’t load this ticket.'));
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!isStaff) return undefined;
    let active = true;
    api
      .get('/categories/')
      .then((r) => {
        if (active) setCategories(Array.isArray(r.data) ? r.data : []);
      })
      .catch(() => {});
    api
      .get('/users/')
      .then((r) => {
        if (active) setUsers(Array.isArray(r.data) ? r.data : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isStaff]);

  async function patchTicket(partial, fieldKey) {
    setSavingField(fieldKey);
    try {
      const res = await api.patch(`/tickets/${id}/`, partial);
      setTicket(res.data);
      toast.success('Ticket updated.');
    } catch (err) {
      toast.error(extractError(err, 'We couldn’t update the ticket.'));
    } finally {
      setSavingField(null);
    }
  }

  async function handleAddComment(e) {
    e.preventDefault();
    if (posting || !body.trim()) return;
    setPosting(true);
    try {
      const res = await api.post(`/tickets/${id}/comments/`, {
        body: body.trim(),
        is_internal: isStaff ? isInternal : false,
      });
      setComments((cs) => [...cs, res.data]);
      setBody('');
      setIsInternal(false);
    } catch (err) {
      toast.error(extractError(err, 'Your comment didn’t send. Try again.'));
    } finally {
      setPosting(false);
    }
  }

  async function handleDelete() {
    if (deleting) return;
    setDeleting(true);
    try {
      await api.delete(`/tickets/${id}/`);
      toast.success('Ticket deleted.');
      navigate('/tickets', { replace: true });
    } catch (err) {
      toast.error(extractError(err, 'We couldn’t delete this ticket.'));
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  if (loading) {
    return (
      <div className="page container">
        <PageLoader label="Loading ticket…" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="page container">
        <EmptyState
          icon={<IconMessage size={24} />}
          title="Ticket not found"
          description="This ticket may have been deleted, or you don’t have access to it."
          action={
            <Link to="/tickets" className="btn btn-primary">
              Back to tickets
            </Link>
          }
        />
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

  const assigneeValue =
    ticket.assigned_to && ticket.assigned_to.id ? String(ticket.assigned_to.id) : '';
  const categoryValue = ticket.category && ticket.category.id ? String(ticket.category.id) : '';

  return (
    <div className="page container">
      <Link to="/tickets" className="detail-back">
        <IconArrowLeft size={16} />
        All tickets
      </Link>

      <div className="detail-grid">
        {/* main column */}
        <div className="detail-main">
          <div className="card ticket-panel" data-priority={ticket.priority}>
            <div className="ticket-panel__head">
              <div className="row" style={{ gap: 'var(--space-2)' }}>
                <span className="mono ticket-panel__id">#{ticket.id}</span>
                <StatusBadge status={ticket.status} />
                <PriorityBadge priority={ticket.priority} />
                {ticket.category && (
                  <span className="tag">{ticket.category.name}</span>
                )}
              </div>
              <h1 className="ticket-panel__title">{ticket.title}</h1>
              <p className="ticket-panel__byline muted">
                Opened by{' '}
                <strong>{displayName(ticket.created_by)}</strong> ·{' '}
                {formatDateTime(ticket.created_at)}
              </p>
            </div>
            <div className="ticket-panel__desc">{ticket.description}</div>
          </div>

          <div className="card comments-card">
            <div className="card-header">
              <h2 className="card-title">Activity</h2>
              <span className="comments-count">
                <IconMessage size={15} />
                {comments.length}
              </span>
            </div>

            <div className="comments">
              {comments.length === 0 ? (
                <p className="comments-empty muted">
                  No comments yet. Start the conversation below.
                </p>
              ) : (
                comments.map((c) => (
                  <article
                    key={c.id}
                    className="comment"
                    data-internal={c.is_internal ? 'true' : 'false'}
                  >
                    <Avatar person={c.author} size={36} />
                    <div className="comment__body">
                      <div className="comment__meta">
                        <span className="comment__author">
                          {displayName(c.author)}
                        </span>
                        <RoleBadge role={c.author && c.author.role} />
                        {c.is_internal && (
                          <span className="comment__internal">
                            <IconLock size={11} />
                            Internal
                          </span>
                        )}
                        <span
                          className="comment__time"
                          title={formatDateTime(c.created_at)}
                        >
                          {formatRelative(c.created_at)}
                        </span>
                      </div>
                      <div className="comment__text">{c.body}</div>
                    </div>
                  </article>
                ))
              )}
            </div>

            <form className="comment-form" onSubmit={handleAddComment}>
              <textarea
                className="textarea"
                placeholder={
                  isStaff
                    ? 'Write a reply, or leave an internal note for your team…'
                    : 'Add a comment…'
                }
                value={body}
                onChange={(e) => setBody(e.target.value)}
                disabled={posting}
              />
              <div className="comment-form__foot">
                {isStaff ? (
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      checked={isInternal}
                      onChange={(e) => setIsInternal(e.target.checked)}
                      disabled={posting}
                    />
                    <span>Internal note — only staff can see this</span>
                  </label>
                ) : (
                  <span />
                )}
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={posting || !body.trim()}
                >
                  {posting ? (
                    <>
                      <Spinner size={15} /> Sending…
                    </>
                  ) : (
                    <>
                      <IconSend size={15} />
                      {isStaff && isInternal ? 'Add note' : 'Add comment'}
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* sidebar */}
        <aside className="detail-aside">
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Properties</h2>
            </div>
            <div className="card-body stack">
              {isStaff ? (
                <>
                  <div className="field">
                    <label className="prop__label" htmlFor="d-status">
                      Status
                      {savingField === 'status' && <Spinner size={13} />}
                    </label>
                    <select
                      id="d-status"
                      className="select"
                      value={ticket.status}
                      disabled={savingField === 'status'}
                      onChange={(e) =>
                        patchTicket({ status: e.target.value }, 'status')
                      }
                    >
                      {STATUS_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field">
                    <label className="prop__label" htmlFor="d-priority">
                      Priority
                      {savingField === 'priority' && <Spinner size={13} />}
                    </label>
                    <select
                      id="d-priority"
                      className="select"
                      value={ticket.priority}
                      disabled={savingField === 'priority'}
                      onChange={(e) =>
                        patchTicket({ priority: e.target.value }, 'priority')
                      }
                    >
                      {PRIORITY_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field">
                    <label className="prop__label" htmlFor="d-assignee">
                      Assignee
                      {savingField === 'assignee' && <Spinner size={13} />}
                    </label>
                    <select
                      id="d-assignee"
                      className="select"
                      value={assigneeValue}
                      disabled={savingField === 'assignee'}
                      onChange={(e) =>
                        patchTicket(
                          {
                            assigned_to_id: e.target.value
                              ? Number(e.target.value)
                              : null,
                          },
                          'assignee',
                        )
                      }
                    >
                      <option value="">Unassigned</option>
                      {users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {displayName(u)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field">
                    <label className="prop__label" htmlFor="d-category">
                      Category
                      {savingField === 'category' && <Spinner size={13} />}
                    </label>
                    <select
                      id="d-category"
                      className="select"
                      value={categoryValue}
                      disabled={savingField === 'category'}
                      onChange={(e) =>
                        patchTicket(
                          {
                            category_id: e.target.value
                              ? Number(e.target.value)
                              : null,
                          },
                          'category',
                        )
                      }
                    >
                      <option value="">No category</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              ) : (
                <>
                  <div className="prop">
                    <span className="prop__label">Status</span>
                    <StatusBadge status={ticket.status} />
                  </div>
                  <div className="prop">
                    <span className="prop__label">Priority</span>
                    <PriorityBadge priority={ticket.priority} />
                  </div>
                  <div className="prop">
                    <span className="prop__label">Assignee</span>
                    {ticket.assigned_to ? (
                      <span className="prop__assignee">
                        <Avatar person={ticket.assigned_to} size={22} />
                        {displayName(ticket.assigned_to)}
                      </span>
                    ) : (
                      <span className="muted">Unassigned</span>
                    )}
                  </div>
                  <div className="prop">
                    <span className="prop__label">Category</span>
                    {ticket.category ? (
                      <span className="tag">{ticket.category.name}</span>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </div>
                </>
              )}

              <hr className="divider" />

              <div className="prop">
                <span className="prop__label">Requester</span>
                <span className="prop__requester">
                  {displayName(ticket.created_by)}
                  <RoleBadge role={ticket.created_by && ticket.created_by.role} />
                </span>
              </div>
              <div className="prop">
                <span className="prop__label">Created</span>
                <span title={formatDateTime(ticket.created_at)}>
                  {formatDateTime(ticket.created_at)}
                </span>
              </div>
              <div className="prop">
                <span className="prop__label">Last updated</span>
                <span title={formatDateTime(ticket.updated_at)}>
                  {formatRelative(ticket.updated_at)}
                </span>
              </div>
              {ticket.resolved_at && (
                <div className="prop">
                  <span className="prop__label">Resolved</span>
                  <span title={formatDateTime(ticket.resolved_at)}>
                    {formatDateTime(ticket.resolved_at)}
                  </span>
                </div>
              )}
            </div>
          </div>

          {isStaff && (
            <button
              type="button"
              className="btn btn-danger-ghost btn-block"
              onClick={() => setConfirmDelete(true)}
            >
              <IconTrash size={16} />
              Delete ticket
            </button>
          )}
        </aside>
      </div>

      <Modal
        open={confirmDelete}
        onClose={() => (deleting ? null : setConfirmDelete(false))}
        size="sm"
        title="Delete this ticket?"
        description="This permanently removes the ticket and its comments. This can’t be undone."
        footer={
          <>
            <button
              type="button"
              className="btn"
              onClick={() => setConfirmDelete(false)}
              disabled={deleting}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting ? (
                <>
                  <Spinner size={15} /> Deleting…
                </>
              ) : (
                'Delete ticket'
              )}
            </button>
          </>
        }
      >
        <p className="muted">
          Ticket <span className="mono">#{ticket.id}</span> — “{ticket.title}”
        </p>
      </Modal>
    </div>
  );
}
