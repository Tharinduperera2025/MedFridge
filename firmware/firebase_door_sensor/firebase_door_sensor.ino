
#include <WiFi.h>
#include <Firebase_ESP_Client.h>

//wifi credentials

#define WIFI_SSID ""
#define WIFI_PASSWORD ""

//firebase credentials
#define API_KEY ""
#define DATABASE_URL ""

//user accoutns
#define USER_EMAIL ""
#define USER_PASSWORD ""

//define gpio pin of door sensor
#define DOOR_PIN 5

FirebaseData fbdo;
FirebaseAuth auth;
FirebaseConfig config;

int previousState = -1;

void setup() {

  Serial.begin(115200);
  delay(2000);

  Serial.println("MedFridge Door Test Starting");

  pinMode(DOOR_PIN, INPUT_PULLUP);

  
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  Serial.print("Connecting WiFi");

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println("\nWiFi Connected!");

  // Firebase setup
  config.api_key = API_KEY;
  config.database_url = DATABASE_URL;

  auth.user.email = USER_EMAIL;
  auth.user.password = USER_PASSWORD;

  Firebase.begin(&config, &auth);
  Firebase.reconnectWiFi(true);

  Serial.println("Firebase initialized!");
}

void loop() {

  if (WiFi.status() != WL_CONNECTED) {
    delay(1000);
    return;
  }

  if (Firebase.ready()) {

    int sensorValue = digitalRead(DOOR_PIN);

    if (sensorValue != previousState) {

      previousState = sensorValue;

      String doorStatus;

      // door logic
      if (sensorValue == LOW) {
        doorStatus = "closed";
      } else {
        doorStatus = "open";
      }

      Serial.print("Door Status: ");
      Serial.println(doorStatus);

      FirebaseJson doorData;

      doorData.set("doorStatus", doorStatus);
      doorData.set("updatedAt", (double)time(nullptr));

      //updating database information and identify necessary path for it

      if (Firebase.RTDB.updateNode(
            &fbdo,
            "/devices/fridge01/current",
            &doorData)) {

        Serial.println("Door status uploaded!");

      } else {

        Serial.print("Firebase Error: ");
        Serial.println(fbdo.errorReason());
      }
    }
  }

  delay(200);
}
