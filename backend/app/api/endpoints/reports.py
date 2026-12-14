from typing import Optional
from datetime import date
import os
from fastapi import APIRouter, Depends, Query, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.schemas.report import AnalyticsReportOut, DashboardSummaryOut
from app.modules.reports_notifications.report_service import ReportService

router = APIRouter()


@router.get("/dashboard-summary", response_model=DashboardSummaryOut)
def get_dashboard_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return ReportService.get_dashboard_summary(db, current_user)


@router.get("/analytics", response_model=AnalyticsReportOut)
def get_analytics(
    start_date: Optional[date] = Query(None, description="Start date for filter"),
    end_date: Optional[date] = Query(None, description="End date for filter"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return ReportService.get_analytics(db, current_user, start_date=start_date, end_date=end_date)


@router.get("/export/csv")
def export_csv(
    report_type: str = Query("summary", description="Type: summary, harvests, bookings, equipment, maintenance, schedule"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    file_path = ReportService.export_report_csv(db, current_user, report_type)
    if not os.path.exists(file_path):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Export failed.")
    return FileResponse(
        path=file_path,
        media_type="text/csv",
        filename=os.path.basename(file_path),
    )


@router.get("/export/pdf")
def export_pdf(
    report_type: str = Query("summary", description="Type: summary, harvests, bookings, equipment, maintenance"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    file_path = ReportService.export_report_pdf(db, current_user, report_type)
    if not os.path.exists(file_path):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="PDF generation failed.")
    return FileResponse(
        path=file_path,
        media_type="application/pdf",
        filename=os.path.basename(file_path),
    )
