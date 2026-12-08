# Experimental document indexing

`pipeline.py` implements a process-local, deterministic token-overlap index for synthetic source documents. Ingestion normalizes whitespace, chunks text with configurable overlap, hashes normalized content, and replaces prior chunks for the same tenant/source. Search filters by supplied tenant and role, ranks token overlap deterministically, and deletion or re-ingestion removes stale chunks. Tests cover isolation, retries, replacement, deletion, invalid input, and chunking.

This is a local experimental component, not an authenticated or persistent retrieval system. The caller must establish and enforce identity and roles: user-supplied tenant or role values alone are not authorization. It does not implement embeddings, vector similarity, a model provider, persisted retention, an integration with application data, or an exposed API. Do not use it for sensitive or real financial data. These remain outstanding project requirements.
