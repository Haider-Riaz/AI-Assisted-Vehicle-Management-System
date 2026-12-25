"""Admin pages for accounts."""

from django.contrib import admin

from .models import LoginSession, User


@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    """Lets staff review accounts and switch them off."""

    list_display = ["email", "name", "showroom", "is_verified", "is_active", "joined_at"]
    search_fields = ["email", "name", "showroom"]
    fields = ["email", "name", "showroom", "groups", "is_verified", "is_active", "joined_at"]
    readonly_fields = ["email", "joined_at"]

    def has_add_permission(self, request):
        return False


@admin.register(LoginSession)
class LoginSessionAdmin(admin.ModelAdmin):
    """Lists signed-in browsers."""

    list_display = ["user", "created_at", "rotated_at", "ended_at"]
    fields = ["user", "created_at", "rotated_at", "expires_at", "ended_at"]
    readonly_fields = fields

    def has_add_permission(self, request):
        return False
