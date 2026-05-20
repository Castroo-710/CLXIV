import { useState, useEffect } from 'react';

const STATUS_LABEL = {
  not_started: 'Not started',
  in_progress: 'In progress',
  completed:   'Completed',
};
const STATUS_CLASS = {
  not_started: 'status-badge pending',
  in_progress: 'status-badge draft',
  completed:   'status-badge approved',
};

function formatDate(str) {
  if (!str) return '—';
  return new Date(str).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}

export default function LMS() {
  const [roles, setRoles] = useState([]);
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [modules, setModules] = useState([]);
  const [selectedModuleId, setSelectedModuleId] = useState('');
  const [employeeName, setEmployeeName] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [assignments, setAssignments] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [completing, setCompleting] = useState({});
  const [completeError, setCompleteError] = useState(null);

  async function loadRoles() {
    const res = await fetch('/api/roles');
    setRoles(await res.json());
  }

  async function loadAssignments() {
    const res = await fetch('/api/lms/assignments');
    setAssignments(await res.json());
  }

  useEffect(() => {
    loadRoles();
    loadAssignments();
  }, []);

  async function handleRoleChange(e) {
    const roleId = e.target.value;
    setSelectedRoleId(roleId);
    setSelectedModuleId('');
    setModules([]);

    if (!roleId) return;
    const res = await fetch(`/api/roles/${roleId}/plans`);
    const plans = await res.json();
    const approved = plans.find(p => p.status === 'approved');
    setModules(approved ? approved.modules : []);
  }

  async function handleAssign(e) {
    e.preventDefault();
    setSubmitting(true);
    setFormError('');
    try {
      const res = await fetch('/api/lms/assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          module_id: Number(selectedModuleId),
          employee_name: employeeName,
          due_date: dueDate || null,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        setFormError(err.error || 'Assignment failed');
      } else {
        setSelectedRoleId('');
        setSelectedModuleId('');
        setModules([]);
        setEmployeeName('');
        setDueDate('');
        await loadAssignments();
      }
    } catch (e) {
      setFormError('Network error — is the server running?');
    } finally {
      setSubmitting(false);
    }
  }

  async function markComplete(id) {
    setCompleting(prev => ({ ...prev, [id]: true }));
    setCompleteError(null);
    try {
      const res = await fetch(`/api/lms/assignments/${id}/complete`, { method: 'PATCH' });
      if (!res.ok) {
        const err = await res.json();
        setCompleteError(err.error || 'Could not mark complete');
      } else {
        await loadAssignments();
      }
    } catch (e) {
      setCompleteError('Network error — is the server running?');
    } finally {
      setCompleting(prev => ({ ...prev, [id]: false }));
    }
  }

  const total     = assignments.length;
  const completed = assignments.filter(a => a.status === 'completed').length;
  const pending   = total - completed;

  return (
    <div className="container">
      <div className="page-header">
        <h1>Learning Management System</h1>
        <p>Assign approved training modules to employees and track completion.</p>
      </div>

      {/* ── Assign form ─────────────────────────────── */}
      <div className="card">
        <div className="card-title" style={{ marginBottom: '1.25rem' }}>Assign Training</div>
        <form onSubmit={handleAssign}>
          <div className="lms-form">
            <div className="form-group">
              <label className="form-label">Role</label>
              <select className="form-select" value={selectedRoleId} onChange={handleRoleChange} required>
                <option value="">Select a role…</option>
                {roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </div>

            {selectedRoleId && (
              <div className="form-group">
                <label className="form-label">Module</label>
                {modules.length === 0
                  ? <p className="form-hint">No approved plan for this role yet — approve a plan first.</p>
                  : (
                    <select className="form-select" value={selectedModuleId} onChange={e => setSelectedModuleId(e.target.value)} required>
                      <option value="">Select a module…</option>
                      {modules.map(m => (
                        <option key={m.id} value={m.id}>{m.quarter} — {m.title}</option>
                      ))}
                    </select>
                  )
                }
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Employee Name</label>
              <input
                className="form-input"
                type="text"
                placeholder="Full name"
                value={employeeName}
                onChange={e => setEmployeeName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Due Date <span className="form-optional">(optional)</span></label>
              <input
                className="form-input"
                type="date"
                value={dueDate}
                onChange={e => setDueDate(e.target.value)}
              />
            </div>
          </div>

          {formError && <p className="form-error">{formError}</p>}

          <button
            className="btn btn-primary"
            type="submit"
            disabled={submitting || !selectedModuleId || !employeeName}
          >
            {submitting ? 'Assigning…' : 'Assign'}
          </button>
        </form>
      </div>

      {/* ── Assignments table ────────────────────────── */}
      <div className="card">
        <div className="table-header">
          <div className="card-title" style={{ marginBottom: 0 }}>Assignments</div>
          <div className="summary-bar">
            <span>{total} total</span>
            <span className="summary-dot">·</span>
            <span className="summary-completed">{completed} completed</span>
            <span className="summary-dot">·</span>
            <span className="summary-pending">{pending} pending</span>
          </div>
        </div>

        {completeError && <p className="form-error" style={{ marginBottom: '0.75rem' }}>{completeError}</p>}

        {assignments.length === 0
          ? <p className="empty">No assignments yet.</p>
          : (
            <div className="table-wrapper">
              <table className="lms-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Module</th>
                    <th>Quarter</th>
                    <th>Role</th>
                    <th>Due Date</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {assignments.map(a => (
                    <tr key={a.id}>
                      <td className="td-bold">{a.employee_name}</td>
                      <td>{a.module_title}</td>
                      <td><span className="status-badge draft">{a.quarter}</span></td>
                      <td className="td-muted">{a.role_name}</td>
                      <td className="td-muted">{formatDate(a.due_date)}</td>
                      <td>
                        <span className={STATUS_CLASS[a.status] || 'status-badge draft'}>
                          {STATUS_LABEL[a.status] || a.status}
                        </span>
                      </td>
                      <td>
                        {a.status !== 'completed' && (
                          <button
                            className="btn btn-success btn-sm"
                            disabled={completing[a.id]}
                            onClick={() => markComplete(a.id)}
                          >
                            {completing[a.id] ? '…' : 'Mark Complete'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
      </div>
    </div>
  );
}
