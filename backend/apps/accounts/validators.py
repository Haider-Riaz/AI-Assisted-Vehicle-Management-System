"""Password rules."""

import re

from django.core.exceptions import ValidationError


class MixedCharactersValidator:
    """Ask for an upper case letter, a lower case letter and a number."""

    def validate(self, password, user=None):
        """Raise an error when a kind of character is missing."""
        if not all(re.search(kind, password) for kind in ("[a-z]", "[A-Z]", "[0-9]")):
            raise ValidationError(self.get_help_text(), code="password_mix")

    def get_help_text(self):
        """Describe the rule."""
        return "Use an upper case letter, a lower case letter and a number"
