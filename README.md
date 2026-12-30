# EV Charging Stations in Serbia

A web application for finding and exploring electric vehicle charging stations across Serbia.

Charging station data is retrieved from [Open Charge Map](https://openchargemap.org/), stored in DynamoDB, and displayed on an interactive map.

## Features

- Interactive map of charging stations across Serbia.
- Search by town.
- Filter by verification status and charging power.
- View detailed charging station information.
- Synchronize data with Open Charge Map.
- Support for Serbian Cyrillic and Latin town names.

## Running locally

**Requirements:** Docker, Docker Compose, Git.

1. Clone the repository:

   ```bash
   git clone https://github.com/stajats/rvt-matf26-charging-map.git
   cd rvt-matf26-charging-map
   ```

2. Configure your `.env` file with the required Open Charge Map API key.

3. Run the application:

   ```bash
   bash run.sh
   ```

4. Open the website at `http://localhost:8000/web`.

## Author

**Tadija Matić 46/2023**

Faculty of Mathematics, University of Belgrade