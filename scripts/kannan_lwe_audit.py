#!/usr/bin/env python3
"""Reproducible toy LWE/Kannan-embedding audit.

This is an educational attack harness, not a PQC implementation or security proof.
The default seed is a public test vector. For a real audit, provide a fresh random
32-byte seed with --seed-hex and preserve it in the audit record.

The embedding uses rows of the form:
    [q I_m       0       0]
    [A^T         I_n     0]
    [b^T         0       M]
A planted vector [k, s, -1] maps to [qk + A s - b, s, -M], i.e. [-e + qk, s, -M].
Recovery is counted only when a reduced basis row has the required embedding
coordinate, the exact planted secret, and a centered residual matching the error.
"""

from __future__ import annotations

import argparse
import hashlib
import hmac
import json
import math
import secrets
import sys
import time
from dataclasses import dataclass
from typing import Iterable

try:
    from fpylll import IntegerMatrix, LLL
except ImportError as exc:  # pragma: no cover - exercised in deployment environments
    raise SystemExit("Missing dependency: install fpylll (and its platform prerequisites).") from exc

DEFAULT_SEED = bytes.fromhex("00112233445566778899aabbccddeeff" "102132435465768798a9bacbdcedfe0f")
DEFAULT_SALT = b"AxiSovereign-LWE-Audit-v1"
DEFAULT_INFO = b"balanced-phi-source-toy-audit"


@dataclass(frozen=True)
class AuditConfig:
    n: int = 64
    m: int = 128
    q: int = 3329
    embedding_scale: int = 1
    seed: bytes = DEFAULT_SEED


def hkdf_extract(salt: bytes, ikm: bytes) -> bytes:
    """RFC 5869 HKDF-Extract using HMAC-SHA-256."""
    return hmac.new(salt or bytes(32), ikm, hashlib.sha256).digest()


def hkdf_expand(prk: bytes, info: bytes, length: int) -> bytes:
    """RFC 5869 HKDF-Expand using chained T(i) blocks."""
    if length < 0 or length > 255 * hashlib.sha256().digest_size:
        raise ValueError("HKDF output length is outside RFC 5869 bounds")
    output = bytearray()
    previous = b""
    for counter in range(1, math.ceil(length / 32) + 1):
        previous = hmac.new(prk, previous + info + bytes([counter]), hashlib.sha256).digest()
        output.extend(previous)
    return bytes(output[:length])


def hkdf(seed: bytes, *, label: bytes, length: int, salt: bytes = DEFAULT_SALT) -> bytes:
    prk = hkdf_extract(salt, seed)
    return hkdf_expand(prk, DEFAULT_INFO + b"/" + label, length)


def stream(seed: bytes, label: str, length: int) -> bytes:
    """Domain-separated HKDF stream; deterministic for a supplied seed."""
    return hkdf(seed, label=label.encode("ascii"), length=length)


def uniform_mod_q(seed: bytes, label: str, count: int, q: int) -> list[int]:
    """Uniformly sample [0,q) using rejection sampling over 16-bit words."""
    if not 0 < q <= 65536:
        raise ValueError("this harness expects 1 <= q <= 65536")
    limit = (1 << 16) // q * q
    values: list[int] = []
    block_index = 0
    while len(values) < count:
        block = stream(seed, f"{label}/block/{block_index}", 32)
        block_index += 1
        for offset in range(0, len(block) - 1, 2):
            word = int.from_bytes(block[offset : offset + 2], "big")
            if word < limit:
                values.append(word % q)
                if len(values) == count:
                    return values
    return values


