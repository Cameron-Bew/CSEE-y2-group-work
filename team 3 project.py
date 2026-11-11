# functionality for inserting data about the child

from datetime import date, datetime, timedelta
from storage.database import initialise_database
from storage.sleep import save_sleep

#sleep feature
def sleep(child_id, sleep_date, sleep_type):
    sleepData = []
    thisSleepData = {}

    valid1 = False

    while not valid1:
        try:
            start_time = input("Enter the time your child went to bed (HH:MM): ")
            start = datetime.strptime(start_time, "%H:%M")

            valid1 = True

        except ValueError:
            print("Please enter a valid time.")
    thisSleepData["Start Time"] = start_time

    valid2 = False
    while not valid2:
        try:
            end_time = input("Enter the time your child woke up (HH:MM): ")
            end = datetime.strptime(end_time, "%H:%M")
            valid2 = True
        except ValueError:
            print("Please enter a valid time.")

    thisSleepData["End time"] = end_time

    start = datetime.combine(sleep_date, start.time())
    end = datetime.combine(sleep_date, end.time())

    if end == start:
        raise ValueError("Start and end times must differ.")

    if end < start:
        end += timedelta(days=1)

    sleep_id = save_sleep(
        child_id=child_id,
        start_datetime=start.strftime("%Y-%m-%d %H:%M"),
        end_datetime=end.strftime("%Y-%m-%d %H:%M"),
        sleep_type=sleep_type,
    )
    print(f"Saved sleep record {sleep_id}.")
    
    duration = end - start

    total_seconds = duration.total_seconds()

    hours = int(total_seconds // 3600)
    minutes = int((total_seconds % 3600) // 60)

    sleep_duration = f"{hours} hours and {minutes} minutes"

    thisSleepData["Duration"] = sleep_duration

    sleepData.append(thisSleepData)

    return sleepData

if __name__ == "__main__":
    initialise_database()
    child_id = int(input("Existing child ID: "))
    sleep_date = date.fromisoformat(input("Sleep start date (YYYY-MM-DD): ").strip())
    sleep_type = input("Sleep type (nap or night): ").strip().lower()
    print(sleep(child_id, sleep_date, sleep_type))