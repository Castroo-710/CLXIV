import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import RiskBadge from '../components/RiskBadge';

export default function RolesList() {
  const [roles, setRoles] = useState([]);
  const [assessing, setAssessing] = useState({});
  const [assessErrors, setAssessErrors] = useState({});
  const [assessDone, setAssessDone] = useState({});
  const navigate = useNavigate();

  async function loadRoles() {
    const res = await fetch('/api/roles');
    setRoles(await res.json());
  }

  useEffect(() => { loadRoles(); }, []);

  async function runAssessment(roleId) {
    setAssessing(prev => ({ ...prev, [roleId]: true }));
    setAssessErrors(prev => ({ ...prev, [roleId]: null }));
    try {
      const res = await fetch(`/api/roles/${roleId}/assess`, { method: 'POST' });
      if (!res.ok) {
        const err = await res.json();
        setAssessErrors(prev => ({ ...prev, [roleId]: err.error || 'Assessment failed' }));
      } else {
        await loadRoles();
        setAssessDone(prev => ({ ...prev, [roleId]: true }));
        setTimeout(() => setAssessDone(prev => ({ ...prev, [roleId]: false })), 3000);
      }
    } catch (e) {
      setAssessErrors(prev => ({ ...prev, [roleId]: 'Network error — is the server running?' }));
    } finally {
      setAssessing(prev => ({ ...prev, [roleId]: false }));
    }
  }

  return (
    <div className="container">
      <div className="page-header">
        <h1>AMLR Compliance Roles</h1>
        <p>Review roles, run AI risk assessments, and manage training plans.</p>
      </div>

      {roles.length === 0 && (
        <div className="card">
          <p className="empty">No roles yet. Seed the database with <code>node db/migrate.js</code>.</p>
        </div>
      )}

      {roles.map(role => (
        <div key={role.id} className="card">
          <div className="card-title">{role.name}</div>
          <div className="card-desc">{role.description}</div>

          <div className="risk-badges">
            <RiskBadge dimension="aml"           score={role.aml_risk} />
            <RiskBadge dimension="sanctions"     score={role.sanctions_risk} />
            <RiskBadge dimension="fraud"         score={role.fraud_risk} />
            <RiskBadge dimension="documentation" score={role.documentation_risk} />
          </div>

          <div className="btn-group">
            <button
              className="btn btn-secondary"
              disabled={assessing[role.id]}
              onClick={() => runAssessment(role.id)}
            >
              {assessing[role.id] ? 'Assessing…' : 'Run Assessment'}
            </button>
            <button
              className="btn btn-primary"
              onClick={() => navigate(`/roles/${role.id}/plans`)}
            >
              View Plans
            </button>
          </div>

          {assessErrors[role.id] && (
            <p className="inline-error">{assessErrors[role.id]}</p>
          )}
          {assessDone[role.id] && (
            <p className="inline-success">Assessment complete — scores updated.</p>
          )}
        </div>
      ))}
    </div>
  );
}
