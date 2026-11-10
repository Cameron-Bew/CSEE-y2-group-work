from contextlib import closing
from pathlib import Path

from storage.database import get_connection, initialise_database



def delete():
    demo_path = Path(__file__).resolve().parent / "storage_demo.db"
    initialise_database(demo_path)
    """ Start connection with database
     
     While loop for user input to find ID to delete. Integer value must be entered.
     SQL search query to find if ID is in database.
     Fetches result and deletes ID in both children and sleep records database if it matches input.
     """

    with closing(get_connection(demo_path)) as connection:
        while True:
            try:
                id_input =  int(input("Enter id: "))
                record = connection.execute(f"SELECT id FROM children WHERE id = {id_input}")
                result = record.fetchall()
                results = [row[0] for row in result]

                if results:
                    print("ID:", {id_input}, "successfully deleted!")
                    break
                else:
                    print("ID:", {id_input}, "does not exist!")

            except ValueError:
                print("Please enter an integer")



        connection.execute("DELETE FROM sleep_records WHERE child_id = ?", (id_input,))
        connection.execute("DELETE FROM children WHERE id = ?", (id_input,))
        connection.commit()


delete()