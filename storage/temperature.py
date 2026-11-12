from contextlib import closing
from datetime import datetime
from math import isfinite

from .database import DATABASE_PATH, get_connection


def save_temperature(child_id, measured_at, temperature, unit, db_path=DATABASE_PATH):
    """Save a temperature reading and return its generated ID.

    measured_at uses YYYY-MM-DD HH:MM. unit is 'C' or 'F'.
    Invalid input raises ValueError. An unknown child ID raises
    sqlite3.IntegrityError.
    """
    if type(child_id) is not int or child_id <= 0:
        raise ValueError("Child ID must be a positive integer.")

    if unit not in ("C", "F"):
        raise ValueError("Temperature unit must be 'C' or 'F'.")

    if type(temperature) not in (int, float):
        raise ValueError("Temperature must be a finite number.")
    try:
        reading = float(temperature)
    except OverflowError:
        raise ValueError("Temperature must be a finite number.") from None
    if not isfinite(reading):
        raise ValueError("Temperature must be a finite number.")

    time_format = "%Y-%m-%d %H:%M"
    if not isinstance(measured_at, str):
        raise ValueError("Enter a valid measurement time in YYYY-MM-DD HH:MM format.")
    try:
        measurement_time = datetime.strptime(measured_at, time_format)
    except ValueError:
        raise ValueError(
            "Enter a valid measurement time in YYYY-MM-DD HH:MM format."
        ) from None
    if measurement_time.strftime(time_format) != measured_at:
        raise ValueError("Measurement time must use YYYY-MM-DD HH:MM.")

    with closing(get_connection(db_path)) as connection:
        with connection:
            cursor = connection.execute(
                """
                INSERT INTO temperature_records (child_id, measured_at, temperature, unit)
                VALUES (?, ?, ?, ?)
                """,
                (child_id, measured_at, reading, unit),
            )
            return cursor.lastrowid
