from fastapi import FastAPI, Depends, HTTPException, Header
from sqlalchemy.orm import Session
from sqlalchemy import text
from datetime import datetime
from dotenv import load_dotenv
import hmac
import os
from pathlib import Path

# Load .env dari root project maupun folder lokal service
root_env = Path(__file__).resolve().parent.parent.parent / ".env"
if root_env.exists():
    load_dotenv(dotenv_path=root_env)
else:
    load_dotenv()

import schemas
from database import get_db
from model import generate_forecast
import traceback

app = FastAPI(title="FromFarm AI Demand Forecasting")


def require_internal_key(x_internal_key: str = Header(default="")):
    # Only the Next.js server may call this service; it sends FORECAST_INTERNAL_KEY.
    # An unset key rejects every call: otherwise a forgotten env var opens the service.
    expected = os.getenv("FORECAST_INTERNAL_KEY", "")

    # Compare bytes: compare_digest raises TypeError on non-ASCII str input.
    if not expected or not hmac.compare_digest(x_internal_key.encode(), expected.encode()):
        raise HTTPException(status_code=401, detail="Unauthorized")


@app.get("/health")
def health():
    return {"status": "ok"}

@app.post("/forecast", response_model=schemas.ForecastResponse, dependencies=[Depends(require_internal_key)])
def get_forecast(request: schemas.ForecastRequest, db: Session = Depends(get_db)):
    try:
        week_start_date = request.week_start_date
        
        # Run prediction logic
        result = generate_forecast(db, week_start_date)
        
        return schemas.ForecastResponse(
            week_start_date=week_start_date,
            active_user_count=result["active_user_count"],
            generated_at=datetime.utcnow(),
            forecasts=result["forecasts"]
        )
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

@app.patch("/forecast/actual", dependencies=[Depends(require_internal_key)])
def update_actual(request: schemas.ActualUpdateRequest, db: Session = Depends(get_db)):
    try:
        query = text("""
            UPDATE "DemandForecastLog"
            SET "actualQtyUsedKg" = :actualQtyKg
            WHERE "weekStartDate" = :weekStartDate 
              AND "ingredientId" = :ingredientId
        """)
        result = db.execute(query, {
            "actualQtyKg": request.actual_qty_kg,
            "weekStartDate": request.week_start_date,
            "ingredientId": request.ingredient_id
        })
        db.commit()
        
        if result.rowcount == 0:
            raise HTTPException(status_code=404, detail="Forecast log not found")
            
        return {"status": "success", "message": "Actual quantity updated"}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))
