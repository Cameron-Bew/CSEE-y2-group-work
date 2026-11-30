import sqlite3
from contextlib import closing
from pathlib import Path


DATABASE_PATH = Path(__file__).resolve().parent.parent / "childcare.db"


def get_connection(db_path=DATABASE_PATH):
    """Open a database connection and enable relationship checks."""
    connection = sqlite3.connect(db_path)

    try:
        connection.execute("PRAGMA foreign_keys = ON")
    except sqlite3.Error:
        connection.close()
        raise

    return connection


def initialise_database(db_path=DATABASE_PATH):
    """Create the storage tables if they do not already exist."""
    with closing(get_connection(db_path)) as connection:
        with connection:
            connection.execute("""
                CREATE TABLE IF NOT EXISTS children (
                    id INTEGER PRIMARY KEY,
                    name TEXT NOT NULL CHECK (length(trim(name)) > 0),
                    sex TEXT NOT NULL CHECK (length(trim(sex)) > 0),
                    date_of_birth TEXT NOT NULL
                )
            """)

            connection.execute("""
                CREATE TABLE IF NOT EXISTS sleep_records (
                    id INTEGER PRIMARY KEY,
                    child_id INTEGER NOT NULL,
                    start_datetime TEXT NOT NULL,
                    end_datetime TEXT NOT NULL,
                    sleep_type TEXT NOT NULL
                        CHECK (sleep_type IN ('nap', 'night')),
                    CHECK (end_datetime > start_datetime),
                    FOREIGN KEY (child_id) REFERENCES children(id)
                )
            """)

            connection.execute("""
                CREATE TABLE IF NOT EXISTS nappy_records (
                    id INTEGER PRIMARY KEY,
                    child_id INTEGER NOT NULL,
                    changed_at TEXT NOT NULL,
                    nappy_type TEXT NOT NULL
                        CHECK (nappy_type IN ('wet', 'soiled', 'mixed', 'dry')),
                    FOREIGN KEY (child_id) REFERENCES children(id)
                )
            """)

            connection.execute("""
                CREATE TABLE IF NOT EXISTS temperature_records (
                    id INTEGER PRIMARY KEY,
                    child_id INTEGER NOT NULL,
                    measured_at TEXT NOT NULL,
                    temperature REAL NOT NULL,
                    unit TEXT NOT NULL CHECK (unit IN ('C', 'F')),
                    FOREIGN KEY (child_id) REFERENCES children(id)
                )
            """)

            connection.execute("""
                CREATE TABLE IF NOT EXISTS growth_records (
                    id INTEGER PRIMARY KEY,
                    child_id INTEGER NOT NULL,
                    measured_on TEXT NOT NULL,
                    height_cm REAL NOT NULL CHECK (height_cm > 0),
                    weight_kg REAL NOT NULL CHECK (weight_kg > 0),
                    FOREIGN KEY (child_id) REFERENCES children(id)
                )
            """)

            connection.execute("""
                CREATE TABLE IF NOT EXISTS feeding_records (
                id INTEGER PRIMARY KEY,
                child_id INTEGER NOT NULL REFERENCES children(id),
                fed_at TEXT NOT NULL,
                milk_type TEXT,
                volume_ml REAL,
                food_name TEXT,
                portion_eaten REAL,

                CHECK (
                    (
                        milk_type IS NOT NULL
                        AND milk_type IN ('Cow Milk', 'breast_milk', 'formula')
                        AND volume_ml IS NOT NULL AND volume_ml > 0
                        AND food_name IS NULL AND portion_eaten IS NULL
                    )
                    OR
                    (
                        milk_type IS NULL AND volume_ml IS NULL
                        AND food_name IS NOT NULL
                        AND length(trim(food_name)) > 0
                        AND portion_eaten IS NOT NULL
                        AND portion_eaten IN (0, 0.25, 0.5, 0.75, 1)
                    )
                )
                )
         """      )
