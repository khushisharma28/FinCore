"""Bounded, deterministic ingestion of synthetic documents for experiments.

This module does not expose records through an API and uses no external model.
Storage is process-local; persistency and authorization enforcement by callers remain required.
"""
from dataclasses import dataclass
from hashlib import sha256
from typing import Iterable
import math
import re

TOKEN = re.compile(r'[a-z0-9]+')

@dataclass(frozen=True)
class Source:
    tenant_id: str
    source_id: str
    text: str
    roles: tuple[str, ...]

@dataclass(frozen=True)
class Chunk:
    tenant_id: str
    source_id: str
    version: str
    index: int
    text: str
    roles: tuple[str, ...]

class Index:
    def __init__(self):
        self._records: dict[tuple[str, str], list[Chunk]] = {}

    def ingest(self, source: Source, size: int = 100, overlap: int = 20) -> int:
        if (not isinstance(source, Source) or not source.tenant_id or not source.source_id
            or not isinstance(source.text, str) or len(source.text) > 100_000
            or not source.roles or any(not isinstance(r, str) or not r.strip() for r in source.roles)
            or type(size) is not int or type(overlap) is not int or not 1 <= size <= 1000 or not 0 <= overlap < size):
            raise ValueError('Invalid source or chunk settings')
        words = source.text.split()
        if not words:
            raise ValueError('Source is empty')
        normalized = ' '.join(words)
        version = sha256(normalized.encode()).hexdigest()
        chunks = []
        for start in range(0, len(words), size - overlap):
            text = ' '.join(words[start:start + size])
            chunks.append(Chunk(source.tenant_id, source.source_id, version, len(chunks), text, tuple(source.roles)))
            if start + size >= len(words):
                break
        self._records[(source.tenant_id, source.source_id)] = chunks
        return len(chunks)

    def delete(self, tenant_id: str, source_id: str) -> None:
        self._records.pop((tenant_id, source_id), None)

    def search(self, tenant_id: str, role: str, query: str, limit: int = 5) -> list[Chunk]:
        if not tenant_id or not role or not isinstance(query, str) or len(query) > 1000 or type(limit) is not int or not 1 <= limit <= 25:
            raise ValueError('Invalid query')
        terms = set(TOKEN.findall(query.lower()))
        if not terms:
            return []
        scored = []
        for (tenant, _), chunks in self._records.items():
            if tenant != tenant_id:
                continue
            for chunk in chunks:
                if role not in chunk.roles:
                    continue
                score = len(terms.intersection(TOKEN.findall(chunk.text.lower())))
                if score:
                    scored.append((score, chunk))
        scored.sort(key=lambda item: (-item[0], item[1].source_id, item[1].index))
        return [chunk for _, chunk in scored[:limit]]
