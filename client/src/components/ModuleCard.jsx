const DIM_CLASS = {
  aml: 'tag-aml',
  sanctions: 'tag-sanctions',
  fraud: 'tag-fraud',
  documentation: 'tag-documentation',
};

export default function ModuleCard({ module, onStatusChange }) {
  async function patch(status) {
    await fetch(`/api/training-modules/${module.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    onStatusChange();
  }

  return (
    <div className={`module-card ${module.status}`}>
      <div className="module-title">{module.title}</div>
      <div className="module-desc">{module.description}</div>

      <div className="module-tags">
        {module.risk_dimension && (
          <span className={`tag ${DIM_CLASS[module.risk_dimension] || 'tag-article'}`}>
            {module.risk_dimension}
          </span>
        )}
        {module.amlr_article && (
          <span className="tag tag-article">{module.amlr_article}</span>
        )}
      </div>

      {module.rationale && (
        <div className="rationale">
          <div className="rationale-label">Why this module was assigned:</div>
          <div className="rationale-text">{module.rationale}</div>
        </div>
      )}

      {module.status === 'pending' && (
        <div className="btn-group">
          <button className="btn btn-success btn-sm" onClick={() => patch('approved')}>
            Approve
          </button>
          <button className="btn btn-danger btn-sm" onClick={() => patch('rejected')}>
            Reject
          </button>
        </div>
      )}
      {module.status === 'approved' && (
        <span className="module-status approved">✓ Approved</span>
      )}
      {module.status === 'rejected' && (
        <span className="module-status rejected">✗ Rejected</span>
      )}
    </div>
  );
}
