import re
from collections import Counter


def top_words(text: str, k: int) -> list[tuple[str, int]]:
    """Return the k most frequent words in text as (word, count) pairs."""
    counts = Counter(re.findall(r"[^\W\d_]+", text.lower()))
    return sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))[:k]
