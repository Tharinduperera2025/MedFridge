void setup() {
  Serial.begin(115200);
  delay(2000);

  Serial.println("==============================");
  Serial.println("     MedFridge Firmware Test");
  Serial.println("==============================");
  Serial.println("ESP32-C3 Started Successfully!");
}

void loop() {
  Serial.println("ESP32-C3 is running...");
  delay(2000);
}
