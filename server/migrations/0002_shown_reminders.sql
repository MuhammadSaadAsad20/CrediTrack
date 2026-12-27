-- 'shown': the Borrower had CrediTrack open in a browser, which showed the reminder itself.
ALTER TABLE reminders DROP CONSTRAINT reminders_status_check;
ALTER TABLE reminders ADD CONSTRAINT reminders_status_check CHECK (status IN ('sending', 'sent', 'failed', 'no_device', 'shown'));
