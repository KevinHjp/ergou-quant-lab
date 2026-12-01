"""Core configuration for ERGOU QUANT V1.0 Backend."""

import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
_env_data_dir = os.getenv("ERGOU_DATA_DIR", "").strip()
DATA_DIR = Path(_env_data_dir) if _env_data_dir else (BASE_DIR / "data")
DATA_DIR.mkdir(parents=True, exist_ok=True)
DB_PATH = DATA_DIR / "ergou_quant.db"

APP_NAME = "ERGOU QUANT · 二狗量化实验室"
APP_VERSION = "V1.0.0"

USD_CNY_RATE = 7.1850
HKD_CNY_RATE = 0.9235

DEFAULT_UNIVERSE_STATS = {
    "total_catalog": 10872,
    "qualified_21d": 10172,
    "cn_stocks": 5549,
    "us_stocks": 4623,
    "cn_daily_bars_wan": 719.43,
    "us_eodhd_bars_wan": 256.41,
    "registered_factors": 148,
    "registered_strategies": 36,
}
