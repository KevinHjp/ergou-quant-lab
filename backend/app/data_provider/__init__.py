"""Multi-source real market data provider package (inspired by ZhuLinsen/daily_stock_analysis failover pattern)."""

from .manager import data_manager

__all__ = ["data_manager"]
