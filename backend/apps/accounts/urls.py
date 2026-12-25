"""Account addresses."""

from django.urls import path

from . import profile_views, views

urlpatterns = [
    path("session/", views.SessionView.as_view()),
    path("signup/", views.SignupView.as_view()),
    path("verify/", views.VerifyView.as_view()),
    path("resend/", views.ResendView.as_view()),
    path("login/", views.LoginView.as_view()),
    path("refresh/", views.RefreshView.as_view()),
    path("logout/", views.LogoutView.as_view()),
    path("forgot/", views.ForgotView.as_view()),
    path("reset/", views.ResetView.as_view()),
    path("profile/", profile_views.ProfileView.as_view()),
    path("roles/", profile_views.AddRoleView.as_view()),
    path("switch/", profile_views.SwitchView.as_view()),
    path("email/", profile_views.ChangeEmailView.as_view()),
    path("email/confirm/", profile_views.ConfirmEmailView.as_view()),
]
