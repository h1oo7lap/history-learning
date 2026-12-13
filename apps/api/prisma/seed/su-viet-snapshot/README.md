# Sử Việt — content seed snapshot
Source commit: 398552a72ae5df21d980b0867214e84a67d196b4.
49 tables, 11987 rows. 12513 non-null Prisma FK references checked offline, zero missing.
This is a PostgreSQL SQL data seed for the existing Prisma schema, not the legacy prisma db seed entrypoint.
Use only a dedicated database named history_learning_seed_*. Apply the matching repository migrations first. Do not run the legacy seed before this seed.
Run Run-MAIN-SEED.ps1 twice. First run imports atomically; second run verifies exact equality and makes no content writes. Any nonempty differing content aborts. No user records imported. No triggers disabled. Revision roots and campaign releases inserted as DRAFT, children inserted, then original statuses restored in same transaction. Current revision pointers restored last.
Embeddings excluded; reindex separately. No actual PostgreSQL execution in author environment. Review free-text metadata and media rights before sharing. Do not commit logs or secrets.
