
#include <WiFi.h>

#define WIFI_SSID "Nonetwork"
#define WIFI_PASSWORD "12345678"

void setup() {
  Serial.begin(115200);
  delay(2000);

  Serial.println();
  Serial.println("===== MedFridge WiFi Diagnostic =====");

  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false);
  WiFi.disconnect();
  delay(1000);

  Serial.print("Connecting to: ");
  Serial.println(WIFI_SSID);

  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  int attempts = 0;

  while (WiFi.status() != WL_CONNECTED && attempts < 40) {
    Serial.print(".");
    delay(500);
    attempts++;
  }

  Serial.println();

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("WIFI CONNECTED!");

    Serial.print("IP Address: ");
    Serial.println(WiFi.localIP());

    Serial.print("Signal Strength: ");
    Serial.print(WiFi.RSSI());
    Serial.println(" dBm");
  }
  else {
    Serial.println("WIFI CONNECTION FAILED!");

    Serial.print("WiFi status code: ");
    Serial.println(WiFi.status());
  }
}

void loop() {
}
