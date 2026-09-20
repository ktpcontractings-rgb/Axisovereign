"""Dynamic Root v1.0

A compact, reproducible implementation of the framework visible in the
provided screenshots.  The core construction is

    W(n) = (S(n) - E(n)) mod 10

The framework is exploratory code, not a proof that its diagnostics establish
new mathematics.  The source and extension functions are deterministic unless
an explicit seed is supplied.

Dependencies:
    numpy
    scipy
"""

from __future__ import annotations

import argparse
import json
from dataclasses import dataclass
from typing import Callable, Dict, Iterable, Tuple

import numpy as np
from scipy.cluster.hierarchy import linkage
from scipy.spatial.distance import pdist, squareform
from scipy.stats import chi2_contingency


Array = np.ndarray


@dataclass
class DynamicRoot:
    """Generate and measure digit-valued Dynamic Root sequences."""

    n: int = 10_000
    seed: int = 0

    def __post_init__(self) -> None:
        if self.n < 2:
            raise ValueError("n must be at least 2")
        self.rng = np.random.default_rng(self.seed)

    # ------------------------------------------------------------------
    # Five deterministic base phyla/source generators.
    # ------------------------------------------------------------------
    def _sin_source(self, n: int | None = None) -> Array:
        n = n or self.n
        return np.floor(10 * np.abs(np.sin(np.arange(n)))).astype(np.int64) % 10

    def _tan_source(self, n: int | None = None) -> Array:
        n = n or self.n
        # tan has poles, so reducing the angle modulo pi keeps the result
        # finite while preserving the intended oscillatory source.
        angles = np.arange(n, dtype=float)
        values = np.tan(angles)
        values = np.nan_to_num(values, nan=0.0, posinf=0.0, neginf=0.0)
        return (np.floor(10 * np.abs(values)).astype(np.int64)) % 10

    def _phi_source(self, n: int | None = None) -> Array:
        n = n or self.n
        phi = 1.6180339889
        return (
            np.floor(10 * np.cumsum(np.power(1 / phi, np.arange(n))))
            .astype(np.int64)
            % 10
        )

    def _powered_source(self, n: int | None = None) -> Array:
        n = n or self.n
        # Screenshot notation: cumulative ones as a simple F_n proxy,
        # followed by a cubic power and reduction modulo 10.
        fib_approx = np.cumsum(np.ones(n, dtype=np.int64))
        return (np.power(fib_approx, 3, dtype=np.int64)) % 10

    def _prime_source(self, n: int | None = None) -> Array:
        """A fifth base source using the indicator of prime-indexed positions."""
        n = n or self.n
        is_prime = np.ones(n, dtype=bool)
        is_prime[:2] = False
        for p in range(2, int(np.sqrt(n - 1)) + 1):
            if is_prime[p]:
                is_prime[p * p : n : p] = False
        return (np.arange(n, dtype=np.int64) * is_prime.astype(np.int64)) % 10

    def base_sources(self, n: int | None = None) -> Dict[str, Array]:
        return {
            "sin": self._sin_source(n),
            "tan": self._tan_source(n),
            "phi": self._phi_source(n),
            "powered": self._powered_source(n),
            "prime": self._prime_source(n),
        }

    # ------------------------------------------------------------------
    # Core weave and five audit-inspired extensions.
    # ------------------------------------------------------------------
    def _weave_base(self, s: Array, e: Array) -> Array:
        s = np.asarray(s, dtype=np.int64)
        e = np.asarray(e, dtype=np.int64)
        if s.shape != e.shape:
            raise ValueError("S and E must have the same shape")
        return (s - e) % 10

    def _phi_mult(self, w: Array, multiplier: float = 1.6180339889) -> Array:
        return np.floor((np.asarray(w) * multiplier) % 10).astype(np.int64)

    def _bitflip(self, w: Array, bit: int = 1) -> Array:
        values = np.asarray(w, dtype=np.int64) % 10
        return np.bitwise_xor(values, bit).astype(np.int64) % 10

    def _e_growth(self, w: Array, rate: float = 0.01) -> Array:
        values = np.asarray(w, dtype=float)
        growth = np.exp(rate * np.arange(values.size))
        return np.floor(values * growth).astype(np.int64) % 10

    def _loop_mod(self, w: Array, modulus: int = 7) -> Array:
        values = np.asarray(w, dtype=np.int64)
        return (values + np.arange(values.size, dtype=np.int64)) % modulus % 10

    def _void_abs(self, w: Array) -> Array:
        values = np.asarray(w, dtype=np.int64)
        return np.abs(values - np.roll(values, 1)) % 10

    def extensions(self) -> Dict[str, Callable[[Array], Array]]:
        return {
            "phi_mult": self._phi_mult,
            "bitflip": self._bitflip,
            "e_growth": self._e_growth,
            "loop_mod": self._loop_mod,
            "void_abs": self._void_abs,
        }

    def generate(self, source: str = "sin", extension: str = "void_abs") -> Array:
        sources = self.base_sources()
        if source not in sources:
            raise KeyError(f"unknown source {source!r}; choose from {sorted(sources)}")
        if extension not in self.extensions():
            raise KeyError(
                f"unknown extension {extension!r}; choose from {sorted(self.extensions())}"
            )
        s = sources[source]
        # E is the selected extension's transform of the source.  The base
        # weave is then applied exactly as W=(S-E) mod 10.
        e = self.extensions()[extension](s)
        return self._weave_base(s, e)

    # ------------------------------------------------------------------
    # Metrics shown in the screenshots.
    # ------------------------------------------------------------------
    @staticmethod
    def prime_density(w: Array) -> float:
        """Percentage of values in the digit set {1, 3, 5, 7}."""
        values = np.asarray(w)
        return float(np.mean(np.isin(values, [1, 3, 5, 7])) * 100.0)

    @staticmethod
    def shannon_entropy(w: Array) -> float:
        """Shannon entropy in bits, also called EPC in the notes."""
        values = np.asarray(w, dtype=np.int64) % 10
        counts = np.bincount(values, minlength=10).astype(float)
        probabilities = counts[counts > 0] / values.size
        return float(-np.sum(probabilities * np.log2(probabilities)))

    @staticmethod
    def lz_proxy(w: Array) -> float:
        """A normalized Lempel-Ziv-style novelty proxy.

        This is intentionally a lightweight proxy, not a replacement for a
        formal Lempel-Ziv complexity estimator.
        """
        values = np.asarray(w, dtype=np.int64) % 10
        seen: set[Tuple[int, ...]] = set()
        phrases = 0
        i = 0
        while i < values.size:
            length = 1
            while i + length <= values.size and tuple(values[i : i + length]) in seen:
                length += 1
            phrase = tuple(values[i : min(i + length, values.size)])
            seen.add(phrase)
            phrases += 1
            i += max(1, length)
        return float(phrases / np.log2(max(2, values.size)))

    @staticmethod
    def rqa_proxy(w: Array, sample_size: int = 1_000) -> float:
        """Recurrence-quantification proxy based on pairwise digit distance."""
        values = np.asarray(w, dtype=float)[:sample_size]
        if values.size < 2:
            return 0.0
        distances = squareform(pdist(values[:, None], metric="euclidean"))
        recurrence = distances <= 0.0
        np.fill_diagonal(recurrence, False)
        return float(recurrence.mean())

    @staticmethod
    def tda_proxy(w: Array, sample_size: int = 1_000) -> float:
        """Persistence-height proxy from a one-dimensional point cloud.

        The maximum linkage height is reported as a compact, deterministic
        topological-data-analysis proxy. It is not a persistence diagram.
        """
        values = np.asarray(w, dtype=float)[:sample_size]
        if values.size < 2:
            return 0.0
        heights = linkage(values[:, None], method="single")[:, 2]
        return float(np.max(heights))

    @staticmethod
    def chi_square_pip(w: Array) -> Dict[str, float]:
        """Chi-square test against a uniform ten-digit distribution."""
        values = np.asarray(w, dtype=np.int64) % 10
        observed = np.bincount(values, minlength=10)
        expected = np.full(10, values.size / 10.0)
        statistic = float(np.sum((observed - expected) ** 2 / expected))
        p_value = float(1.0 - __import__("scipy").stats.chi2.cdf(statistic, 9))
        return {"chi2": statistic, "p_value": p_value}

    def metrics(self, w: Array) -> Dict[str, float | Dict[str, float]]:
        return {
            "n": int(np.asarray(w).size),
            "prime_density_percent": self.prime_density(w),
            "entropy_bits": self.shannon_entropy(w),
            "lz_proxy": self.lz_proxy(w),
            "rqa_proxy": self.rqa_proxy(w),
            "tda_proxy_persistence_height": self.tda_proxy(w),
            "chi_square_pip": self.chi_square_pip(w),
        }


def main() -> None:
    parser = argparse.ArgumentParser(description="Run the Dynamic Root framework")
    parser.add_argument("--n", type=int, default=10_000)
    parser.add_argument("--seed", type=int, default=0)
    parser.add_argument("--source", default="sin", choices=["sin", "tan", "phi", "powered", "prime"])
    parser.add_argument("--extension", default="void_abs", choices=["phi_mult", "bitflip", "e_growth", "loop_mod", "void_abs"])
    args = parser.parse_args()

    framework = DynamicRoot(n=args.n, seed=args.seed)
    weave = framework.generate(source=args.source, extension=args.extension)
    print(json.dumps(framework.metrics(weave), indent=2))
    print("first_32_digits:", "".join(map(str, weave[:32])))


if __name__ == "__main__":
    main()
