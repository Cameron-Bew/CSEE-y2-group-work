#functionality for inputting feeding data

from datetime import date, datetime, timedelta

def feeding():

    feed_data = []

    valid = False

    while not valid:

        try:
            feed_time = input("Enter the time that your child ate (HH:MM): ")
            time1 = datetime.strptime(feed_time, "%H:%M")
            valid = True

        except ValueError:
            print("Please enter a valid time.")

    feed_category = ["Cow Milk", "Breast Milk", "Formula"]

    # if child's age is less than 6 months:

    feed_type1 = input("Enter the type of food the child had (Cow Milk, Breast Milk, Formula): ").title()

    while feed_type1 not in feed_category:

        print("Please enter a valid food category.")
        feed_type1 = input("Enter the type of food the child had (Cow Milk, Breast Milk, Formula): ").title()

    # if child's age is greater than 6 months:

    feed_type2 = input("Enter what food the child had: ")

    quantity = {"None" : 0, "Some" : 0.25, "Half" : 0.5, "Most" : 0.75, "All" : 1.0}

    feed_amount = float(input("Enter the proportion of food consumed (None = 0, Some = 0.25, Half = 0.5, Most = 0.75, All = 1): "))

    while feed_amount not in quantity.values():
        print("Please enter a valid quantity.")
        feed_amount = float(input("Enter the proportion of food consumed (None = 0, Some = 0.25, Half = 0.5, Most = 0.75, All = 1): "))


    print("Please enter a valid number")

    feed_data.append({
        "time": feed_time,
        "type of baby food": feed_type1,
        "type of food": feed_type2,
        "amount": feed_amount,
    })

    return feed_data

print(feeding())