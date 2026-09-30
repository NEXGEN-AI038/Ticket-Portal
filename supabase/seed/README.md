# Demo data (development only)

These files create fake companies, users (password `demo1234`) and tickets.
**Never run them on a production database.**

Run in the Supabase SQL Editor of a *development* project, after all migrations:
1. `1_enable_pgcrypto.sql`
2. `2_demo_data.sql`
