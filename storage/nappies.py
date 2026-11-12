from contextlib import closing
from datetime import datetime

from .database import DATABASE_PATH, get_connection


def save_nappy(child_id, changed_at, nappy_type, db_path=DATABASE_PATH):
    """Save a nappy change and return its generated ID.

    changed_at must use YYYY-MM-DD HH:MM.
    Invalid input raises ValueError. Database failures, including an unknown
    child ID, raise sqlite3.Error.
    """
    if type(child_id) is not int or child_id <= 0:
        raise ValueError("Child ID must be a positive integer.")

    if nappy_type not in ("wet", "soiled", "mixed", "dry"):
        raise ValueError("Nappy type must be 'wet', 'soiled', 'mixed', or 'dry'.")

    time_format = "%Y-%m-%d %H:%M"
    if not isinstance(changed_at, str):
        raise ValueError("Enter a valid change time in YYYY-MM-DD HH:MM format.")
    try:
        change_time = datetime.strptime(changed_at, time_format)
    except ValueError:
        raise ValueError(
            "Enter a valid change time in YYYY-MM-DD HH:MM format."
        ) from None
    if change_time.strftime(time_format) != changed_at:
        raise ValueError("Change time must use YYYY-MM-DD HH:MM format.")

    with closing(get_connection(db_path)) as connection:
        with connection:
            cursor = connection.execute(
                """
                INSERT INTO nappy_records (child_id, changed_at, nappy_type)
                VALUES (?, ?, ?)
                """,
                (child_id, changed_at, nappy_type),
            )
            return cursor.lastrowid
