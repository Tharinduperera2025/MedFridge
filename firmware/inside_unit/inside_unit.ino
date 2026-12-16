

#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <DHT.h>
#include "config.h"

DHT dht(DHT_PIN, DHT_TYPE);
bool linked = false;                   // true while the outside unit is connected
BLECharacteristic *reading;            // the value the outside unit reads
unsigned long lastRead = 0;
unsigned long failedAt = 0;            // when the sensor last failed (0 = fine)

// Called by the BLE library when the outside unit connects or leaves
class LinkEvents : public BLEServerCallbacks {
  void onConnect(BLEServer *s) { linked = true; }
  void onDisconnect(BLEServer *s) { linked = false; BLEDevice::startAdvertising(); }   // wait for it again
};

void flashes(int n) {
  for (int i = 0; i < n; i++) {
    digitalWrite(LED_PIN, LOW);  delay(120);
    digitalWrite(LED_PIN, HIGH); delay(120);
  }
}

void setup() {
  Serial.begin(115200);
  delay(3000);

  // wait for the USB port to come back before printing

  Serial.println("Inside unit starting...");
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, HIGH);          // LED off

  dht.begin();

  BLEDevice::init("ColdGuard-Inside");
  BLEServer *server = BLEDevice::createServer();
  server->setCallbacks(new LinkEvents());
  BLEService *service = server->createService(SERVICE_UUID);
  reading = service->createCharacteristic(CHAR_UUID, BLECharacteristic::PROPERTY_READ | BLECharacteristic::PROPERTY_NOTIFY);
  service->start();

  BLEAdvertising *adv = BLEDevice::getAdvertising();
  adv->addServiceUUID(SERVICE_UUID);    // the outside unit looks for this id
  BLEDevice::startAdvertising();
  Serial.println("Waiting for the outside unit...");
}

void loop() {

  // 1. read the sensor and put the result into the BLE value

  if (lastRead == 0 || millis() - lastRead >= DHT_READ_EVERY_MS) {
    lastRead = millis();
    float t = dht.readTemperature();
    float h = dht.readHumidity();
    if (isnan(t) || isnan(h)) {
      Serial.println("DHT22 read failed");
      reading->setValue((uint8_t *)"ERR", 3);   // the outside unit sees this as "no reading"
      failedAt = millis();
      flashes(3);
    } else {
      char text[32];
      snprintf(text, sizeof(text), "T=%.1f;H=%.0f", t, h);
      reading->setValue((uint8_t *)text, strlen(text));
      failedAt = 0;
      Serial.println(text);
    }
  }

  // 2. LED: solid when linked, slow blink when waiting

  if (linked) digitalWrite(LED_PIN, LOW);
  else digitalWrite(LED_PIN, (millis() / 1000) % 2 ? LOW : HIGH);
}
