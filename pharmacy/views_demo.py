import os

from django.conf import settings
from django.core.management import call_command
from rest_framework import status
from rest_framework.authentication import TokenAuthentication
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView


class DemoResetView(APIView):
    authentication_classes = [TokenAuthentication]
    permission_classes = [IsAuthenticated]

    def post(self, request):
        allowed = settings.DEBUG or os.getenv("PHARMACY_ALLOW_RESET", "").lower() in {
            "1",
            "true",
            "yes",
            "on",
        }
        if not allowed:
            return Response(
                {"detail": "Demo reset is disabled on this deployment."},
                status=status.HTTP_403_FORBIDDEN,
            )
        call_command("seed_pharmacy", verbosity=0)
        return Response({"detail": "Demo data has been reset."})
