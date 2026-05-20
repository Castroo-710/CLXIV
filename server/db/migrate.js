const db = require('./database');

db.exec(`
  CREATE TABLE IF NOT EXISTS roles (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL,
    description TEXT,
    function_why TEXT,
    created_at  TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS role_tasks (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    role_id     INTEGER REFERENCES roles(id) ON DELETE CASCADE,
    description TEXT NOT NULL,
    order_index INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS role_risk_exposure (
    role_id                INTEGER PRIMARY KEY REFERENCES roles(id) ON DELETE CASCADE,
    aml_risk               INTEGER DEFAULT 0,
    aml_rationale          TEXT,
    sanctions_risk         INTEGER DEFAULT 0,
    sanctions_rationale    TEXT,
    fraud_risk             INTEGER DEFAULT 0,
    fraud_rationale        TEXT,
    documentation_risk     INTEGER DEFAULT 0,
    documentation_rationale TEXT
  );

  CREATE TABLE IF NOT EXISTS amlr_articles (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    article_number TEXT NOT NULL,
    title          TEXT NOT NULL,
    summary        TEXT
  );

  CREATE TABLE IF NOT EXISTS role_amlr_articles (
    role_id    INTEGER REFERENCES roles(id) ON DELETE CASCADE,
    article_id INTEGER REFERENCES amlr_articles(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, article_id)
  );

  CREATE TABLE IF NOT EXISTS training_plans (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    role_id        INTEGER REFERENCES roles(id) ON DELETE CASCADE,
    status         TEXT DEFAULT 'draft',
    reviewer_notes TEXT,
    generated_at   TEXT DEFAULT (datetime('now')),
    approved_at    TEXT,
    approved_by    TEXT
  );

  CREATE TABLE IF NOT EXISTS training_modules (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    plan_id        INTEGER REFERENCES training_plans(id) ON DELETE CASCADE,
    quarter        TEXT NOT NULL,
    title          TEXT NOT NULL,
    description    TEXT,
    risk_dimension TEXT,
    amlr_article   TEXT,
    rationale      TEXT,
    status         TEXT DEFAULT 'pending',
    order_index    INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS lms_assignments (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    module_id     INTEGER REFERENCES training_modules(id) ON DELETE CASCADE,
    employee_name TEXT NOT NULL,
    assigned_at   TEXT DEFAULT (datetime('now')),
    due_date      TEXT,
    completed_at  TEXT,
    status        TEXT DEFAULT 'not_started'
  );
`);

// Seed AMLR articles (idempotent — skip if already present)
const articleCount = db.prepare('SELECT COUNT(*) AS c FROM amlr_articles').get().c;
if (articleCount === 0) {
  const insertArticle = db.prepare(
    'INSERT INTO amlr_articles (article_number, title, summary) VALUES (?, ?, ?)'
  );
  const articles = [
    ['Art. 16', 'Customer due diligence measures',
      'Requires firms to apply CDD when establishing business relationships or carrying out occasional transactions'],
    ['Art. 20', 'Enhanced due diligence',
      'Applies enhanced measures to higher-risk third countries, PEPs, and high-risk business relationships'],
    ['Art. 25', 'Simplified due diligence',
      'Allows reduced measures where risk is demonstrably low'],
    ['Art. 29', 'Beneficial ownership',
      'Requires identification and verification of beneficial owners of legal entities'],
    ['Art. 38', 'Internal policies and controls',
      'Requires firms to have documented AML policies, controls and procedures'],
    ['Art. 45', 'Training obligations',
      'Requires firms to provide role-specific, risk-based training regularly'],
  ];
  for (const a of articles) insertArticle.run(...a);
}

// Seed roles (idempotent — skip if already present)
const roleCount = db.prepare('SELECT COUNT(*) AS c FROM roles').get().c;
if (roleCount === 0) {
  const insertRole = db.prepare(
    'INSERT INTO roles (name, description, function_why) VALUES (?, ?, ?)'
  );
  const insertTask = db.prepare(
    'INSERT INTO role_tasks (role_id, description, order_index) VALUES (?, ?, ?)'
  );
  const insertRisk = db.prepare(`
    INSERT INTO role_risk_exposure
      (role_id, aml_risk, sanctions_risk, fraud_risk, documentation_risk)
    VALUES (?, ?, ?, ?, ?)
  `);

  const roles = [
    {
      name: 'KYC Analyst (Enhanced Due Diligence)',
      description: 'Conducts enhanced due diligence on high-risk customers to ensure the bank has a sound understanding of customer identity, business, and source of funds.',
      function_why: 'Critical control function preventing the bank from establishing relationships linked to money laundering or financial crime.',
      tasks: [
        'Conduct enhanced due diligence (EDD) for higher-risk customers',
        'Review and validate customer ownership and corporate structure',
        'Assess source of funds and source of wealth',
        'Perform periodic KYC reviews based on risk level',
        'Document risk assessments in an auditable manner',
        'Escalate suspicious indicators to AML investigations',
      ],
      risk: { aml: 5, sanctions: 4, fraud: 3, documentation: 5 },
    },
    {
      name: 'Compliance Officer',
      description: 'Oversees the organisation\'s compliance programme and ensures regulatory obligations are met across all business functions.',
      function_why: 'Responsible for embedding a compliance culture and ensuring the firm meets its legal and regulatory obligations under AMLR.',
      tasks: [
        'Maintain and update AML policies and procedures',
        'Oversee the implementation of the compliance programme',
        'Report to senior management and the board on compliance matters',
        'Liaise with regulators and respond to supervisory requests',
        'Review and approve high-risk customer relationships',
        'Manage the firm\'s risk appetite and control framework',
      ],
      risk: { aml: 5, sanctions: 5, fraud: 4, documentation: 5 },
    },
    {
      name: 'Front Office Advisor',
      description: 'Customer-facing role responsible for onboarding new clients and maintaining existing relationships.',
      function_why: 'First line of defence — identifies red flags during customer contact and ensures CDD information is collected accurately.',
      tasks: [
        'Onboard new customers and collect KYC documentation',
        'Conduct initial customer risk assessment',
        'Identify and escalate red flags during customer interactions',
        'Maintain accurate customer records',
        'Refer unusual activity to the compliance team',
      ],
      risk: { aml: 3, sanctions: 2, fraud: 4, documentation: 3 },
    },
  ];

  for (const role of roles) {
    const { lastInsertRowid: roleId } = insertRole.run(
      role.name, role.description, role.function_why
    );
    role.tasks.forEach((desc, i) => insertTask.run(roleId, desc, i));
    insertRisk.run(roleId, role.risk.aml, role.risk.sanctions, role.risk.fraud, role.risk.documentation);
  }
}

// Confirm row counts
const tables = [
  'roles', 'role_tasks', 'role_risk_exposure', 'amlr_articles',
  'role_amlr_articles', 'training_plans', 'training_modules', 'lms_assignments',
];
console.log('--- Row counts ---');
for (const t of tables) {
  const { c } = db.prepare(`SELECT COUNT(*) AS c FROM ${t}`).get();
  console.log(`  ${t}: ${c}`);
}
console.log('Migration complete');
