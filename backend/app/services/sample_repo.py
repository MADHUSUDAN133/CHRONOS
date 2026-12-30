from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from git import Repo, Actor

from app.config import settings


def _commit_with_date(repo: Repo, message: str, author_name: str, author_email: str, dt: datetime, files: dict[str, str], tag: str | None = None) -> str:
    root = Path(repo.working_tree_dir)  # type: ignore[arg-type]
    for rel_path, content in files.items():
        full = root / rel_path
        full.parent.mkdir(parents=True, exist_ok=True)
        full.write_text(content, encoding="utf-8")
        repo.index.add([rel_path])
    actor = Actor(author_name, author_email)
    date_str = dt.strftime("%Y-%m-%d %H:%M:%S +0000")
    os.environ["GIT_AUTHOR_DATE"] = date_str
    os.environ["GIT_COMMITTER_DATE"] = date_str
    try:
        commit = repo.index.commit(message, author=actor, committer=actor, author_date=dt, commit_date=dt)
        if tag:
            repo.create_tag(tag, ref=commit, message=f"Release {tag}")
        return commit.hexsha
    finally:
        os.environ.pop("GIT_AUTHOR_DATE", None)
        os.environ.pop("GIT_COMMITTER_DATE", None)


def ensure_sample_repository() -> Path:
    """
    Create a REAL local multi-commit Git repository (`chronos-payments-demo`) for immediate
    evidence-grounded archaeology, decision extraction, invariant discovery, and counterfactual diffs.
    Clearly marked as a sample repository in metadata.
    """
    repo_dir = settings.sample_repo_dir
    if (repo_dir / ".git").exists():
        return repo_dir

    repo_dir.mkdir(parents=True, exist_ok=True)
    repo = Repo.init(repo_dir, initial_branch="main")
    repo.config_writer().set_value("user", "name", "CHRONOS Sample Generator").release()
    repo.config_writer().set_value("user", "email", "chronos-demo@local.invalid").release()

    base_dt = datetime(2025, 1, 14, 9, 30, tzinfo=timezone.utc)

    # Commit 1: Initial payment service
    _commit_with_date(
        repo,
        "feat: initialize payment processing service and unit tests\n\nBootstrap core charge flow and pytest harness.",
        "Maya Lin",
        "maya@example.org",
        base_dt,
        {
            "README.md": """# chronos-payments-demo

Sample Python payment service maintained as a **local demonstration repository** for CHRONOS.

## Architecture Notes
- `payment_service.py`: Payment charging, retry policy, and idempotency enforcement.
- `ledger_service.py`: Double-entry ledger posting synchronized with completed charges.
- `cache_service.py`: In-memory TTL cache for merchant gateway configurations.
- `config.py`: Runtime retry and timeout configuration.
""",
            "requirements.txt": "pytest>=8.0.0\nrequests==2.25.0\n",
            "config.py": """MAX_RETRIES = 3
RETRY_BACKOFF_SECONDS = 0.05
GATEWAY_TIMEOUT_SECONDS = 5.0
CACHE_TTL_SECONDS = 120
ENABLE_LEDGER_SYNC = True
""",
            "payment_service.py": """from dataclasses import dataclass
from typing import Callable, Dict, Optional

@dataclass
class PaymentResult:
    ok: bool
    transaction_id: Optional[str]
    attempts: int
    error: Optional[str] = None


def charge_card(
    amount_cents: int,
    currency: str,
    gateway_fn: Callable[[int, str], str],
) -> PaymentResult:
    if amount_cents <= 0:
        return PaymentResult(ok=False, transaction_id=None, attempts=0, error="invalid_amount")
    tx_id = gateway_fn(amount_cents, currency)
    return PaymentResult(ok=True, transaction_id=tx_id, attempts=1)
""",
            "ledger_service.py": """from typing import Dict, List

_LEDGER: List[Dict[str, object]] = []


def record_entry(transaction_id: str, amount_cents: int, currency: str) -> Dict[str, object]:
    entry = {
        "transaction_id": transaction_id,
        "amount_cents": amount_cents,
        "currency": currency,
        "status": "posted",
    }
    _LEDGER.append(entry)
    return entry


def list_entries() -> List[Dict[str, object]]:
    return list(_LEDGER)


def clear_ledger() -> None:
    _LEDGER.clear()
""",
            "tests/test_payment_service.py": """from payment_service import charge_card


def test_charge_card_succeeds():
    res = charge_card(2500, "USD", lambda amt, cur: f"tx_{amt}_{cur}")
    assert res.ok is True
    assert res.transaction_id == "tx_2500_USD"
    assert res.attempts == 1


def test_charge_card_rejects_non_positive():
    res = charge_card(0, "USD", lambda amt, cur: "tx_none")
    assert res.ok is False
    assert res.error == "invalid_amount"
""",
        },
        tag="v0.1.0",
    )

    # Commit 2: Decision — introduce payment retry mechanism
    _commit_with_date(
        repo,
        "feat(payments): introduce retry_payment mechanism for transient gateway errors\n\n"
        "DECISION: Handle transient ConnectionError and TimeoutError failures with bounded exponential backoff.\n"
        "Reason: Incident INC-104 showed 4.2% of mobile charges failed on momentary upstream timeouts.\n"
        "Validity condition: Gateway calls remain non-idempotent only until idempotency keys are enforced.",
        "Devon Patel",
        "devon@example.org",
        base_dt + timedelta(days=9),
        {
            "payment_service.py": """import time
from dataclasses import dataclass
from typing import Callable, Optional
from config import MAX_RETRIES, RETRY_BACKOFF_SECONDS

TRANSIENT_ERRORS = (ConnectionError, TimeoutError)


@dataclass
class PaymentResult:
    ok: bool
    transaction_id: Optional[str]
    attempts: int
    error: Optional[str] = None


def retry_payment(
    operation: Callable[[], str],
    max_retries: int = MAX_RETRIES,
    backoff_seconds: float = RETRY_BACKOFF_SECONDS,
) -> tuple[str, int]:
    \"\"\"Retry transient gateway failures using bounded exponential backoff.\"\"\"
    last_error: Optional[Exception] = None
    for attempt in range(1, max_retries + 2):
        try:
            return operation(), attempt
        except TRANSIENT_ERRORS as exc:
            last_error = exc
            if attempt <= max_retries:
                time.sleep(backoff_seconds * (2 ** (attempt - 1)))
    raise last_error if last_error else RuntimeError("retry_exhausted")


def charge_card(
    amount_cents: int,
    currency: str,
    gateway_fn: Callable[[int, str], str],
) -> PaymentResult:
    if amount_cents <= 0:
        return PaymentResult(ok=False, transaction_id=None, attempts=0, error="invalid_amount")
    try:
        tx_id, attempts = retry_payment(lambda: gateway_fn(amount_cents, currency))
        return PaymentResult(ok=True, transaction_id=tx_id, attempts=attempts)
    except TRANSIENT_ERRORS as exc:
        return PaymentResult(ok=False, transaction_id=None, attempts=MAX_RETRIES + 1, error=str(exc))
""",
            "tests/test_payment_service.py": """from payment_service import charge_card, retry_payment


def test_charge_card_succeeds():
    res = charge_card(2500, "USD", lambda amt, cur: f"tx_{amt}_{cur}")
    assert res.ok is True
    assert res.transaction_id == "tx_2500_USD"
    assert res.attempts == 1


def test_charge_card_rejects_non_positive():
    res = charge_card(0, "USD", lambda amt, cur: "tx_none")
    assert res.ok is False
    assert res.error == "invalid_amount"


def test_retry_payment_recovers_from_transient_timeout():
    calls = {"n": 0}

    def flaky_gateway(amt, cur):
        calls["n"] += 1
        if calls["n"] < 3:
            raise TimeoutError("gateway_timeout")
        return f"tx_recovered_{amt}"

    res = charge_card(5000, "USD", flaky_gateway)
    assert res.ok is True
    assert res.attempts == 3
    assert res.transaction_id == "tx_recovered_5000"
""",
        },
        tag="v0.2.0",
    )

    # Commit 3: Introduce merchant config caching
    _commit_with_date(
        repo,
        "feat(cache): add TTL cache for merchant gateway configuration\n\n"
        "DECISION: Cache merchant configuration lookups in memory to reduce upstream read latency.\n"
        "Validity condition: Single-instance deployment; distributed invalidation required if scaled horizontally.",
        "Maya Lin",
        "maya@example.org",
        base_dt + timedelta(days=18),
        {
            "cache_service.py": """import time
from typing import Any, Callable, Dict, Tuple
from config import CACHE_TTL_SECONDS

_CACHE: Dict[str, Tuple[float, Any]] = {}


def get_or_load(key: str, loader: Callable[[], Any], ttl_seconds: int = CACHE_TTL_SECONDS) -> Any:
    now = time.monotonic()
    entry = _CACHE.get(key)
    if entry is not None:
        expires_at, value = entry
        if now < expires_at:
            return value
    value = loader()
    _CACHE[key] = (now + ttl_seconds, value)
    return value


def invalidate_key(key: str) -> None:
    _CACHE.pop(key, None)


def clear_cache() -> None:
    _CACHE.clear()
""",
            "tests/test_cache_service.py": """from cache_service import clear_cache, get_or_load, invalidate_key


def test_cache_avoids_redundant_loads():
    clear_cache()
    calls = {"n": 0}

    def load():
        calls["n"] += 1
        return {"fee_bps": 290}

    assert get_or_load("merchant:1", load)["fee_bps"] == 290
    assert get_or_load("merchant:1", load)["fee_bps"] == 290
    assert calls["n"] == 1
    invalidate_key("merchant:1")
    get_or_load("merchant:1", load)
    assert calls["n"] == 2
""",
        },
    )

    # Commit 4: Sync payment_service and ledger_service (co-change pair #1)
    _commit_with_date(
        repo,
        "feat(payments): pass idempotency_key through charge_card and ledger_service\n\n"
        "Ensure retries do not create duplicate charge entries in the ledger.",
        "Devon Patel",
        "devon@example.org",
        base_dt + timedelta(days=27),
        {
            "payment_service.py": """import time
from dataclasses import dataclass
from typing import Callable, Optional
from config import MAX_RETRIES, RETRY_BACKOFF_SECONDS
from ledger_service import record_entry

TRANSIENT_ERRORS = (ConnectionError, TimeoutError)


@dataclass
class PaymentResult:
    ok: bool
    transaction_id: Optional[str]
    attempts: int
    error: Optional[str] = None
    idempotency_key: Optional[str] = None


def retry_payment(
    operation: Callable[[], str],
    max_retries: int = MAX_RETRIES,
    backoff_seconds: float = RETRY_BACKOFF_SECONDS,
) -> tuple[str, int]:
    \"\"\"Retry transient gateway failures using bounded exponential backoff.\"\"\"
    last_error: Optional[Exception] = None
    for attempt in range(1, max_retries + 2):
        try:
            return operation(), attempt
        except TRANSIENT_ERRORS as exc:
            last_error = exc
            if attempt <= max_retries:
                time.sleep(backoff_seconds * (2 ** (attempt - 1)))
    raise last_error if last_error else RuntimeError("retry_exhausted")


def charge_card(
    amount_cents: int,
    currency: str,
    gateway_fn: Callable[[int, str], str],
    idempotency_key: Optional[str] = None,
) -> PaymentResult:
    if amount_cents <= 0:
        return PaymentResult(ok=False, transaction_id=None, attempts=0, error="invalid_amount")
    try:
        tx_id, attempts = retry_payment(lambda: gateway_fn(amount_cents, currency))
        record_entry(tx_id, amount_cents, currency, idempotency_key=idempotency_key)
        return PaymentResult(ok=True, transaction_id=tx_id, attempts=attempts, idempotency_key=idempotency_key)
    except TRANSIENT_ERRORS as exc:
        return PaymentResult(ok=False, transaction_id=None, attempts=MAX_RETRIES + 1, error=str(exc))
""",
            "ledger_service.py": """from typing import Dict, List, Optional

_LEDGER: List[Dict[str, object]] = []


def record_entry(
    transaction_id: str,
    amount_cents: int,
    currency: str,
    idempotency_key: Optional[str] = None,
) -> Dict[str, object]:
    if idempotency_key:
        for existing in _LEDGER:
            if existing.get("idempotency_key") == idempotency_key:
                return existing
    entry = {
        "transaction_id": transaction_id,
        "amount_cents": amount_cents,
        "currency": currency,
        "idempotency_key": idempotency_key,
        "status": "posted",
    }
    _LEDGER.append(entry)
    return entry


def list_entries() -> List[Dict[str, object]]:
    return list(_LEDGER)


def clear_ledger() -> None:
    _LEDGER.clear()
""",
        },
    )

    # Commit 5: Regression bug when only payment_service updated (currency normalization missing in ledger!)
    _commit_with_date(
        repo,
        "feat(payments): normalize lowercase currency codes in charge_card",
        "Alex Rivera",
        "alex@example.org",
        base_dt + timedelta(days=34),
        {
            "payment_service.py": """import time
from dataclasses import dataclass
from typing import Callable, Optional
from config import MAX_RETRIES, RETRY_BACKOFF_SECONDS
from ledger_service import record_entry

TRANSIENT_ERRORS = (ConnectionError, TimeoutError)


@dataclass
class PaymentResult:
    ok: bool
    transaction_id: Optional[str]
    attempts: int
    error: Optional[str] = None
    idempotency_key: Optional[str] = None


def retry_payment(
    operation: Callable[[], str],
    max_retries: int = MAX_RETRIES,
    backoff_seconds: float = RETRY_BACKOFF_SECONDS,
) -> tuple[str, int]:
    \"\"\"Retry transient gateway failures using bounded exponential backoff.\"\"\"
    last_error: Optional[Exception] = None
    for attempt in range(1, max_retries + 2):
        try:
            return operation(), attempt
        except TRANSIENT_ERRORS as exc:
            last_error = exc
            if attempt <= max_retries:
                time.sleep(backoff_seconds * (2 ** (attempt - 1)))
    raise last_error if last_error else RuntimeError("retry_exhausted")


def charge_card(
    amount_cents: int,
    currency: str,
    gateway_fn: Callable[[int, str], str],
    idempotency_key: Optional[str] = None,
) -> PaymentResult:
    if amount_cents <= 0:
        return PaymentResult(ok=False, transaction_id=None, attempts=0, error="invalid_amount")
    normalized_currency = currency.strip().upper()
    try:
        tx_id, attempts = retry_payment(lambda: gateway_fn(amount_cents, normalized_currency))
        record_entry(tx_id, amount_cents, normalized_currency, idempotency_key=idempotency_key)
        return PaymentResult(ok=True, transaction_id=tx_id, attempts=attempts, idempotency_key=idempotency_key)
    except TRANSIENT_ERRORS as exc:
        return PaymentResult(ok=False, transaction_id=None, attempts=MAX_RETRIES + 1, error=str(exc))
""",
        },
    )

    # Commit 6: Bugfix commit syncing payment_service & ledger_service (co-change pair #2)
    _commit_with_date(
        repo,
        "fix(ledger): prevent duplicate and mixed-case currency entries after retry (#42)\n\n"
        "Fixes bug where direct ledger postings bypassed currency normalization and caused duplicate settlement rows.",
        "Maya Lin",
        "maya@example.org",
        base_dt + timedelta(days=39),
        {
            "ledger_service.py": """from typing import Dict, List, Optional

_LEDGER: List[Dict[str, object]] = []


def record_entry(
    transaction_id: str,
    amount_cents: int,
    currency: str,
    idempotency_key: Optional[str] = None,
) -> Dict[str, object]:
    normalized = currency.strip().upper()
    if idempotency_key:
        for existing in _LEDGER:
            if existing.get("idempotency_key") == idempotency_key:
                return existing
    for existing in _LEDGER:
        if existing.get("transaction_id") == transaction_id:
            return existing
    entry = {
        "transaction_id": transaction_id,
        "amount_cents": amount_cents,
        "currency": normalized,
        "idempotency_key": idempotency_key,
        "status": "posted",
    }
    _LEDGER.append(entry)
    return entry


def list_entries() -> List[Dict[str, object]]:
    return list(_LEDGER)


def clear_ledger() -> None:
    _LEDGER.clear()
""",
            "payment_service.py": """import time
from dataclasses import dataclass
from typing import Callable, Optional
from config import MAX_RETRIES, RETRY_BACKOFF_SECONDS
from ledger_service import record_entry

TRANSIENT_ERRORS = (ConnectionError, TimeoutError)


@dataclass
class PaymentResult:
    ok: bool
    transaction_id: Optional[str]
    attempts: int
    error: Optional[str] = None
    idempotency_key: Optional[str] = None


def retry_payment(
    operation: Callable[[], str],
    max_retries: int = MAX_RETRIES,
    backoff_seconds: float = RETRY_BACKOFF_SECONDS,
) -> tuple[str, int]:
    \"\"\"Retry transient gateway failures using bounded exponential backoff.\"\"\"
    last_error: Optional[Exception] = None
    for attempt in range(1, max_retries + 2):
        try:
            return operation(), attempt
        except TRANSIENT_ERRORS as exc:
            last_error = exc
            if attempt <= max_retries:
                time.sleep(backoff_seconds * (2 ** (attempt - 1)))
    raise last_error if last_error else RuntimeError("retry_exhausted")


def charge_card(
    amount_cents: int,
    currency: str,
    gateway_fn: Callable[[int, str], str],
    idempotency_key: Optional[str] = None,
) -> PaymentResult:
    if amount_cents <= 0:
        return PaymentResult(ok=False, transaction_id=None, attempts=0, error="invalid_amount")
    normalized_currency = currency.strip().upper()
    try:
        tx_id, attempts = retry_payment(lambda: gateway_fn(amount_cents, normalized_currency))
        record_entry(tx_id, amount_cents, normalized_currency, idempotency_key=idempotency_key)
        return PaymentResult(ok=True, transaction_id=tx_id, attempts=attempts, idempotency_key=idempotency_key)
    except TRANSIENT_ERRORS as exc:
        return PaymentResult(ok=False, transaction_id=None, attempts=MAX_RETRIES + 1, error=str(exc))
""",
            "tests/test_payment_service.py": """from ledger_service import clear_ledger, list_entries, record_entry
from payment_service import charge_card


def test_charge_card_succeeds():
    clear_ledger()
    res = charge_card(2500, "usd", lambda amt, cur: f"tx_{amt}_{cur}")
    assert res.ok is True
    assert res.transaction_id == "tx_2500_USD"
    assert res.attempts == 1
    assert list_entries()[0]["currency"] == "USD"


def test_charge_card_rejects_non_positive():
    res = charge_card(0, "USD", lambda amt, cur: "tx_none")
    assert res.ok is False
    assert res.error == "invalid_amount"


def test_retry_payment_recovers_from_transient_timeout():
    clear_ledger()
    calls = {"n": 0}

    def flaky_gateway(amt, cur):
        calls["n"] += 1
        if calls["n"] < 3:
            raise TimeoutError("gateway_timeout")
        return f"tx_recovered_{amt}"

    res = charge_card(5000, "USD", flaky_gateway, idempotency_key="idem_99")
    assert res.ok is True
    assert res.attempts == 3
    assert len(list_entries()) == 1


def test_ledger_prevents_duplicate_transaction():
    clear_ledger()
    record_entry("tx_dup", 1000, "eur", idempotency_key="idem_1")
    record_entry("tx_dup", 1000, "EUR", idempotency_key="idem_1")
    assert len(list_entries()) == 1
    assert list_entries()[0]["currency"] == "EUR"
""",
        },
        tag="v0.3.0",
    )

    # Commit 7: Config update + deprecation note affecting old retry/requests assumption
    _commit_with_date(
        repo,
        "fix(config): tighten retry timeout and add multi-worker deployment warning\n\n"
        "DECISION: Lower gateway retry backoff to avoid cascading latency under high concurrency.\n"
        "Note: requests==2.25.0 pinned in requirements.txt is outdated and requires security review.\n"
        "Note: In-memory cache_service is not shared across multi-worker processes.",
        "Devon Patel",
        "devon@example.org",
        base_dt + timedelta(days=52),
        {
            "config.py": """MAX_RETRIES = 2
RETRY_BACKOFF_SECONDS = 0.02
GATEWAY_TIMEOUT_SECONDS = 3.0
CACHE_TTL_SECONDS = 60
ENABLE_LEDGER_SYNC = True
MULTI_WORKER_MODE = True
""",
            "payment_service.py": """import time
from dataclasses import dataclass
from typing import Callable, Optional
from config import MAX_RETRIES, RETRY_BACKOFF_SECONDS
from ledger_service import record_entry

TRANSIENT_ERRORS = (ConnectionError, TimeoutError)


@dataclass
class PaymentResult:
    ok: bool
    transaction_id: Optional[str]
    attempts: int
    error: Optional[str] = None
    idempotency_key: Optional[str] = None


def retry_payment(
    operation: Callable[[], str],
    max_retries: int = MAX_RETRIES,
    backoff_seconds: float = RETRY_BACKOFF_SECONDS,
) -> tuple[str, int]:
    \"\"\"Retry transient gateway failures using bounded exponential backoff.\"\"\"
    last_error: Optional[Exception] = None
    for attempt in range(1, max_retries + 2):
        try:
            return operation(), attempt
        except TRANSIENT_ERRORS as exc:
            last_error = exc
            if attempt <= max_retries:
                time.sleep(backoff_seconds * (2 ** (attempt - 1)))
    raise last_error if last_error else RuntimeError("retry_exhausted")


def charge_card(
    amount_cents: int,
    currency: str,
    gateway_fn: Callable[[int, str], str],
    idempotency_key: Optional[str] = None,
) -> PaymentResult:
    if amount_cents <= 0:
        return PaymentResult(ok=False, transaction_id=None, attempts=0, error="invalid_amount")
    normalized_currency = currency.strip().upper()
    try:
        tx_id, attempts = retry_payment(lambda: gateway_fn(amount_cents, normalized_currency))
        record_entry(tx_id, amount_cents, normalized_currency, idempotency_key=idempotency_key)
        return PaymentResult(ok=True, transaction_id=tx_id, attempts=attempts, idempotency_key=idempotency_key)
    except TRANSIENT_ERRORS as exc:
        return PaymentResult(ok=False, transaction_id=None, attempts=MAX_RETRIES + 1, error=str(exc))
""",
            "ledger_service.py": """from typing import Dict, List, Optional

_LEDGER: List[Dict[str, object]] = []


def record_entry(
    transaction_id: str,
    amount_cents: int,
    currency: str,
    idempotency_key: Optional[str] = None,
) -> Dict[str, object]:
    normalized = currency.strip().upper()
    if idempotency_key:
        for existing in _LEDGER:
            if existing.get("idempotency_key") == idempotency_key:
                return existing
    for existing in _LEDGER:
        if existing.get("transaction_id") == transaction_id:
            return existing
    entry = {
        "transaction_id": transaction_id,
        "amount_cents": amount_cents,
        "currency": normalized,
        "idempotency_key": idempotency_key,
        "status": "posted",
    }
    _LEDGER.append(entry)
    return entry


def list_entries() -> List[Dict[str, object]]:
    return list(_LEDGER)


def clear_ledger() -> None:
    _LEDGER.clear()
""",
        },
        tag="v0.4.0",
    )

    # Commit 8: Docs ADR explicitly documenting ledger/payment coupling + legacy requests note
    _commit_with_date(
        repo,
        "docs(adr): add ADR-001 documenting retry policy and dependency review",
        "Maya Lin",
        "maya@example.org",
        base_dt + timedelta(days=61),
        {
            "docs/ADR-001-payment-retry.md": """# ADR-001: Payment Retry Policy & Multi-Worker Constraints

## Status
Accepted (Review Recommended for `requests==2.25.0` and in-memory cache)

## Context
Mobile payment traffic experienced transient upstream timeouts (`INC-104`).
`payment_service.retry_payment` was introduced to absorb transient `ConnectionError` and `TimeoutError` failures.

## Decisions
1. Bound retries to `MAX_RETRIES` with exponential backoff (`RETRY_BACKOFF_SECONDS`).
2. Always pair `payment_service.charge_card` changes with `ledger_service.record_entry` validation.
3. Revisit `cache_service.py` now that `MULTI_WORKER_MODE = True` is configured in `config.py`.
4. Upgrade pinned legacy dependency `requests==2.25.0` (known old version).
""",
        },
    )

    return repo_dir
