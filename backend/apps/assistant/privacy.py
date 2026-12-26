"""Takes personal details out of everything that is sent to the AI."""

import re

email = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
long_number = re.compile(r"\+?\d(?:[\s-]?\d){8,}")


class Disguise:
    """Swaps names for codes on the way out, and back on the way in."""

    def __init__(self):
        self.codes = {}
        self.names = {}
        self.words = {}

    def add(self, kind, name, aliases=()):
        """Give a name the next code of its kind."""
        name = name.strip()
        known = self.codes.get((kind, name.lower()))
        if known or not name:
            return known or ""
        code = f"{kind}_{sum(1 for key in self.codes if key[0] == kind) + 1}"
        self.codes[(kind, name.lower())] = code
        self.names[code] = name
        for alias in (name, *aliases):
            if len(alias) >= 3:
                self.words.setdefault(alias.lower(), set()).add(code)
        return code

    def hide(self, text):
        """Replace known names, email addresses and phone numbers."""
        text = email.sub("[email]", str(text))
        if self.words:
            longest_first = sorted(self.words, key=len, reverse=True)
            pattern = "|".join(re.escape(word) for word in longest_first)
            text = re.sub(
                rf"(?<!\w)(?:{pattern})(?!\w)",
                lambda found: " or ".join(sorted(self.words[found.group().lower()])),
                text,
                flags=re.IGNORECASE,
            )
        return long_number.sub("[number]", text)

    def show(self, text):
        """Put the real names back."""
        return re.sub(
            r"\b[A-Z]+_\d+\b", lambda found: self.names.get(found.group(), found.group()), text
        )
