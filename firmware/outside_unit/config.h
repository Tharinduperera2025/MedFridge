// ColdGuard - outside unit settings. Change pins, limits and timing here, not in the main file.

// ----- pins (see documentation/wiring-gpio.md) -----
#define DOOR_PIN   5                    // reed switch: LOW = closed, HIGH = open
#define BUZZER_PIN 6
#define MAINS_PIN  4                    // from the 10k/20k divider
#define LED_PIN    8                    // SuperMini LED, lights when the pin is LOW

#define BUZZER_ON  HIGH                 // use LOW if your buzzer module is active-low

// FINAL setting, with the real resistor circuit: HIGH on the pin = mains present.
// To TEST with a switch or jumper instead: MAINS_PIN_MODE INPUT_PULLUP and MAINS_PRESENT_LEVEL LOW
#define MAINS_PIN_MODE      INPUT
#define MAINS_PRESENT_LEVEL HIGH

// ----- buzzer limits (the buzzer works even without Wi-Fi) -----
#define DOOR_OPEN_LIMIT_MIN 5           // beep when the door stays open longer than this many minutes
#define TEMP_MIN 1.0                    // safe range in Celsius, beep when outside it
#define TEMP_MAX 15.0
#define BUZZER_REPEAT_MS 30000          // repeat the beeps every 30 s while a problem lasts
// beeps: 2 = door open too long, 3 = mains lost, 4 = temperature out of range (the most serious one wins)

// ----- timing -----
#define SEND_EVERY_MS    120000         // send temperature, humidity, door and power every 2 minutes
#define BLE_READ_EVERY_MS 10000         // ask the inside unit for a reading every 10 s
#define BLE_STALE_MS      60000         // a reading older than this is treated as "no reading"

// BLE ids: must be exactly the same as in the INSIDE unit config.h
#define SERVICE_UUID "6e400001-b5a3-f393-e0a9-e50e24dcca9e"
#define CHAR_UUID    "6e400002-b5a3-f393-e0a9-e50e24dcca9e"
