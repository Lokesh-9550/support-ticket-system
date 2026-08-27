import { useState } from 'react';
import Modal from './Modal';
import Spinner from './Spinner';
import { IconAlert } from './icons';
import api, { extractError } from '../api/client';
import { useToast } from './Toast';
import { PRIORITY_OPTIONS } from '../lib/constants';
import { displayName } from '../lib/format';

const EMPTY = {
  title: '',
  description: '',
  priority: 'MEDIUM',
  category_id: '',
  assigned_to_id: '',
};

/**
 * Modal form for creating a ticket. Assignee selection is shown to staff only;
 * write fields use category_id / assigned_to_id per the API contract.
 */
export default function CreateTicketModal({
  open,
  onClose,
  categories = [],
  users = [],
  isStaff = false,
  onCreated,
}) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  function update(key) {
    return (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  }

  function reset() {
    setForm(EMPTY);
    setError('');
  }

  function handleClose() {
    if (submitting) return;
    reset();
    if (onClose) onClose();
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;

    if (!form.title.trim()) {
      setError('Give the ticket a short, descriptive title.');
      return;
    }
    if (!form.description.trim()) {
      setError('Describe the issue so the team has context.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        priority: form.priority,
        category_id: form.category_id ? Number(form.category_id) : null,
      };
      if (isStaff) {
        payload.assigned_to_id = form.assigned_to_id
          ? Number(form.assigned_to_id)
          : null;
      }
      const res = await api.post('/tickets/', payload);
      toast.success('Ticket created.');
      reset();
      if (onCreated) onCreated(res.data);
    } catch (err) {
      setError(
        extractError(err, 'We couldn’t create the ticket. Please try again.'),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      size="md"
      title="New ticket"
      description="Capture the issue and route it to the right place."
      footer={
        <>
          <button
            type="button"
            className="btn"
            onClick={handleClose}
            disabled={submitting}
          >
            Cancel
          </button>
          <button
            type="submit"
            form="new-ticket-form"
            className="btn btn-primary"
            disabled={submitting}
          >
            {submitting ? (
              <>
                <Spinner size={15} /> Creating…
              </>
            ) : (
              'Create ticket'
            )}
          </button>
        </>
      }
    >
      {error && (
        <div
          className="alert alert-danger"
          role="alert"
          style={{ marginBottom: 'var(--space-4)' }}
        >
          <span className="alert-icon">
            <IconAlert size={16} />
          </span>
          <span>{error}</span>
        </div>
      )}

      <form id="new-ticket-form" className="stack" onSubmit={handleSubmit}>
        <div className="field">
          <label className="label" htmlFor="t-title">
            Title <span className="req">*</span>
          </label>
          <input
            id="t-title"
            className="input"
            type="text"
            placeholder="e.g. Can’t reset my password"
            value={form.title}
            onChange={update('title')}
            maxLength={200}
            disabled={submitting}
          />
        </div>

        <div className="field">
          <label className="label" htmlFor="t-desc">
            Description <span className="req">*</span>
          </label>
          <textarea
            id="t-desc"
            className="textarea"
            placeholder="Share what happened, what you expected, and any steps to reproduce."
            value={form.description}
            onChange={update('description')}
            disabled={submitting}
          />
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label className="label" htmlFor="t-priority">
              Priority
            </label>
            <select
              id="t-priority"
              className="select"
              value={form.priority}
              onChange={update('priority')}
              disabled={submitting}
            >
              {PRIORITY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="label" htmlFor="t-category">
              Category
            </label>
            <select
              id="t-category"
              className="select"
              value={form.category_id}
              onChange={update('category_id')}
              disabled={submitting}
            >
              <option value="">No category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {isStaff && (
          <div className="field">
            <label className="label" htmlFor="t-assignee">
              Assign to
            </label>
            <select
              id="t-assignee"
              className="select"
              value={form.assigned_to_id}
              onChange={update('assigned_to_id')}
              disabled={submitting}
            >
              <option value="">Unassigned</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {displayName(u)}
                </option>
              ))}
            </select>
          </div>
        )}
      </form>
    </Modal>
  );
}
