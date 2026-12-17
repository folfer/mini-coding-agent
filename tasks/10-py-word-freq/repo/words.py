def top_words(text: str, k: int) -> list[tuple[str, int]]:
    """Return the k most frequent words in text as (word, count) pairs.

    Words are case-insensitive runs of letters, accented letters included (e.g. "ação"); digits and punctuation
    separate words. Sort by count descending, then alphabetically. If k is larger than the number of distinct
    words, return all of them.
    """
    raise NotImplementedError
