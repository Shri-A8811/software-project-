from sqlalchemy import create_engine, event, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import declarative_base, sessionmaker
from app.core.config import settings

database_url = settings.DATABASE_URL
if database_url.startswith("postgres://"):
    database_url = database_url.replace("postgres://", "postgresql://", 1)

connect_args = {}
if database_url.startswith("sqlite"):
    connect_args = {"check_same_thread": False}

engine = create_engine(
    database_url,
    connect_args=connect_args,
    pool_pre_ping=True,
)


@event.listens_for(Engine, "connect")
def _set_sqlite_pragmas(dbapi_connection, connection_record):
    if database_url.startswith("sqlite"):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA busy_timeout=5000")
        cursor.execute("PRAGMA synchronous=NORMAL")
        cursor.close()


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def ensure_schema_columns(target_engine: Engine) -> None:
    """Safely adds newly introduced columns when running against an existing SQLite DB."""
    if not str(target_engine.url).startswith("sqlite"):
        return

    expected_columns = {
        "crop_categories": [
            ("perishability_tier", "VARCHAR(30) NOT NULL DEFAULT 'Medium'"),
        ],
        "harvests": [
            ("quantity_kg", "FLOAT"),
        ],
        "machines": [
            ("operating_window_start", "VARCHAR(10) NOT NULL DEFAULT '08:00'"),
            ("operating_window_end", "VARCHAR(10) NOT NULL DEFAULT '18:00'"),
        ],
        "maintenance_tasks": [
            ("fault_category", "VARCHAR(100) NOT NULL DEFAULT 'Mechanical'"),
            ("resource_requirements", "TEXT"),
            ("estimated_repair_minutes", "INTEGER NOT NULL DEFAULT 120"),
            ("reported_by_user_id", "INTEGER"),
        ],
        "schedule_items": [
            ("waiting_minutes", "INTEGER NOT NULL DEFAULT 0"),
            ("predicted_spoilage_pct", "FLOAT NOT NULL DEFAULT 0.0"),
            ("spoilage_risk_level", "VARCHAR(20) NOT NULL DEFAULT 'Low'"),
        ],
    }

    with target_engine.begin() as conn:
        for table_name, cols in expected_columns.items():
            table_exists = conn.execute(
                text("SELECT name FROM sqlite_master WHERE type='table' AND name=:t"),
                {"t": table_name},
            ).fetchone()
            if not table_exists:
                continue
            existing = {
                row[1]
                for row in conn.execute(text(f"PRAGMA table_info({table_name})")).fetchall()
            }
            for col_name, col_def in cols:
                if col_name not in existing:
                    conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_def}"))

        # Backfill quantity_kg for legacy harvest rows where NULL
        conn.execute(
            text(
                """
                UPDATE harvests
                SET quantity_kg = CASE
                    WHEN LOWER(unit) IN ('quintals', 'quintal', 'qtl') THEN quantity * 100.0
                    WHEN LOWER(unit) IN ('tons', 'ton', 'tonnes', 'tonne', 'mt') THEN quantity * 1000.0
                    WHEN LOWER(unit) IN ('crates', 'crate') THEN quantity * 25.0
                    ELSE quantity
                END
                WHERE quantity_kg IS NULL
                """
            )
        )
