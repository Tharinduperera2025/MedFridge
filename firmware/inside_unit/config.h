// ColdGuard - inside unit settings. Change numbers here, not in the main file.

#define DHT_PIN   5                     // DHT22 data wire (the same pin as in your DHT test)
#define DHT_TYPE  DHT22
#define LED_PIN   8                     // SuperMini LED, lights when the pin is LOW

#define DHT_READ_EVERY_MS 10000         // read the sensor every 10 s (DHT22 needs at least 2 s)

// BLE ids: the OUTSIDE unit config.h must have exactly the same two values
#define SERVICE_UUID "6e400001-b5a3-f393-e0a9-e50e24dcca9e"
#define CHAR_UUID    "6e400002-b5a3-f393-e0a9-e50e24dcca9e"
