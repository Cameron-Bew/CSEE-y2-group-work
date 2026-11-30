# functionality for adding a child profile

import sqlite3
import sys
from datetime import date
from pathlib import Path

# Let this script find the "storage" package when run directly,
# because the "inserting data" folder is not a Python package.
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from storage.database import initialise_database
from storage.children import save_child
from storage.growth import save_growth


# Same options as the "Add a child" form in the front end
SEX_OPTIONS = ["Female", "Male", "Prefer not to say"]


def ask_name():
    while True:
        name = input("Enter the child's name: ").strip()
        if name:
            return name
        print("Name cannot be empty.")


def ask_sex():
    while True:
        answer = input("Enter the child's sex (Female, Male, Prefer not to say): ").strip().lower()
        for option in SEX_OPTIONS:
            if answer == option.lower():
                return option
        print("Please enter Female, Male or Prefer not to say.")


def ask_date_of_birth():
    while True:
        text = input("Enter the child's date of birth (YYYY-MM-DD): ").strip()
        try:
            birth_date = date.fromisoformat(text)
        except ValueError:
            print("Please enter a valid date in YYYY-MM-DD format.")
            continue

        if birth_date > date.today():
            print("Date of birth cannot be in the future.")
            continue

        return birth_date.isoformat()


def ask_optional_number(prompt, minimum, maximum):
    """Ask for a positive number. Pressing Enter skips it and returns None."""
    while True:
        text = input(prompt).strip()
        if text == "":
            return None
        try:
            value = float(text)
        except ValueError:
            print("Please enter a number, or press Enter to skip.")
            continue

        if minimum <= value <= maximum:
            return value
        print(f"Please enter a number between {minimum} and {maximum}.")


def calculate_age(date_of_birth):
    """Return the child's age as text, e.g. '1 year, 3 months'."""
    birth = date.fromisoformat(date_of_birth)
    today = date.today()

    months = (today.year - birth.year) * 12 + (today.month - birth.month)
    if today.day < birth.day:
        months -= 1

    if months < 1:
        days = (today - birth).days
        return f"{days} day{'s' if days != 1 else ''}"

    years, months = divmod(months, 12)
    parts = []
    if years:
        parts.append(f"{years} year{'s' if years != 1 else ''}")
    if months:
        parts.append(f"{months} month{'s' if months != 1 else ''}")
    return ", ".join(parts)


def add_child():
    """Ask for a child's details, save them and return the new child ID."""
    print("\n--- Add a child ---")
    name = ask_name()
    sex = ask_sex()
    date_of_birth = ask_date_of_birth()

    # Height and weight are optional, but must be given together
    # (they are saved as the child's first growth measurement).
    while True:
        height_cm = ask_optional_number("Enter height in cm (press Enter to skip): ", 30, 200)
        weight_kg = ask_optional_number("Enter weight in kg (press Enter to skip): ", 1, 100)
        if (height_cm is None) == (weight_kg is None):
            break
        print("Enter both height and weight, or leave both empty.")

    try:
        child_id = save_child(name=name, sex=sex, date_of_birth=date_of_birth)

        if height_cm is not None:
            save_growth(
                child_id=child_id,
                measured_on=date.today().isoformat(),
                height_cm=height_cm,
                weight_kg=weight_kg,
            )
    except (ValueError, sqlite3.Error) as error:
        print(f"Child could not be saved: {error}")
        return None

    print(f"\nSaved {name} (ID {child_id}), age {calculate_age(date_of_birth)}.")
    return child_id


def add_children():
    """Add children one after another until the user says no."""
    added_ids = []

    while True:
        child_id = add_child()
        if child_id is not None:
            added_ids.append(child_id)

        again = input("\nWould you like to add another child? (y/n): ").strip().lower()
        if again not in ("y", "yes"):
            break

    return added_ids


if __name__ == "__main__":
    initialise_database()
    ids = add_children()
    print(f"\nChildren added: {ids}")
