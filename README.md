# MedFridge

An IoT monitoring system for medicine refrigerators. It tracks temperature, humidity, door activity and mains power, sounds a local alarm when something is wrong, and shows live and historical data on a web dashboard.

> **Status:** Student prototype, under active development. Not validated for use with real medicine storage.
>
> The code and dashboard also use the name **ColdGuard**.

## Features

- Temperature and humidity monitoring from inside the fridge
- Door open/close detection
- Mains power loss detection
- Buzzer alarms that work without Wi-Fi
- Data upload to Firebase Realtime Database
- Web dashboard with login, history charts, alerts, storage limits and user management (admin)

## How it works

```mermaid
flowchart LR
    subgraph inside["Inside the fridge"]
        S[DHT22 sensor] --> A[ESP32-C3<br>Inside unit]
    end
    subgraph outside["Outside the fridge"]
        B[ESP32-C3<br>Outside unit]
        D[Reed switch] --> B
        P[Mains sense] --> B
        B --> Z[Buzzer]
    end
    A -- Bluetooth LE --> B
    B -- Wi-Fi / HTTPS --> F[(Firebase<br>Realtime Database)]
    F --> W[Web dashboard]
```

1. The **inside unit** reads temperature and humidity every 10 seconds and exposes them over BLE.
2. The **outside unit** reads those values, plus the door switch and mains power signal.
3. It uploads to Firebase every 2 minutes, and immediately when the door or power state changes.
4. The **web dashboard** reads the data from Firebase.

## Hardware

| Part | Used for |
| --- | --- |
| 2 x ESP32-C3 SuperMini | Inside and outside units |
| DHT22 | Temperature and humidity (SHT31 is listed in the component notes, but the current firmware uses DHT22) |
| Reed switch + magnet | Door detection |
| 10k + 20k resistors | Mains-sense voltage divider |
| Active 3.3 V buzzer | Local alarm |
| 18650 UPS module + cell | Backup power for the outside unit |
| 18650 cell + TP charging module | Power for the inside unit |

### Pin connections

| Unit | Component | GPIO |
| --- | --- | --- |
| Inside | DHT22 data | 5 |
| Inside | Onboard LED | 8 |
| Outside | Mains sense | 4 |
| Outside | Reed switch | 5 |
| Outside | Buzzer | 6 |
| Outside | Onboard LED | 8 |

> **Warning:** Never connect mains voltage directly to the ESP32. Use a properly isolated low-voltage source for mains sensing.

## Project structure

```
MedFridge/
├── firmware/
│   ├── inside_unit/      # Sensor + BLE server
│   ├── outside_unit/     # Door, power, buzzer, BLE client, Firebase upload
│   └── ...               # Earlier tests and experiments
├── frontend/             # Web dashboard (HTML, CSS, JavaScript)
├── firebase/             # Database structure notes
├── hardware/             # Component list and circuit notes
├── documentation/        # Setup guides and project overview
├── firebase.json         # Hosting and database config
├── vite.config.js
└── package.json
```

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org/) and npm
- [Arduino IDE](https://www.arduino.cc/en/software) with the ESP32 board package
- A Firebase project with Authentication (email/password) and Realtime Database enabled

### 1. Web dashboard

```bash
git clone https://github.com/Tharinduperera2025/MedFridge.git
cd MedFridge
npm install
```

Add your Firebase web app config to `frontend/js/firebase.js`, then run:

```bash
npm run dev
```

### 2. Firmware

1. Install the **DHT sensor library** (Adafruit) in the Arduino IDE.
2. Select the board **ESP32C3 Dev Module**, with **USB CDC On Boot: Enabled** and **Partition Scheme: Huge APP**.
3. Create `firmware/outside_unit/secrets.h` with your own values:

   ```cpp
   #define WIFI_SSID     "your-wifi-name"
   #define WIFI_PASSWORD "your-wifi-password"
   #define API_KEY       "your-firebase-api-key"
   #define DATABASE_URL  "https://your-project-default-rtdb.firebaseio.com"
   #define USER_EMAIL    "device-username"
   #define USER_PASSWORD "device-password"
   ```

4. Upload `inside_unit.ino` to the inside board and `outside_unit.ino` to the outside board.

Pins, alarm limits and timings can be changed in each unit's `config.h`.

## Alarms and indicators

| Signal | Meaning |
| --- | --- |
| 2 beeps | Door open for more than 5 minutes |
| 3 beeps | Mains power lost |
| 4 beeps | Temperature outside the configured range (currently 1–15 °C in `config.h`) |
| 1 LED flash (outside unit) | Upload successful |
| 2 LED flashes, repeating | Firebase login failed |
| 3 LED flashes, repeating | Database write failed |

## Deployment

```bash
npm run build
npx firebase-tools login
npx firebase-tools deploy --only hosting
```

`firebase.json` expects database rules at `firebase/database.rules.json`. Add and review that file before deploying database rules.

## Security

- Never commit Wi-Fi passwords, account credentials or service account keys.
- Restrict database access with Firebase Security Rules.
- The firmware currently skips TLS certificate verification (`setInsecure()`). Fix this before any production use.

## Documentation

- [Project overview](documentation/PROJECT_OVERVIEW.md)
- [Hardware setup](documentation/HARDWARE_SETUP.md)
- [Firebase setup](documentation/FIREBASE_SETUP.md)
- [Database structure](firebase/README.md)
