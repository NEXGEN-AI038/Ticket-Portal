/*
# Enable pgcrypto extension

The pgcrypto extension provides the crypt() and gen_salt() functions
needed for password hashing when creating demo auth users.
*/
CREATE EXTENSION IF NOT EXISTS pgcrypto;
