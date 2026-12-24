-- Existing deployments only. Fresh installations use review.sql.
ALTER TABLE reviews ADD COLUMN visual TEXT;
ALTER TABLE reviews ADD COLUMN visual_mode TEXT NOT NULL DEFAULT 'auto';
