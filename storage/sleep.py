from contextlib import closing
from datetime import datetime

from .database import DATABASE_PATH, get_connection

def save_sleep(
    child_id,
    start_datetime,
    end_datetime,
    sleep_type,
    db_path=DATABASE_PATH,
):
    """
    Save a sleep session and return its generated ID.

    Dates and times must use YYYY-MM-DD HH:MM.
    sleep_type must be 'nap' or 'night'.

    Invalid input raises ValueError.
    Database failures raise sqlite3.Error.
    """
    if type(child_id) is not int or child_id <= 0:
        raise ValueError("Child ID must be a positive integer.")

    if sleep_type not in ("nap", "night"):
        raise ValueError("Sleep type must be 'nap' or 'night'.")

    time_format = "%Y-%m-%d %H:%M"

    if not isinstance(start_datetime, str) or not isinstance(
        end_datetime, str
    ):
        raise ValueError("Sleep dates and times must be text.")

    try:
        start = datetime.strptime(start_datetime, time_format)
        end = datetime.strptime(end_datetime, time_format)
    except ValueError:
        raise ValueError(
            "Enter valid sleep dates and times in YYYY-MM-DD HH:MM format."
        ) from None

    if (
        start.strftime(time_format) != start_datetime
        or end.strftime(time_format) != end_datetime
    ):
        raise ValueError("Sleep dates and times must use YYYY-MM-DD HH:MM.")

    if end <= start:
        raise ValueError("Sleep end must be after sleep start.")

    with closing(get_connection(db_path)) as connection:
        with connection:
            cursor = connection.execute(
                """
                INSERT INTO sleep_records (
                    child_id,
                    start_datetime,
                    end_datetime,
                    sleep_type
                )
                VALUES (?, ?, ?, ?)
                """,
                (
                    child_id,
                    start_datetime,
                    end_datetime,
                    sleep_type,
                ),
            )

            sleep_id = cursor.lastrowid

    return sleep_id