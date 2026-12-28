-- SQLite / MySQL / TiDB. Run once after all API instances have been updated.
-- Back up both tables first. These statements permanently remove plan history.
DROP TABLE IF EXISTS user_subscriptions;
DROP TABLE IF EXISTS subscriptions;
