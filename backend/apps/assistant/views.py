"""Assistant address of the API."""

from rest_framework import serializers
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle
from rest_framework.views import APIView

from apps.reports.views import DealerRecordsView, PersonalRecordsView

from .answers import answer
from .facts import dealer_facts, personal_facts

sources = {
    "personal": (PersonalRecordsView, personal_facts),
    "dealer": (DealerRecordsView, dealer_facts),
}


class AssistantThrottle(UserRateThrottle):
    """Limit questions by account, so one user cannot use up the AI."""

    scope = "assistant"


class TurnSerializer(serializers.Serializer):
    """One earlier message of the talk."""

    who = serializers.ChoiceField(choices=["user", "assistant"])
    text = serializers.CharField(max_length=2000)


class QuestionSerializer(serializers.Serializer):
    """A question about one of the user's profiles."""

    role = serializers.ChoiceField(choices=list(sources))
    question = serializers.CharField(max_length=500)
    history = TurnSerializer(many=True, default=list, max_length=6)


class AssistantView(APIView):
    """Answers from the user's own records and changes nothing."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [AssistantThrottle]

    def post(self, request):
        serializer = QuestionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        values = serializer.validated_data
        role = values["role"]
        if role not in request.user.roles:
            return Response({"detail": "You do not have this profile"}, status=403)
        if not request.user.ai_consent:
            return Response(
                {"detail": "Agree to the AI notice first", "code": "consent"}, status=403
            )
        view, describe = sources[role]
        facts = describe(request.user, view(request=request).read())
        return Response(answer(facts, values["question"], values["history"]))
