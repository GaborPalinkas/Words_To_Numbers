"""words_to_numbers.py - Zero-dependency English Number Word Parser.

Converts English number phrases (e.g. "twenty-four", "one million and one",
"twelve thousand 5 hundred") into exact Python integers.
"""

from typing import List, Optional

# Base units (0-19)
UNITS = {
    "zero": 0,
    "one": 1,
    "two": 2,
    "three": 3,
    "four": 4,
    "five": 5,
    "six": 6,
    "seven": 7,
    "eight": 8,
    "nine": 9,
    "ten": 10,
    "eleven": 11,
    "twelve": 12,
    "thirteen": 13,
    "fourteen": 14,
    "fifteen": 15,
    "sixteen": 16,
    "seventeen": 17,
    "eighteen": 18,
    "nineteen": 19,
}

# Tens multiples (20-90)
TENS = {
    "twenty": 20,
    "thirty": 30,
    "forty": 40,
    "fifty": 50,
    "sixty": 60,
    "seventy": 70,
    "eighty": 80,
    "ninety": 90,
}

# Scale multipliers
SCALES = {
    "thousand": 1_000,
    "million": 1_000_000,
    "billion": 1_000_000_000,
    "trillion": 1_000_000_000_000,
}

# Irregular ordinal mappings
ORDINALS = {
    "first": "one",
    "second": "two",
    "third": "three",
    "fifth": "five",
    "eighth": "eight",
    "ninth": "nine",
    "twelfth": "twelve",
}

# Modifiers and connector words
NEGATIVES = {"negative", "minus"}
FILLER = {"and", "a"}

# Combined lookup set for all recognized numeric vocabulary
VALUE_WORDS = set(UNITS) | set(TENS) | {"hundred"} | set(SCALES)


def tokenize(text: str) -> List[str]:
    """Split input text into lowercase alphanumeric tokens.
    
    Consecutive letters or consecutive digits are grouped into tokens.
    Letters and digits never share a single token (e.g. 'twenty4' -> ['twenty', '4']).
    All other characters (spaces, hyphens, punctuation) serve as delimiters.
    """
    tokens: List[str] = []
    run: List[str] = []
    run_is_digit = False

    for char in text.lower():
        is_letter = "a" <= char <= "z"
        is_digit = "0" <= char <= "9"

        if (is_letter or is_digit) and run and (is_digit == run_is_digit):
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


def normalize(token: str) -> str:
    """Normalize ordinals to their cardinal equivalents.
    
    Examples:
        'first' -> 'one'
        'twentieth' -> 'twenty'
        'fourth' -> 'four'
    """
    if token in ORDINALS:
        return ORDINALS[token]
    if token.endswith("ieth"):
        return token[:-4] + "y"
    if token.endswith("th"):
        return token[:-2]
    return token


def is_value_word(token: str) -> bool:
    """Return True if the token is a recognized cardinal or ordinal number word."""
    return normalize(token) in VALUE_WORDS


def split_run_together(token: str) -> Optional[List[str]]:
    """Segment a concatenated word into valid number words using longest-prefix matching.
    
    Returns a list of segment strings if the entire token can be partitioned,
    or None if any portion cannot be recognized.
    
    Example:
        'twentyfour' -> ['twenty', 'four']
        'money' -> None (rejected)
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


def expand(tokens: List[str]) -> List[str]:
    """Expand concatenated tokens and filter out invalid tokens."""
    words: List[str] = []
    for token in tokens:
        if token.isdigit() or is_value_word(token) or token in NEGATIVES or token in FILLER:
            words.append(token)
            continue

        parts = split_run_together(token)
        if parts is None:
            raise ValueError(f"{token!r} is not a valid number word")
        words.extend(parts)

    return words


def words_to_number(text: str) -> int:
    """Parse an English number phrase into an integer.
    
    The algorithm processes tokens into groups bounded by scale words:
    - 'current' holds the accumulator for the active group (< 1,000).
    - 'hundred' multiplies the current group.
    - Scale words ('thousand', 'million', ...) multiply the active group and commit it to 'total'.
    """
    negative = False
    total = 0
    current = 0
    seen_value = False

    for token in expand(tokenize(text)):
        word = normalize(token)

        if word in NEGATIVES:
            if seen_value:
                raise ValueError(f"Unexpected negative indicator {token!r} after number values")
            negative = True
        elif word.isdigit():
            current += int(word)
            seen_value = True
        elif word in UNITS:
            current += UNITS[word]
            seen_value = True
        elif word in TENS:
            current += TENS[word]
            seen_value = True
        elif word == "hundred":
            current = (current or 1) * 100
            seen_value = True
        elif word in SCALES:
            total += (current or 1) * SCALES[word]
            current = 0
            seen_value = True
        elif word in FILLER:
            continue
        else:
            raise ValueError(f"{token!r} is not a valid number word")

    if not seen_value:
        raise ValueError(f"No number words found in input: {text!r}")

    result = total + current
    return -result if negative else result


if __name__ == "__main__":
    import sys

    if len(sys.argv) > 1:
        phrase = " ".join(sys.argv[1:])
        try:
            print(words_to_number(phrase))
        except ValueError as err:
            print(f"Error: {err}", file=sys.stderr)
            sys.exit(1)
    else:
        print("Enter number words (Ctrl+C to exit):")
        for line in sys.stdin:
            line_str = line.strip()
            if line_str:
                try:
                    print(words_to_number(line_str))
                except ValueError as err:
                    print(f"Error: {err}", file=sys.stderr)
