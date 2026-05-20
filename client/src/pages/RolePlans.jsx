import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import RiskBadge from '../components/RiskBadge';
import ModuleCard from '../components/ModuleCard';

const QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'];

const RISK_DIMS = [
  { key: 'aml',           label: 'AML' },
  { key: 'sanctions',     label: 'Sanctions' },
  { key: 'fraud',         label: 'Fraud' },
  { key: 'documentation', label: 'Documentation' },
];

export default function RolePlans() {
  const { id } = useParams();
  const [role, setRole] = useState(null);
  const [plans, setPlans] = useState([]);
  const [expandedPlanId, setExpandedPlanId] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState(null);
  const [loading, setLoading] = useState(true);

  async function loadRole() {
    const res = await fetch(`/api/roles/${id}`);
    setRole(await res.json());
  }

  async function loadPlans() {
    const res = await fetch(`/api/roles/${id}/plans`);
    setPlans(await res.json());
  }

  useEffect(() => {
    Promise.all([loadRole(), loadPlans()]).then(() => setLoading(false));
  }, [id]);

  async function generatePlan() {
    setGenerating(true);
    setGenerateError(null);
    try {
      const res = await fetch(`/api/roles/${id}/generate-plan`, { method: 'POST' });
      if (!res.ok) {
        const err = await res.json();
        setGenerateError(err.error || 'Plan generation failed');
      } else {
        const data = await res.json();
        await loadPlans();
        setExpandedPlanId(data.plan.id);
      }
    } catch (e) {
      setGenerateError('Network error — is the server running?');
    } finally {
      setGenerating(false);
    }
  }

  async function refreshPlans() {
    const res = await fetch(`/api/roles/${id}/plans`);
    setPlans(await res.json());
  }

  async function approvePlan(planId) {
    const name = window.prompt('Enter your name to approve this plan:');
    if (!name) return;
    await fetch(`/api/training-plans/${planId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'approved', approved_by: name }),
    });
    await refreshPlans();
  }

  if (loading) return <div className="container"><p className="loading">Loading…</p></div>;
  if (!role) return <div className="container"><p>Role not found.</p></div>;

  const hasAssessment = RISK_DIMS.some(d => role[`${d.key}_risk`] > 0);

  return (
    <div className="container">
      <div className="nav">
        <Link to="/" className="back-link">← Back to Roles</Link>
      </div>

      <div className="page-header">
        <h1>{role.name}</h1>
        <p>{role.description}</p>
      </div>

      {/* Risk profile */}
      <div className="card">
        <div className="card-title" style={{ marginBottom: '1rem' }}>Risk Profile</div>
        <div className="risk-detail">
          {RISK_DIMS.map(({ key, label }) => (
            <div key={key} className="risk-detail-card">
              <div className="risk-detail-header">
                <span className="risk-detail-label">{label}</span>
                <RiskBadge dimension={key} score={role[`${key}_risk`]} />
              </div>
              <div className="risk-detail-rationale">
                {role[`${key}_rationale`] || <em>No assessment yet.</em>}
              </div>
            </div>
          ))}
        </div>

        <div className="btn-group" style={{ alignItems: 'center' }}>
          <button
            className="btn btn-secondary"
            disabled={generating}
            onClick={generatePlan}
          >
            {generating ? 'Generating plan… (20–40 s)' : 'Generate New Plan'}
          </button>
          {!hasAssessment && !generating && (
            <span className="inline-hint">Run a risk assessment first for better results.</span>
          )}
        </div>
        {generateError && <p className="inline-error" style={{ marginTop: '0.75rem' }}>{generateError}</p>}
      </div>

      {/* Plans list */}
      <div className="card">
        <div className="card-title" style={{ marginBottom: '0.75rem' }}>Training Plans</div>

        {plans.length === 0 ? (
          <p className="empty">No plans yet — click "Generate New Plan" above.</p>
        ) : (
          plans.map(plan => {
            const isExpanded = expandedPlanId === plan.id;
            const approvedCount = plan.modules.filter(m => m.status === 'approved').length;
            const allApproved = plan.modules.length > 0 && approvedCount === plan.modules.length;

            return (
              <div key={plan.id}>
                <div className="plan-row">
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    <span className={`status-badge ${plan.status}`}>{plan.status}</span>
                    <span className="plan-meta">
                      {new Date(plan.generated_at).toLocaleDateString('en-GB', {
                        day: 'numeric', month: 'short', year: 'numeric',
                      })}
                      {plan.approved_by && ` · Approved by ${plan.approved_by}`}
                      {' '}· {plan.modules.length} modules
                    </span>
                  </div>
                  <button
                    className="btn btn-outline btn-sm"
                    onClick={() => setExpandedPlanId(isExpanded ? null : plan.id)}
                  >
                    {isExpanded ? 'Collapse' : 'View'}
                  </button>
                </div>

                {isExpanded && (
                  <div style={{ marginTop: '1rem', marginBottom: '0.5rem' }}>
                    {QUARTERS.map(q => {
                      const mods = plan.modules.filter(m => m.quarter === q);
                      if (!mods.length) return null;
                      return (
                        <div key={q}>
                          <div className="quarter-header">{q}</div>
                          {mods.map(m => (
                            <ModuleCard key={m.id} module={m} onStatusChange={refreshPlans} />
                          ))}
                        </div>
                      );
                    })}

                    {plan.status === 'draft' && allApproved && (
                      <div className="approve-all">
                        <p>All {plan.modules.length} modules approved. Ready to sign off the plan.</p>
                        <button className="btn btn-success" onClick={() => approvePlan(plan.id)}>
                          Approve Entire Plan
                        </button>
                      </div>
                    )}

                    {plan.status === 'draft' && !allApproved && plan.modules.length > 0 && (
                      <div className="approve-all-hint">
                        <p>
                          {approvedCount}/{plan.modules.length} modules approved —
                          approve all to unlock plan sign-off.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
