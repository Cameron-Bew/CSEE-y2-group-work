# Requirements and Risk Assessment

# Requirements

Our project is a child health and wellbeing tracker for parents and caregivers. The minimum viable product (MVP) brings a child's everyday records together so that users can review routines and changes over time. The main areas are child profiles, feeding, sleep, nappy changes, temperature, medication and growth.

The six stories below describe the main needs we are working towards for the MVP and are linked to sprint #24075. The full backlog is held in the [Tuleap user-story tracker](https://csee-tuleap.essex.ac.uk/plugins/tracker/?tracker=7140).

## Functional requirements

All six stories are **unassigned**. We have chosen to leave these broad stories unassigned because they describe needs that span several parts of the application. All six remain **Todo**, as the complete product has yet to be completed.

### 1. Track multiple children — #28118

“As a babysitter, I want to easily track the many children under my care, in order to ensure their wellbeing when it is difficult to keep track of so many children on my own.”

The user needs to create a profile for each child and move between profiles. The selected child's name should remain visible when entering or reviewing information. Each record must stay linked to the correct child.

We will complete this by creating two child profiles, adding different records to each and switching between them. Each profile should show only its own records.

### 2. Record feeding habits — #28119

“As a father, I want to track my son's feeding habits, in order to keep a record of his favourite foods and check that he is getting his proper calorie intake.”

We want parents to be able to review what their child has eaten and how much they have consumed. Our feeding feature records milk volume and food portions. A milk entry needs a date, time, milk type and volume in millilitres. A solid-food entry needs a date, time, food name and the amount eaten.

The portion options are none, some, half, most and all, represented by 0, 0.25, 0.5, 0.75 and 1. Acceptance checks will cover saving both types of entry and retrieving the values accurately. A calorie calculation would require additional nutritional information.

### 3. Monitor sleep — #28120

“As a parent, I want to monitor my child's sleep, in order to detect any unusual sleep patterns.”

The user needs to record both naps and night sleep, including their start and end dates and times. The application should calculate the duration and allow the user to review previous sessions.

We will test a daytime nap and an overnight session that crosses midnight. Both should produce the correct positive duration and remain available in the child's history.

### 4. Keep track of health alongside work — #28123

“As a single working parent, I want to be able to stay on top of my work and my child's health at the same time, in order to make sure neither is neglected.”

The application should make routine information easy to enter and find. The features supporting this story include nappy records, temperature readings and medication logs.

Nappy entries need a date, time and type of wet, soiled, mixed or dry. Temperature entries need a date, time, value and Celsius or Fahrenheit unit. Medication entries need a date, time, medicine name, reason, amount and unit. We will check that these values are saved against the selected child and displayed clearly in their history.

### 5. Review eating patterns — #28124

“As a mother of three young children, I want to track their eating patterns, in order to take the necessary action to improve their health in the long term.”

The user should be able to review feeding history separately for each child. Summaries should show recorded milk volumes and solid-food portions over the selected period. Any favourite-food ranking should be based on a clear calculation from the stored food and portion records.

We will check summaries against a small set of known entries so that daily totals and averages can be calculated independently and compared with the application's results.

### 6. Review children's health over time — #28127

“As a father who works full time, I want to keep track of my children's health at all times, in order to better my relationship with them.”

The user needs an accessible history of each child's health records. Growth entries should include the measurement date, height and weight, with clear units. Historical views and reports should identify the child and the period being displayed.

We will check that recorded measurements appear in the correct order and that changing the selected child updates the history. Our wider design also includes daily reports and weekly growth entries.

## Non-functional requirements

