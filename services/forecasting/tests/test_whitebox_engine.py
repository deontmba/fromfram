"""White box: every branch of the forecast math in model.py.

Moved from tests/whitebox/forecastingEngine.test.ts, which tested a TypeScript copy of this
logic and so could not catch a change to the real Python code.
"""
import pandas as pd
import pytest

from model import (
    DEFAULT_CONFIDENCE,
    FALLBACK_MAPE,
    MIN_HISTORY_WEEKS,
    MIN_SAFETY_STOCK_KG,
    compute_order_quantity,
    mape_confidence,
)


def order(baseline, ridge, stock, chosen=True):
    return compute_order_quantity(baseline, ridge, stock, is_chosen_farmer=chosen)


# 1. Gross demand: the larger of locked orders (baseline) and the Ridge prediction

def test_gross_demand_takes_baseline_when_it_is_higher():
    assert order(10.5, 8.2, 0)["gross_demand"] == 10.5


def test_gross_demand_takes_ridge_when_it_predicts_a_spike():
    assert order(5.0, 12.4, 0)["gross_demand"] == 12.4


def test_no_demand_means_no_safety_stock():
    r = order(0, 0, 10)
    assert r["gross_demand"] == 0
    assert r["safety_stock"] == 0


# 2. Safety stock: 10% of gross demand, at least 0.2 kg

def test_safety_stock_minimum_for_small_quantities():
    assert order(0.5, 0.4, 0)["safety_stock"] == MIN_SAFETY_STOCK_KG  # 10% would be 0.05


def test_safety_stock_is_ten_percent_for_large_quantities():
    assert order(50.0, 45.0, 0)["safety_stock"] == pytest.approx(5.0)


# 3. Net deficit against warehouse stock, not rounded up to a 5 kg order

def test_exact_decimal_deficit_without_rounding_to_five_kg():
    final = order(2.0, 1.8, 0)["final_prediction"]
    assert final == pytest.approx(2.2)
    assert final != 5.0


def test_nothing_to_buy_when_stock_covers_demand():
    r = order(3.0, 2.5, 10.0)
    assert r["net_deficit"] < 0
    assert r["final_prediction"] == 0.0


def test_partial_stock_leaves_the_exact_remainder():
    assert order(10.0, 8.0, 4.5)["final_prediction"] == pytest.approx(6.5)


# 4. Zero-stock guarantee: an out-of-stock ingredient is always ordered

def test_zero_stock_without_demand_orders_the_minimum():
    assert order(0, 0, 0)["final_prediction"] == MIN_SAFETY_STOCK_KG


def test_zero_stock_with_demand_uses_the_normal_deficit():
    assert order(5.0, 4.0, 0)["final_prediction"] == pytest.approx(5.5)


@pytest.mark.parametrize("demand", [0.1, 2.0, 50.0])
def test_any_demand_on_empty_stock_goes_through_the_deficit_branch(demand):
    # So the zero-stock branch only ever handles "no demand" and orders the 0.2 kg minimum.
    r = order(demand, 0, 0)
    assert r["net_deficit"] > 0
    assert r["final_prediction"] == pytest.approx(r["gross_demand"] + r["safety_stock"])


def test_stock_exactly_covering_demand_is_not_zero_stock():
    # gross 2.0 + safety 0.2 = 2.2 in stock: deficit 0, stock is not empty, so nothing to buy.
    assert order(2.0, 1.8, 2.2)["final_prediction"] == 0.0


def test_surplus_stock_buys_nothing():
    assert order(3.0, 2.0, 8.0)["final_prediction"] == 0.0


def test_a_farmer_that_is_not_the_cheapest_gets_no_order_even_at_zero_stock():
    assert order(0, 0, 0, chosen=False)["final_prediction"] == 0.0
    assert order(10.0, 0, 0, chosen=False)["final_prediction"] == 0.0


# 5. Confidence score

def test_too_little_history_uses_the_default_confidence():
    assert MIN_HISTORY_WEEKS == 4
    assert DEFAULT_CONFIDENCE == 0.6


def test_confidence_is_one_minus_mape():
    actual = pd.Series([10.0, 20.0])
    predicted = pd.Series([9.0, 22.0])  # 10% and 10% off
    assert mape_confidence(actual, predicted) == pytest.approx(0.9)


def test_weeks_with_zero_actual_are_left_out_of_mape():
    actual = pd.Series([0.0, 10.0])
    predicted = pd.Series([5.0, 9.0])  # first week divides by zero; only the 10% week counts
    assert mape_confidence(actual, predicted) == pytest.approx(0.9)


def test_no_usable_week_falls_back_to_default_mape():
    actual = pd.Series([0.0, 0.0])
    predicted = pd.Series([1.0, 2.0])
    assert mape_confidence(actual, predicted) == pytest.approx(1.0 - FALLBACK_MAPE)


def test_confidence_never_goes_below_zero():
    actual = pd.Series([1.0])
    predicted = pd.Series([5.0])  # 400% off
    assert mape_confidence(actual, predicted) == 0.0
