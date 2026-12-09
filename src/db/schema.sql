-- Domain tables for Nirmaan CSR Project Activity & Progress Tracking
-- Enforces Single-Donor-Per-Project: each project has at most one donor_id (nullable only while AVAILABLE)

CREATE TABLE IF NOT EXISTS verticals (
  id SERIAL PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  description TEXT,
  lead_name TEXT,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS donors (
  id SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  sector TEXT,
  contact_name TEXT,
  contact_email TEXT,
  contact_phone TEXT,
  communication_channel TEXT NOT NULL DEFAULT 'Email / Phone',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS projects (
  id SERIAL PRIMARY KEY,
  project_code TEXT UNIQUE NOT NULL,
  vertical_id INT NOT NULL REFERENCES verticals(id) ON DELETE RESTRICT,
  -- Single donor per project; NULL when project is in Operations' Available Projects pool
  donor_id INT REFERENCES donors(id) ON DELETE SET NULL,
  availability_status TEXT NOT NULL DEFAULT 'ONGOING'
    CHECK (availability_status IN ('AVAILABLE', 'QUOTED', 'ONGOING', 'COMPLETED', 'ON_HOLD')),
  s_no INT,
  project_name TEXT NOT NULL,
  location_name TEXT NOT NULL,
  district TEXT,
  state TEXT,
  beneficiaries_count INT NOT NULL DEFAULT 0,
  vertical_lead TEXT,
  project_lead TEXT,
  partnership_manager TEXT,
  finance_poc TEXT,
  financial_year TEXT NOT NULL DEFAULT '2025-26',
  mou_duration TEXT,
  project_type TEXT NOT NULL DEFAULT 'New',
  execution_status TEXT NOT NULL DEFAULT 'In-Progress',
  rag_status TEXT NOT NULL DEFAULT 'Green'
    CHECK (rag_status IN ('Red', 'Amber', 'Green', 'Completed')),
  rag_reason TEXT,
  cdo_checked TEXT,
  renewal_status TEXT NOT NULL DEFAULT 'Yet to update the status',
  estimated_budget_inr NUMERIC(14, 2) NOT NULL DEFAULT 0,
  approved_budget_inr NUMERIC(14, 2) NOT NULL DEFAULT 0,
  utilized_budget_inr NUMERIC(14, 2) NOT NULL DEFAULT 0,
  remarks TEXT,
  source_inquiry_id INT,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT single_donor_when_allocated CHECK (
    (availability_status = 'AVAILABLE' AND donor_id IS NULL)
    OR (availability_status <> 'AVAILABLE')
  )
);

CREATE INDEX IF NOT EXISTS idx_projects_vertical ON projects(vertical_id);
CREATE INDEX IF NOT EXISTS idx_projects_donor ON projects(donor_id);
CREATE INDEX IF NOT EXISTS idx_projects_avail ON projects(availability_status);
CREATE INDEX IF NOT EXISTS idx_projects_rag ON projects(rag_status);

CREATE TABLE IF NOT EXISTS project_line_items (
  id SERIAL PRIMARY KEY,
  project_id INT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  sort_order INT NOT NULL DEFAULT 0,
  title TEXT NOT NULL,
  start_date DATE,
  end_date DATE,
  execution_status TEXT NOT NULL DEFAULT 'Not Started'
    CHECK (execution_status IN ('Not Started', 'In Progress', 'Completed')),
  computed_alert TEXT,
  status_notes TEXT,
  budget_inr NUMERIC(14, 2) NOT NULL DEFAULT 0,
  milestones JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_line_items_project ON project_line_items(project_id);

CREATE TABLE IF NOT EXISTS donor_inquiries (
  id SERIAL PRIMARY KEY,
  inquiry_code TEXT UNIQUE NOT NULL,
  donor_id INT NOT NULL REFERENCES donors(id) ON DELETE RESTRICT,
  vertical_id INT NOT NULL REFERENCES verticals(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  donor_channel TEXT NOT NULL DEFAULT 'Email',
  donor_contact_summary TEXT NOT NULL,
  preferred_location TEXT,
  target_beneficiaries INT NOT NULL DEFAULT 0,
  indicative_budget_inr NUMERIC(14, 2) NOT NULL DEFAULT 0,
  expected_start_date DATE,
  expected_duration TEXT,
  status TEXT NOT NULL DEFAULT 'SUBMITTED_TO_OPS'
    CHECK (status IN (
      'SUBMITTED_TO_OPS',
      'OPS_REVIEWING',
      'QUOTATION_SHARED',
      'DONOR_APPROVED',
      'CONVERTED_TO_PROJECT',
      'DECLINED'
    )),
  linked_project_id INT REFERENCES projects(id) ON DELETE SET NULL,
  created_by_id TEXT,
  created_by_name TEXT NOT NULL,
  assigned_ops_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS quotations (
  id SERIAL PRIMARY KEY,
  quotation_code TEXT UNIQUE NOT NULL,
  inquiry_id INT NOT NULL REFERENCES donor_inquiries(id) ON DELETE CASCADE,
  project_id INT REFERENCES projects(id) ON DELETE SET NULL,
  version INT NOT NULL DEFAULT 1,
  title TEXT NOT NULL,
  proposed_location TEXT,
  proposed_district TEXT,
  proposed_state TEXT,
  estimated_beneficiaries INT NOT NULL DEFAULT 0,
  total_amount_inr NUMERIC(14, 2) NOT NULL DEFAULT 0,
  line_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  ground_notes TEXT,
  status TEXT NOT NULL DEFAULT 'SUBMITTED_TO_PARTNERSHIP'
    CHECK (status IN (
      'DRAFT',
      'SUBMITTED_TO_PARTNERSHIP',
      'REVISION_REQUESTED',
      'APPROVED_BY_DONOR'
    )),
  submitted_by_id TEXT,
  submitted_by_name TEXT NOT NULL,
  reviewed_by_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS attachments (
  id SERIAL PRIMARY KEY,
  entity_type TEXT NOT NULL,
  entity_id INT NOT NULL,
  file_name TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes INT NOT NULL DEFAULT 0,
  blob_key TEXT NOT NULL,
  blob_url TEXT NOT NULL,
  uploaded_by_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_attachments_entity ON attachments(entity_type, entity_id);

CREATE TABLE IF NOT EXISTS activity_logs (
  id SERIAL PRIMARY KEY,
  entity_type TEXT NOT NULL,
  entity_id INT,
  actor_id TEXT,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  message TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_entity ON activity_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_logs(created_at DESC);
