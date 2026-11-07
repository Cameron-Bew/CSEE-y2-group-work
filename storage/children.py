from contextlib import closing
from datetime import date

from .database import DATABASE_PATH, get_connection

def save_child(name, sex, date_of_birth, db_path=DATABASE_PATH):
    """
    Save a child and return its generated ID.

    date_of_birth must be a string formatted as YYYY-MM-DD.
    Invalid input raises ValueError.
    Database failures raise sqlite3.Error.
    """
    if not isinstance(name, str) or not name.strip():
        raise ValueError("Child name must not be empty.")

    if not isinstance(sex, str) or not sex.strip():
        raise ValueError("Sex must not be empty.")

    if not isinstance(date_of_birth, str):
        raise ValueError("Date of birth must be text in YYYY-MM-DD format.")

    try:
        birth_date = date.fromisoformat(date_of_birth)
    except ValueError:
        raise ValueError(
            "Date of birth must be a valid date in YYYY-MM-DD format."
        ) from None

    if birth_date.isoformat() != date_of_birth:
        raise ValueError("Date of birth must use YYYY-MM-DD format.")

    if birth_date > date.today():
        raise ValueError("Date of birth cannot be in the future.")

    with closing(get_connection(db_path)) as connection:
        with connection:
            cursor = connection.execute(
                """
                INSERT INTO children (name, sex, date_of_birth)
                VALUES (?, ?, ?)
                """,
                (name.strip(), sex.strip(), birth_date.isoformat()),
            )

            child_id = cursor.lastrowid

    return child_id
