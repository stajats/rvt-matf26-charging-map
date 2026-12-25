import unicodedata

CYRILLIC_TO_LATIN = {
    "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "ђ": "dj", "е": "e", "ж": "z",
    "з": "z", "и": "i", "ј": "j", "к": "k", "л": "l", "љ": "lj", "м": "m", "н": "n",
    "њ": "nj", "о": "o", "п": "p", "р": "r", "с": "s", "т": "t", "ћ": "c", "у": "u",
    "ф": "f", "х": "h", "ц": "c", "ч": "c", "џ": "dz", "ш": "s"
}

NOISE_WORDS = ("urban municipality", "municipality", "gradska opstina")

TOWN_ALIASES = {"belgrade": "beograd", "belgrad": "beograd"}

BELGRADE_POSTCODE_PREFIX = "11"


def normalize_town(text):
    if not text:
        return ""

    text = text.strip().lower()
    text = text.translate(str.maketrans(CYRILLIC_TO_LATIN))

    text = unicodedata.normalize("NFKD", text)
    text = "".join(c for c in text if not unicodedata.combining(c))

    for word in NOISE_WORDS:
        text = text.replace(word, "")

    text = " ".join(text.split())
    text = TOWN_ALIASES.get(text, text)

    return text


def town_from_address(address):
    town = address.get("Town") or ""

    if not town and str(address.get("Postcode") or "").startswith(BELGRADE_POSTCODE_PREFIX):
        town = "beograd"

    return normalize_town(town)