- The app should be easy to use. Each form should have clear labels and show which child we are adding information for. We will try the forms with incorrect inputs to check that the error messages make sense.
- Saved entries should still be there after closing and reopening the app. We will add a few records, restart it and check that the details are the same.
- Each child's records should stay with their profile. We will switch between two children and check that their information stays separate. The app should also reject entries for a child who does not exist.
- Dates, times and units should be displayed consistently across the forms, history and reports. We will compare the same entry in each view.
- Deleting a child should also delete their related records. If something goes wrong during deletion, the database should keep the original records together. We will test this with a child who has entries in each feature.
- We should only collect information needed for the app. We will review the fields we ask users to fill in and record our security and privacy work in Tuleap.

## Additional requirement modelling

### Use case — Adding a record

- A parent or caregiver selects a child who already has a profile.
- They open the form for the information they want to add, such as a sleep session or a feeding entry.
- They fill in the details and submit the form.
- The app checks the details, saves the entry under that child and shows it in their history.
- If a value is missing or incorrect, the app explains what needs changing so the user can fix it.
- If the entry cannot be saved, the app tells the user and lets them try again.
- After a successful save, the user should be able to find the entry again with the date and units they entered.

### Feeding entry rules

- For a milk feed, the user needs to select a milk type and enter an amount greater than zero.
- For solid food, the user needs to enter the food name and choose how much was eaten.
- Each entry should contain either milk or solid-food details. If both are entered, the app should ask the user to choose one.
- Missing or incorrect values should produce an error message so the user can correct them.
- The entry can only be saved against a child who exists in the app.

## Risk Assessment

We have added three risks to the [Tuleap risk tracker](https://csee-tuleap.essex.ac.uk/plugins/tracker/?tracker=7137). All three are In progress, but we have not started the mitigation work yet.

### Security risk — #28141

- The concern recorded in Tuleap is “we would need to develop the program with security in mind, people may have ethical concerns if their child's data isn't secured and well managed”. This is currently in the mitigation field, while the description is empty.
- We need to think about how children's information is stored and who can access it. Poor handling of this data could affect families' privacy and their trust in the app.
- The likelihood is **Possible** and the impact is **Moderate**.
- **Dhananjay Achall (da23501)** owns this risk. Its status is **In progress**, and mitigation work has not started.
- A proposed next step is for Dhananjay to review what information we store, where it is kept and how access is controlled. We can then agree what protection measures and checks are needed.
- These specific actions still need to be agreed and added to Tuleap.

[Security risk in Tuleap](https://csee-tuleap.essex.ac.uk/plugins/tracker/?aid=28141)

### Ethical risk — #28142

- The description in Tuleap is “is it legal to request this information from the consumers? What laws do we need to adhere to?”
- We need to understand our responsibilities when collecting and using the information that parents enter.
- The likelihood is currently **None** in Tuleap and the impact is **Minor**.
- **Delyth Nwakuna (dn25431)** owns this risk. Its status is **In progress**, and the research has not started.
- The recorded mitigation is to “do research on data privacy laws in the UK”.
- Our proposed next step is for Delyth to carry out this research and write down anything that affects the app. We should also review the likelihood once we understand the risk better.

[Ethical risk in Tuleap](https://csee-tuleap.essex.ac.uk/plugins/tracker/?aid=28142)

### Financial risk — #28143

- The description in Tuleap is “what would it cost the client and/or the consumer?”
- We need to consider the cost of building and running the app, including any costs that the client or users might have to pay.
- The likelihood is **Rare** and the impact is **Insignificant**.
- **Aris Pantelopoulos (ap25438)** owns this risk. Its status is **In progress**, and mitigation work has not started.
- The mitigation field in Tuleap is currently empty.
- A proposed next step is for Aris to list any expected development, hosting, storage and service costs. This would help us choose an approach that fits the MVP.
- This action and any cost estimates still need to be agreed and added to Tuleap.

[Financial risk in Tuleap](https://csee-tuleap.essex.ac.uk/plugins/tracker/?aid=28143)

### Task allocation

- We also identified that people could be unsure about their tasks.
- Our planned response is to record each person's selected task during our sessions so everyone knows what they are working on.
- This has not been added as a separate risk in Tuleap, and mitigation work has not started.
