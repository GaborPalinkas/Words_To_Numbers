"""Convert English number words into integers. No imports, no libraries."""

UNITS = {
    "zero": 0, "one": 1, "two": 2, "three": 3, "four": 4, "five": 5,
    "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10,
    "eleven": 11, "twelve": 12, "thirteen": 13, "fourteen": 14,
    "fifteen": 15, "sixteen": 16, "seventeen": 17, "eighteen": 18,
    "nineteen": 19,
}

TENS = {
    "twenty": 20, "thirty": 30, "forty": 40, "fifty": 50,
    "sixty": 60, "seventy": 70, "eighty": 80, "ninety": 90,
}

SCALES = {
    "thousand": 1_000,
    "million": 1_000_000,
    "billion": 1_000_000_000,
    "trillion": 1_000_000_000_000,
}

# Ordinals whose stem isn't just the cardinal plus "th".
ORDINALS = {
    "first": "one", "second": "two", "third": "three", "fifth": "five",
    "eighth": "eight", "ninth": "nine", "twelfth": "twelve",
}

NEGATIVES = {"negative", "minus"}
FILLER = {"and", "a"}


def tokenize(text):
    """Lowercase word and digit tokens; anything else is a separator.

    Letters and digits never share a token, so 'twenty4' comes back as
    ['twenty', '4'].
    """
    tokens, run, run_is_digit = [], [], False
    for char in text.lower():
        is_letter = "a" <= char <= "z"
        is_digit = "0" <= char <= "9"
        if (is_letter or is_digit) and run and is_digit == run_is_digit:
            run.append(char)
            continue
        if run:
            tokens.append("".join(run))
            run = []
        if is_letter or is_digit:
            run = [char]
            run_is_digit = is_digit
    if run:
        tokens.append("".join(run))
    return tokens


def normalize(token):
    """Map an ordinal to its cardinal ('twentieth' -> 'twenty')."""
    if token in ORDINALS:
        return ORDINALS[token]
    if token.endswith("ieth"):          # twentieth, thirtieth, ...
        return token[:-4] + "y"
    if token.endswith("th"):            # fourth, hundredth, millionth, ...
        return token[:-2]
    return token


VALUE_WORDS = set(UNITS) | set(TENS) | {"hundred"} | set(SCALES)


def is_value_word(token):
    """True if the token names a value, in cardinal or ordinal spelling."""
    return normalize(token) in VALUE_WORDS


def split_run_together(token):
    """Segment a run-together token into value words ('twentyfour').

    Returns the list of words, or None if the whole token can't be
    accounted for. Longest prefix first, so 'sixteen' beats 'six' + 'teen'.
    """
    if not token:
        return []
    for end in range(len(token), 0, -1):
        head = token[:end]
        if is_value_word(head):
            tail = split_run_together(token[end:])
            if tail is not None:
                return [head] + tail
    return None


def expand(tokens):
    """Break any run-together tokens out into their component words."""
    words = []
    for token in tokens:
        if (token.isdigit() or is_value_word(token)
                or token in NEGATIVES or token in FILLER):
            words.append(token)
            continue
        parts = split_run_together(token)
        if parts is None:
            raise ValueError(f"{token!r} is not a number word")
        words.extend(parts)
    return words


def words_to_number(text):
    """Parse a phrase of English number words into an int."""
    negative = False
    total = 0        # groups already closed off by a scale word
    current = 0      # the group being built below the next scale
    seen_value = False

    for token in expand(tokenize(text)):
        word = normalize(token)

        if word in NEGATIVES:
            if seen_value:
                raise ValueError(f"unexpected {token!r} after a number")
            negative = True
        elif word.isdigit():
            # Digits behave like a unit word: '4 hundred' -> 400.
            current += int(word)
            seen_value = True
        elif word in UNITS:
            current += UNITS[word]
            seen_value = True
        elif word in TENS:
            current += TENS[word]
            seen_value = True
        elif word == "hundred":
            # Scales only the current group; a bare "hundred" means 100.
            current = (current or 1) * 100
            seen_value = True
        elif word in SCALES:
            total += (current or 1) * SCALES[word]
            current = 0
            seen_value = True
        elif word in FILLER:
            continue
        else:
            raise ValueError(f"{token!r} is not a number word")

    if not seen_value:
        raise ValueError(f"no number words found in {text!r}")

    result = total + current
    return -result if negative else result


if __name__ == "__main__":
    import sys

    if len(sys.argv) > 1:
        print(words_to_number(" ".join(sys.argv[1:])))
    else:
        for line in sys.stdin:
            if line.strip():
                print(words_to_number(line))
