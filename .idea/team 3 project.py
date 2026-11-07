# functionality for inserting data about the child

from datetime import datetime, timedelta

#sleep feature
def sleep():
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

    if end <= start:
        end += timedelta(days = 1)

    duration = end - start

    total_seconds = duration.total_seconds()

    hours = int(total_seconds // 3600)
    minutes = int((total_seconds % 3600) // 60)

    sleep_duration = f"{hours} hours and {minutes} minutes"

    thisSleepData["Duration"] = sleep_duration

    sleepData.append(thisSleepData)

    return sleepData

# print(sleep())