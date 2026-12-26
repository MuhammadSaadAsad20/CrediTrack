-- Money is whole rupees in BIGINT, dates are calendar days in Pakistan.

CREATE TABLE borrowers (
  id          BIGSERIAL PRIMARY KEY,
  phone       TEXT NOT NULL UNIQUE CHECK (phone ~ '^3[0-9]{9}$'),
  cnic_mac    BYTEA NOT NULL,                       -- keyed hash; the CNIC itself is never stored
  name        TEXT,
  lang        TEXT NOT NULL DEFAULT 'en' CHECK (lang IN ('en', 'ur')),
  pin_hash    TEXT,
  push_token  TEXT,
  blocked     BOOLEAN NOT NULL DEFAULT FALSE,
  demo        BOOLEAN NOT NULL DEFAULT FALSE,
  consent_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE otp_codes (
  phone        TEXT PRIMARY KEY,
  cnic_mac     BYTEA NOT NULL,
  code_mac     BYTEA NOT NULL,
  tries        INT NOT NULL DEFAULT 0,
  expires_at   TIMESTAMPTZ NOT NULL,
  sent_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  hour_start   TIMESTAMPTZ NOT NULL DEFAULT now(),
  hour_count   INT NOT NULL DEFAULT 1
);

CREATE TABLE sessions (
  id           UUID PRIMARY KEY,
  borrower_id  BIGINT NOT NULL REFERENCES borrowers ON DELETE CASCADE,
  pin_tries    INT NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_used    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ON sessions (borrower_id);

-- One row per Credit Report uploaded, or per Official Score typed in.
CREATE TABLE scores (
  id           BIGSERIAL PRIMARY KEY,
  borrower_id  BIGINT NOT NULL REFERENCES borrowers ON DELETE CASCADE,
  day          DATE NOT NULL,
  bureau       TEXT NOT NULL,
  score        INT NOT NULL CHECK (score >= 0 AND score <= score_max),
  score_max    INT NOT NULL CHECK (score_max BETWEEN 1 AND 1000),
  from_report  BOOLEAN NOT NULL,
  UNIQUE (borrower_id, day, bureau)
);

CREATE TABLE loans (
  id           BIGSERIAL PRIMARY KEY,
  borrower_id  BIGINT NOT NULL REFERENCES borrowers ON DELETE CASCADE,
  lender       TEXT NOT NULL CHECK (length(lender) BETWEEN 1 AND 60),
  source       TEXT NOT NULL CHECK (source IN ('report', 'self')),
  kind         TEXT NOT NULL CHECK (kind IN ('app', 'bnpl')),
  borrowed     BIGINT NOT NULL CHECK (borrowed > 0),
  taken        DATE NOT NULL
);
CREATE INDEX ON loans (borrower_id);

CREATE TABLE repayments (
  id        BIGSERIAL PRIMARY KEY,
  loan_id   BIGINT NOT NULL REFERENCES loans ON DELETE CASCADE,
  due       DATE NOT NULL,
  amount    BIGINT NOT NULL CHECK (amount > 0),
  paid_on   DATE
);
CREATE INDEX ON repayments (loan_id);
CREATE INDEX ON repayments (due) WHERE paid_on IS NULL;

CREATE TABLE lenders (
  id           BIGSERIAL PRIMARY KEY,
  app          TEXT NOT NULL,
  company      TEXT NOT NULL DEFAULT '',
  category     TEXT NOT NULL DEFAULT 'Nano loans',
  status       TEXT NOT NULL CHECK (status IN ('approved', 'not_approved', 'removed', 'under_review')),
  permissions  TEXT[] NOT NULL DEFAULT '{}' CHECK (permissions <@ ARRAY['contacts', 'photos', 'sms']),
  demo         BOOLEAN NOT NULL DEFAULT FALSE,
  updated      DATE NOT NULL
);
CREATE UNIQUE INDEX ON lenders (lower(regexp_replace(app, '[^A-Za-z0-9]', '', 'g')));

CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);

-- At most one row per Borrower, name and day, so typing does not inflate the counts.
CREATE TABLE lender_checks (
  borrower_id  BIGINT NOT NULL REFERENCES borrowers ON DELETE CASCADE,
  name_key     TEXT NOT NULL,
  name         TEXT NOT NULL,
  day          DATE NOT NULL,
  approved     BOOLEAN NOT NULL,
  PRIMARY KEY (borrower_id, name_key, day)
);

-- Everything sent, or that could not be sent. Keyed by what it is about, so nothing goes out twice in a day.
CREATE TABLE reminders (
  id           BIGSERIAL PRIMARY KEY,
  borrower_id  BIGINT NOT NULL REFERENCES borrowers ON DELETE CASCADE,
  kind         TEXT NOT NULL CHECK (kind IN ('due', 'report', 'health')),
  lender       TEXT NOT NULL DEFAULT '',
  due          DATE NOT NULL,
  day          DATE NOT NULL,
  status       TEXT NOT NULL CHECK (status IN ('sending', 'sent', 'failed', 'no_device')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (borrower_id, kind, lender, due, day)
);
CREATE INDEX ON reminders (day);

-- One Credit Health and Missed-payment Risk per Borrower per day, for the admin panel.
CREATE TABLE snapshots (
  borrower_id  BIGINT NOT NULL REFERENCES borrowers ON DELETE CASCADE,
  day          DATE NOT NULL,
  health       INT NOT NULL,
  risk         INT,
  overdue      BIGINT NOT NULL,
  debt_cycle   BOOLEAN NOT NULL,
  PRIMARY KEY (borrower_id, day)
);

CREATE TABLE admins (id BIGSERIAL PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL);
