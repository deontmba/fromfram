import pandas as pd
import numpy as np
from sklearn.linear_model import Ridge
from sqlalchemy import text
from datetime import datetime

def generate_forecast(db, week_start_date: datetime):
    # 1. Ingredients and suppliers:
    # Prioritizes explicit FarmerSupplyItem, but falls back directly to Ingredient
    # so ALL ingredients in warehouse are included in forecasting in real-time.
    supplies_query = text("""
        SELECT 
            i."id" as "ingredientId",
            i."name" as ingredient_name,
            COALESCE(i."stockKg", 0) as current_stock_kg,
            COALESCE(fs."farmerId", i."id") as "farmerId",
            COALESCE(f."name", NULLIF(i."supplierName", '-'), 'Mitra Mandiri') as farmer_name,
            COALESCE(f."region", NULLIF(i."origin", '-'), 'Jawa Barat') as farmer_region,
            COALESCE(fs."minOrderKg", 5.0) as "minOrderKg",
            CASE 
                WHEN fs."pricePerKg" IS NOT NULL AND fs."pricePerKg" > 0 THEN fs."pricePerKg"
                WHEN i."pricePerKg" > 0 THEN i."pricePerKg"
                ELSE 15000.0
            END as "pricePerKg"
        FROM "Ingredient" i
        LEFT JOIN "FarmerSupplyItem" fs ON fs."ingredientId" = i."id"
        LEFT JOIN "Farmer" f ON fs."farmerId" = f."id" AND f."isActive" = true
        ORDER BY i."name" ASC
    """)
    supplies = db.execute(supplies_query).fetchall()

    # 2. Baseline Layer 1
    baseline_query = text("""
        SELECT 
            ri."ingredientId", 
            COALESCE(SUM(ri."quantityInKg" * ms."serving"), 0) as baseline_qty
        FROM "MealSelection" ms
        JOIN "WeeklyBox" wb ON ms."weeklyBoxId" = wb."id"
        JOIN "RecipeIngredient" ri ON ms."recipeId" = ri."recipeId"
        WHERE wb."status" = 'LOCKED' 
          AND wb."weekStartDate" = :week_start_date
        GROUP BY ri."ingredientId"
    """)
    baseline_rows = db.execute(baseline_query, {"week_start_date": week_start_date}).fetchall()
    baseline_map = {row._mapping["ingredientId"]: float(row._mapping["baseline_qty"] or 0) for row in baseline_rows}

    # 3. Target active user count
    active_users_query = text("""
        SELECT COUNT(id) FROM "Subscription" WHERE status = 'ACTIVE'
    """)
    active_user_count = db.execute(active_users_query).scalar() or 0

    # Several farmers can sell the same ingredient: give the deficit only to the
    # cheapest one, otherwise each farmer gets a full order and we buy N times too much.
    chosen_farmer = {}
    for supply in supplies:
        m = supply._mapping
        best = chosen_farmer.get(m["ingredientId"])
        if best is None or float(m["pricePerKg"]) < best[1]:
            chosen_farmer[m["ingredientId"]] = (m["farmerId"], float(m["pricePerKg"]))

    # Filter out duplicate supply items for the same ingredient:
    # Only keep the chosen (cheapest / prioritized) farmer for each ingredient,
    # so every ingredient appears exactly ONCE in the purchase orders.
    filtered_supplies = []
    seen_ingredients = set()
    for supply in supplies:
        ing_id = supply._mapping["ingredientId"]
        farmer_id = supply._mapping["farmerId"]
        if chosen_farmer.get(ing_id, (None,))[0] == farmer_id and ing_id not in seen_ingredients:
            filtered_supplies.append(supply)
            seen_ingredients.add(ing_id)

    forecasts = []

    for supply in filtered_supplies:
        ing_id = supply._mapping["ingredientId"]
        
        # Historical demand: combines DemandForecastLog and real-time IngredientLedger USER_PURCHASE
        hist_query = text("""
            SELECT 
                dfl."weekStartDate", 
                dfl."activeUserCount", 
                dfl."actualQtyUsedKg",
                dfl."predictedQtyKg"
            FROM "DemandForecastLog" dfl
            WHERE dfl."ingredientId" = :ingredient_id
              AND dfl."actualQtyUsedKg" IS NOT NULL
            UNION ALL
            SELECT 
                date_trunc('week', il."createdAt") as "weekStartDate",
                COUNT(DISTINCT il."userId") as "activeUserCount",
                SUM(COALESCE(il."qtyUsedKg", ABS(COALESCE(il."qtyChangeKg", 0)))) as "actualQtyUsedKg",
                SUM(COALESCE(il."qtyUsedKg", ABS(COALESCE(il."qtyChangeKg", 0)))) as "predictedQtyKg"
            FROM "IngredientLedger" il
            WHERE il."ingredientId" = :ingredient_id
              AND il."sourceType" = 'USER_PURCHASE'
              AND il."createdAt" < :week_start_date
            GROUP BY date_trunc('week', il."createdAt")
            ORDER BY "weekStartDate" ASC
        """)
        hist_rows = db.execute(hist_query, {"ingredient_id": ing_id, "week_start_date": week_start_date}).fetchall()
        hist_df = pd.DataFrame([dict(row._mapping) for row in hist_rows]) if hist_rows else pd.DataFrame(columns=["weekStartDate", "activeUserCount", "actualQtyUsedKg", "predictedQtyKg"])

        baseline = baseline_map.get(ing_id, 0.0)
        
        if len(hist_df) < 4:
            ridge_prediction = 0.0
            confidence_score = 0.6
        else:
            # Menu counts history
            menu_query = text("""
                SELECT 
                    wm."weekStartDate", 
                    COUNT(wm."recipeId") as menu_count
                FROM "WeeklyMenu" wm
                JOIN "RecipeIngredient" ri ON wm."recipeId" = ri."recipeId"
                WHERE ri."ingredientId" = :ingredient_id
                GROUP BY wm."weekStartDate"
            """)
            menu_rows = db.execute(menu_query, {"ingredient_id": ing_id}).fetchall()
            menu_df = pd.DataFrame([dict(row._mapping) for row in menu_rows]) if menu_rows else pd.DataFrame(columns=["weekStartDate", "menu_count"])
            
            hist_df['weekStartDate'] = pd.to_datetime(hist_df['weekStartDate'])
            if not menu_df.empty:
                menu_df['weekStartDate'] = pd.to_datetime(menu_df['weekStartDate'])
                hist_df = pd.merge(hist_df, menu_df, on='weekStartDate', how='left')
            
            if 'menu_count' not in hist_df.columns:
                hist_df['menu_count'] = 0
            else:
                hist_df['menu_count'] = hist_df['menu_count'].fillna(0)
            
            hist_df['week_number'] = hist_df['weekStartDate'].dt.isocalendar().week
            hist_df['is_popular'] = 1 
            
            X_train = hist_df[['activeUserCount', 'menu_count', 'is_popular', 'week_number']]
            y_train = hist_df['actualQtyUsedKg']
            
            model = Ridge(alpha=1.0)
            model.fit(X_train, y_train)

            # Target week input features
            target_week_number = pd.to_datetime(week_start_date).isocalendar().week
            
            target_menu_query = text("""
                SELECT COUNT(wm."recipeId")
                FROM "WeeklyMenu" wm
                JOIN "RecipeIngredient" ri ON wm."recipeId" = ri."recipeId"
                WHERE ri."ingredientId" = :ingredient_id
                  AND wm."weekStartDate" = :week_start_date
            """)
            target_menu_count = db.execute(target_menu_query, {"ingredient_id": ing_id, "week_start_date": week_start_date}).scalar() or 0

            X_target = pd.DataFrame([{
                'activeUserCount': active_user_count,
                'menu_count': target_menu_count,
                'is_popular': 1,
                'week_number': target_week_number
            }])
            
            ridge_prediction = model.predict(X_target)[0]
            if ridge_prediction < 0:
                ridge_prediction = 0
                
            # MAPE confidence score
            hist_df['mape'] = np.abs((hist_df['actualQtyUsedKg'] - hist_df['predictedQtyKg']) / hist_df['actualQtyUsedKg'])
            hist_df.replace([np.inf, -np.inf], np.nan, inplace=True)
            avg_mape = hist_df['mape'].mean()
            if pd.isna(avg_mape):
                avg_mape = 0.4
            confidence_score = max(0.0, 1.0 - avg_mape)

        # --- Net-Aware Demand Calculation ---
        current_stock = float(supply._mapping.get("current_stock_kg", 0.0) or 0.0)
        gross_demand = max(baseline, ridge_prediction)
        # Safety stock: 10% dari gross demand (atau minimal 0.2 kg jika ada kebutuhan)
        safety_stock = max(0.2, gross_demand * 0.10) if gross_demand > 0 else 0.0
        net_deficit = (gross_demand + safety_stock) - current_stock

        # --- Zero-Stock Guarantee ---
        # Jika stok gudang = 0 kg, bahan baku WAJIB masuk forecast untuk dibeli,
        # minimal sebesar safety stock minimum (0.2 kg) agar tidak pernah terlewat.
        # Ini memastikan bahan dengan stok habis tidak pernah menghasilkan 0.0 rekomendasi.
        is_zero_stock = current_stock <= 0.0
        is_chosen_farmer = chosen_farmer[ing_id][0] == supply._mapping["farmerId"]

        if not is_chosen_farmer:
            # Petani bukan yang dipilih untuk bahan ini, skip
            final_prediction = 0.0
        elif net_deficit > 0:
            # Kebutuhan normal: stok tidak cukup menutup demand + safety stock
            final_prediction = net_deficit
        elif is_zero_stock:
            # Stok habis total tapi tidak ada demand tercatat:
            # gunakan safety stock minimum sebagai rekomendasi beli awal
            if gross_demand > 0:
                final_prediction = safety_stock
            else:
                # Tidak ada demand sama sekali: rekomendasikan safety stock minimum 0.2 kg
                final_prediction = 0.2
        else:
            # Stok mencukupi, tidak perlu beli
            final_prediction = 0.0
        
        forecasts.append({
            "ingredient_id": ing_id,
            "ingredient_name": supply._mapping["ingredient_name"],
            "farmer_id": supply._mapping["farmerId"],
            "farmer_name": supply._mapping["farmer_name"],
            "farmer_region": supply._mapping["farmer_region"],
            "gross_demand_kg": round(float(gross_demand), 2),
            "current_stock_kg": round(float(current_stock), 2),
            "safety_stock_kg": round(float(safety_stock), 2),
            "predicted_qty_kg": round(float(final_prediction), 2),
            "confidence_score": round(float(confidence_score), 2),
            "min_order_kg": float(supply._mapping["minOrderKg"]),
            "price_per_kg": float(supply._mapping["pricePerKg"]),
            "total_price": round(float(final_prediction) * float(supply._mapping["pricePerKg"]), 2)
        })

    return {
        "active_user_count": active_user_count,
        "forecasts": forecasts
    }
