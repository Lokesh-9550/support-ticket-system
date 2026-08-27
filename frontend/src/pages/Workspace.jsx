import { useCallback, useEffect, useState } from 'react';
import './Workspace.css';
import api, { extractError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import Avatar from '../components/Avatar';
import RoleBadge from '../components/RoleBadge';
import Spinner, { PageLoader } from '../components/Spinner';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import Modal from '../components/Modal';
import { IconPlus, IconUsers, IconTag, IconAlert } from '../components/icons';
import { ROLE_OPTIONS } from '../lib/constants';
import { displayName } from '../lib/format';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMPTY_MEMBER = {
  first_name: '',
  last_name: '',
  email: '',
  password: '',
  role: 'AGENT',
};

export default function Workspace() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [members, setMembers] = useState([]);
  const [membersLoading, setMembersLoading] = useState(true);
  const [membersError, setMembersError] = useState('');

  const [categories, setCategories] = useState([]);
  const [catsLoading, setCatsLoading] = useState(true);
  const [catsError, setCatsError] = useState('');

  const [newCat, setNewCat] = useState('');
  const [addingCat, setAddingCat] = useState(false);

  const [memberOpen, setMemberOpen] = useState(false);
  const [memberForm, setMemberForm] = useState(EMPTY_MEMBER);
  const [memberError, setMemberError] = useState('');
  const [submittingMember, setSubmittingMember] = useState(false);

  const fetchMembers = useCallback(async () => {
    setMembersLoading(true);
    setMembersError('');
    try {
      const res = await api.get('/users/');
      setMembers(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setMembersError(extractError(err, 'We couldn’t load your team.'));
    } finally {
      setMembersLoading(false);
    }
  }, []);

  const fetchCategories = useCallback(async () => {
    setCatsLoading(true);
    setCatsError('');
    try {
      const res = await api.get('/categories/');
      setCategories(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setCatsError(extractError(err, 'We couldn’t load categories.'));
    } finally {
      setCatsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMembers();
    fetchCategories();
  }, [fetchMembers, fetchCategories]);

  function updateMember(key) {
    return (e) => setMemberForm((f) => ({ ...f, [key]: e.target.value }));
  }

  function openMemberModal() {
    setMemberForm(EMPTY_MEMBER);
    setMemberError('');
    setMemberOpen(true);
  }

  function closeMemberModal() {
    if (submittingMember) return;
    setMemberOpen(false);
  }

  async function handleCreateMember(e) {
    e.preventDefault();
    if (submittingMember) return;

    if (!memberForm.first_name.trim()) {
      setMemberError('Enter the member’s first name.');
      return;
    }
    if (!EMAIL_RE.test(memberForm.email.trim())) {
      setMemberError('Enter a valid email address.');
      return;
    }
    if (memberForm.password.length < 8) {
      setMemberError('Password must be at least 8 characters.');
      return;
    }

    setMemberError('');
    setSubmittingMember(true);
    try {
      const res = await api.post('/users/', {
        first_name: memberForm.first_name.trim(),
        last_name: memberForm.last_name.trim(),
        email: memberForm.email.trim(),
        password: memberForm.password,
        role: memberForm.role,
      });
      setMembers((list) => [res.data, ...list]);
      toast.success('Member added.');
      setMemberOpen(false);
      setMemberForm(EMPTY_MEMBER);
    } catch (err) {
      setMemberError(extractError(err, 'We couldn’t add this member.'));
    } finally {
      setSubmittingMember(false);
    }
  }

  async function handleAddCategory(e) {
    e.preventDefault();
    const name = newCat.trim();
    if (addingCat || !name) return;
    setAddingCat(true);
    try {
      const res = await api.post('/categories/', { name });
      setCategories((list) => [...list, res.data]);
      setNewCat('');
      toast.success('Category created.');
    } catch (err) {
      toast.error(extractError(err, 'We couldn’t create that category.'));
    } finally {
      setAddingCat(false);
    }
  }

  return (
    <div className="page container">
      <div className="page-head">
        <div>
          <h1 className="page-title">Workspace</h1>
          <p className="page-subtitle">
            Manage your team and the categories tickets are filed under.
          </p>
        </div>
      </div>

      <div className="workspace-grid">
        {/* ---------------------------------------------------- team members */}
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">
              <IconUsers size={16} />
              Team members
            </h2>
            {isAdmin && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={openMemberModal}
              >
                <IconPlus size={15} />
                Add member
              </button>
            )}
          </div>

          {membersLoading ? (
            <div className="card-body">
              <PageLoader label="Loading team…" />
            </div>
          ) : membersError ? (
            <ErrorState message={membersError} onRetry={fetchMembers} />
          ) : members.length === 0 ? (
            <EmptyState
              icon={<IconUsers size={24} />}
              title="No members yet"
              description="Invite teammates so you can assign and resolve tickets together."
            />
          ) : (
            <ul className="member-list">
              {members.map((m) => (
                <li key={m.id} className="member">
                  <Avatar person={m} size={38} />
                  <div className="member__info">
                    <span className="member__name">{displayName(m)}</span>
                    <span className="member__email muted">{m.email}</span>
                  </div>
                  <RoleBadge role={m.role} />
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ------------------------------------------------------ categories */}
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">
              <IconTag size={16} />
              Categories
            </h2>
          </div>

          <div className="card-body">
            <form className="cat-form" onSubmit={handleAddCategory}>
              <input
                className="input"
                type="text"
                placeholder="New category name…"
                value={newCat}
                onChange={(e) => setNewCat(e.target.value)}
                maxLength={100}
                disabled={addingCat}
                aria-label="New category name"
              />
              <button
                type="submit"
                className="btn btn-primary"
                disabled={addingCat || !newCat.trim()}
              >
                {addingCat ? <Spinner size={15} /> : <IconPlus size={15} />}
                Add
              </button>
            </form>

            {catsLoading ? (
              <PageLoader label="Loading categories…" />
            ) : catsError ? (
              <ErrorState message={catsError} onRetry={fetchCategories} />
            ) : categories.length === 0 ? (
              <p className="cat-empty muted">
                No categories yet. Add one above to start organizing tickets.
              </p>
            ) : (
              <ul className="cat-list">
                {categories.map((c) => (
                  <li key={c.id} className="cat-item">
                    <span className="cat-item__name">
                      <IconTag size={14} />
                      {c.name}
                    </span>
                    {typeof c.ticket_count === 'number' && (
                      <span className="tag">{c.ticket_count} tickets</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* -------------------------------------------------- add member modal */}
      {isAdmin && (
        <Modal
          open={memberOpen}
          onClose={closeMemberModal}
          size="md"
          title="Add a team member"
          description="Create an account for a teammate. They can sign in with the email and password you set."
          footer={
            <>
              <button
                type="button"
                className="btn"
                onClick={closeMemberModal}
                disabled={submittingMember}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="new-member-form"
                className="btn btn-primary"
                disabled={submittingMember}
              >
                {submittingMember ? (
                  <>
                    <Spinner size={15} /> Adding…
                  </>
                ) : (
                  'Add member'
                )}
              </button>
            </>
          }
        >
          {memberError && (
            <div
              className="alert alert-danger"
              role="alert"
              style={{ marginBottom: 'var(--space-4)' }}
            >
              <span className="alert-icon">
                <IconAlert size={16} />
              </span>
              <span>{memberError}</span>
            </div>
          )}

          <form id="new-member-form" className="stack" onSubmit={handleCreateMember}>
            <div className="form-grid-2">
              <div className="field">
                <label className="label" htmlFor="m-first">
                  First name <span className="req">*</span>
                </label>
                <input
                  id="m-first"
                  className="input"
                  type="text"
                  value={memberForm.first_name}
                  onChange={updateMember('first_name')}
                  disabled={submittingMember}
                  autoComplete="given-name"
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="m-last">
                  Last name
                </label>
                <input
                  id="m-last"
                  className="input"
                  type="text"
                  value={memberForm.last_name}
                  onChange={updateMember('last_name')}
                  disabled={submittingMember}
                  autoComplete="family-name"
                />
              </div>
            </div>

            <div className="field">
              <label className="label" htmlFor="m-email">
                Email <span className="req">*</span>
              </label>
              <input
                id="m-email"
                className="input"
                type="email"
                value={memberForm.email}
                onChange={updateMember('email')}
                disabled={submittingMember}
                autoComplete="off"
              />
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label className="label" htmlFor="m-password">
                  Temporary password <span className="req">*</span>
                </label>
                <input
                  id="m-password"
                  className="input"
                  type="password"
                  value={memberForm.password}
                  onChange={updateMember('password')}
                  disabled={submittingMember}
                  autoComplete="new-password"
                />
                <span className="field-hint">At least 8 characters.</span>
              </div>
              <div className="field">
                <label className="label" htmlFor="m-role">
                  Role
                </label>
                <select
                  id="m-role"
                  className="select"
                  value={memberForm.role}
                  onChange={updateMember('role')}
                  disabled={submittingMember}
                >
                  {ROLE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
