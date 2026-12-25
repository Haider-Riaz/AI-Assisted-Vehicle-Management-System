"""Creates the two profile groups."""

from django.db import migrations

names = ["Personal owner", "Dealership"]


def add_groups(apps, schema_editor):
    """Add both groups."""
    group = apps.get_model("auth", "Group")
    for name in names:
        group.objects.get_or_create(name=name)


class Migration(migrations.Migration):
    """Profile groups."""

    dependencies = [("accounts", "0001_initial"), ("auth", "0012_alter_user_first_name_max_length")]
    operations = [migrations.RunPython(add_groups, migrations.RunPython.noop)]
