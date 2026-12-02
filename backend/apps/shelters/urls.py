from django.urls import path
from .views import (
    shelter_dashboard,
    shelter_my_pets,
    shelter_profile,
    list_found_reports,
    claim_found_report,
)

urlpatterns = [
    path('dashboard/', shelter_dashboard, name='shelter-dashboard'),
    path('pets/', shelter_my_pets, name='shelter-pets'),
    path('profile/', shelter_profile, name='shelter-profile'),
    path('found-reports/', list_found_reports, name='shelter-found-reports'),
    path('found-reports/<str:report_id>/claim/', claim_found_report, name='shelter-claim-found-report'),
]
