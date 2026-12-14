#include "config.h"

void setup() {
  Serial.begin(SERIAL_BAUD_RATE);
  delay(2000);

  pinMode(REED_SWITCH_PIN, INPUT);

  Serial.println("MedFridge Door Sensor Test Started");
}

void loop() {
  int sensorValue = digitalRead(REED_SWITCH_PIN);

  if (sensorValue == DOOR_OPEN) {
    Serial.println("DOOR OPEN");
  } 
  else if (sensorValue == DOOR_CLOSED) {
    Serial.println("DOOR CLOSED");
  }

  delay(500);
}