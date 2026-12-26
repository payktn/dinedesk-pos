-- 04_dinedesk_app_user.sql
-- the least-privilege MySQL account the app connects as. Run as root.
-- Criterion 5 (Database Security): the app never connects as root, and this password lives only in .env.

CREATE USER IF NOT EXISTS 'dinedesk_app'@'localhost' IDENTIFIED BY 'CHANGE_ME_password';

-- Only data access + EXECUTE, which the app needs
-- to CALL sp_checkout and sp_sales_summary. No DROP, ALTER, CREATE or GRANT.
GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE ON dinedesk.* TO 'dinedesk_app'@'localhost';

SHOW GRANTS FOR 'dinedesk_app'@'localhost';
