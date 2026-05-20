const LABELS = {
  aml: 'AML',
  sanctions: 'Sanctions',
  fraud: 'Fraud',
  documentation: 'Docs',
};

function scoreColor(score) {
  if (!score || score <= 2) return 'gray';
  if (score === 3) return 'amber';
  if (score <= 5) return score >= 4 ? 'red' : 'amber';
  return 'gray';
}

export default function RiskBadge({ dimension, score }) {
  const color = scoreColor(score);
  return (
    <span className={`risk-badge ${color}`}>
      {LABELS[dimension] || dimension} {score ?? 0}/5
    </span>
  );
}