def centered_binomial(seed: bytes, label: str, count: int) -> list[int]:
    """Toy centered-binomial-style distribution {-1,0,+1} from uniform 2-bit chunks."""
    raw = stream(seed, label, math.ceil(count / 4))
    mapping = (-1, 0, 0, 1)
    return [mapping[(raw[index // 4] >> (2 * (index % 4))) & 0b11] for index in range(count)]


def build_instance(config: AuditConfig) -> tuple[list[list[int]], list[int], list[int], list[int]]:
    flat_a = uniform_mod_q(config.seed, "matrix-A", config.m * config.n, config.q)
    matrix = [flat_a[row * config.n : (row + 1) * config.n] for row in range(config.m)]
    secret = centered_binomial(config.seed, "secret", config.n)
    error = centered_binomial(config.seed, "error", config.m)
    b = [(sum(matrix[row][col] * secret[col] for col in range(config.n)) + error[row]) % config.q for row in range(config.m)]
    return matrix, b, secret, error


def centered_residue(value: int, q: int) -> int:
    residue = value % q
    return residue - q if residue > q // 2 else residue


def construct_kannan_embedding(matrix: list[list[int]], b: list[int], q: int, scale: int) -> IntegerMatrix:
    m = len(matrix)
    n = len(matrix[0])
    dimension = m + n + 1
    basis = IntegerMatrix(dimension, dimension)

    # q * I_m
    for row in range(m):
        basis[row, row] = q

    # [A^T | I_n | 0]
    for row in range(n):
        for col in range(m):
            basis[m + row, col] = matrix[col][row]
        basis[m + row, m + row] = 1

    # [b^T | 0 | M]
    for col in range(m):
        basis[dimension - 1, col] = b[col]
    basis[dimension - 1, dimension - 1] = scale
    return basis


def row_values(basis: IntegerMatrix, row: int, dimension: int) -> list[int]:
    return [int(basis[row, col]) for col in range(dimension)]


def recover_secret(
    reduced: IntegerMatrix,
    matrix: list[list[int]],
    b: list[int],
    planted_secret: list[int],
    q: int,
    scale: int,
) -> dict:
    m = len(matrix)
    n = len(matrix[0])
    dimension = m + n + 1
    candidates = []
    for row in range(dimension):
        vector = row_values(reduced, row, dimension)
        for sign in (1, -1):
            normalized = [sign * value for value in vector]
            if normalized[-1] != -scale:
                continue
            candidate = normalized[m : m + n]
            residual = [centered_residue(sum(matrix[i][j] * candidate[j] for j in range(n)) - b[i], q) for i in range(m)]
            exact_secret = candidate == planted_secret
            bounded_error = all(abs(value) <= 1 for value in residual)
            candidates.append({
                "basis_row": row,
                "candidate_secret": candidate,
                "exact_secret_recovery": exact_secret,
                "bounded_centered_residual": bounded_error,
                "residual_max_abs": max(abs(value) for value in residual),
                "vector_norm": math.sqrt(sum(value * value for value in normalized)),
            })
            if exact_secret and bounded_error:
                return {"recovered": True, "candidates_checked": candidates}
    return {"recovered": False, "candidates_checked": candidates}


def run(config: AuditConfig, reveal_secret: bool = False) -> dict:
    matrix, b, secret, error = build_instance(config)
    basis = construct_kannan_embedding(matrix, b, config.q, config.embedding_scale)
    started = time.perf_counter()
    LLL.reduction(basis)
    elapsed = time.perf_counter() - started
    recovery = recover_secret(basis, matrix, b, secret, config.q, config.embedding_scale)
    result = {
        "audit": "toy-lwe-kannan-embedding-v1",
        "parameters": {"n": config.n, "m": config.m, "q": config.q, "embedding_scale": config.embedding_scale},
        "hkdf": {"hash": "SHA-256", "rfc": "5869", "salt_label": DEFAULT_SALT.decode("ascii"), "domain_separation": True},
        "seed": {"bytes": len(config.seed), "sha256": hashlib.sha256(config.seed).hexdigest(), "public_test_vector": config.seed == DEFAULT_SEED},
        "distribution": {"name": "mapped centered-binomial-style", "support": [-1, 0, 1], "secret_max_abs": max(map(abs, secret)), "error_max_abs": max(map(abs, error))},
        "embedding_dimension": config.m + config.n + 1,
        "lll_seconds": elapsed,
        "recovery": {"recovered": recovery["recovered"], "candidate_count": len(recovery["candidates_checked"])},
        "claims": {"pqc_security": False, "csprng_proof": False, "physical_validation": False, "result_scope": "single toy instance and single LLL reduction"},
    }
    if reveal_secret:
        result["secret_for_test_only"] = secret
    return result


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--n", type=int, default=64)
    parser.add_argument("--m", type=int, default=128)
    parser.add_argument("--q", type=int, default=3329)
    parser.add_argument("--embedding-scale", type=int, default=1)
    parser.add_argument("--seed-hex", help="32-byte hex seed; omitted means the public reproducible test vector")
    parser.add_argument("--random-seed", action="store_true", help="generate a fresh 32-byte seed and print only its fingerprint")
    parser.add_argument("--reveal-secret", action="store_true", help="include the planted test secret in JSON; disabled by default")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    if args.random_seed and args.seed_hex:
        raise SystemExit("choose only one of --random-seed or --seed-hex")
    if args.random_seed:
        seed = secrets.token_bytes(32)
    elif args.seed_hex:
        try:
            seed = bytes.fromhex(args.seed_hex)
        except ValueError as exc:
            raise SystemExit("--seed-hex must be hexadecimal") from exc
        if len(seed) != 32:
            raise SystemExit("--seed-hex must contain exactly 32 bytes")
    else:
        seed = DEFAULT_SEED
    if args.n <= 0 or args.m <= 0 or args.q <= 1 or args.embedding_scale <= 0:
        raise SystemExit("n, m, q, and embedding scale must be positive")
    print(json.dumps(run(AuditConfig(args.n, args.m, args.q, args.embedding_scale, seed), args.reveal_secret), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
