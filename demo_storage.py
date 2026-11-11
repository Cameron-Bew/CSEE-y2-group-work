from contextlib import closing
from pathlib import Path

from storage.database import get_connection, initialise_database
from storage.children import save_child
from storage.sleep import save_sleep


def main():
    demo_path = Path(__file__).resolve().parent / "storage_demo.db"

    initialise_database(demo_path)

    child_id = save_child(
        name="Alex",
        sex="Male",
        date_of_birth="2025-03-12",
        db_path=demo_path,
    )

    print(f"Saved child with ID: {child_id}")


    start_datetime = input("Sleep start (YYYY-MM-DD HH:MM): ").strip()
    end_datetime = input("Sleep end (YYYY-MM-DD HH:MM): ").strip()
    sleep_type = input("Sleep type (nap or night): ").strip().lower()

    try:
        sleep_id = save_sleep(
            child_id=child_id,
            start_datetime=start_datetime,
            end_datetime=end_datetime,
            sleep_type=sleep_type,
            db_path=demo_path,
        )
    except ValueError as error:
        print(f"Sleep record could not be saved: {error}")
        return
    
    print(f"Saved sleep with ID: {sleep_id}")

    with closing(get_connection(demo_path)) as connection:
        children = connection.execute(
            """
            SELECT id, name, sex, date_of_birth
            FROM children
            ORDER BY id
            """
        ).fetchall()

        sleep_records = connection.execute(
            """
            SELECT id, child_id, start_datetime, end_datetime, sleep_type
            FROM sleep_records
            ORDER BY id
            """
        ).fetchall()

    print("\nChildren:")
    for child in children:
        print(child)

    print("\nSleep records:")
    for record in sleep_records:
        print(record)


if __name__ == "__main__":
    main()