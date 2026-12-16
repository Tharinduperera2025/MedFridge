// ColdGuard - OUTSIDE unit (final). Flash this on the board outside the fridge.
// It does everything that talks to the outside world:
//   - reads the door switch and the mains power signal
//   - collects temperature and humidity from the INSIDE unit over BLE
//   - sounds the buzzer when something is wrong (this works even without Wi-Fi)
//   - uploads to Firebase every 2 minutes, and straight away when the door or the power changes
// Needs no Firebase library. Settings are in config.h, passwords are in secrets.h (never uploaded to Git).
// LED (no Serial Monitor needed):
//   1 flash                   = an upload reached Firebase
//   2 flashes, pause, repeat  = login FAILED (wrong username, password or API key)
//   3 flashes, pause, repeat  = a write FAILED (rules, role/active, or wrong DATABASE_URL)
// Buzzer: 2 beeps = door open too long, 3 beeps = mains lost, 4 beeps = temperature out of range.
// Board: ESP32C3 Dev Module, USB CDC On Boot: Enabled, Partition Scheme: Huge APP (Wi-Fi + BLE is big).

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <time.h>
#include <BLEDevice.h>
#include <BLEUtils.h>
#include <BLEScan.h>
#include <BLEAdvertisedDevice.h>
#include "config.h"
#include "secrets.h"

// ---------- what the unit knows right now ----------

String idToken = "";                    // temporary login token from Firebase
String uid = "";                        // this ESP32 account's id = the fridge id
unsigned long tokenTime = 0;            // when we got the token (it lasts 1 hour)
bool ntpStarted = false;                // the internet clock is started once Wi-Fi is up

int doorState = -1;                     // 0 = closed, 1 = open, -1 = not read yet
int doorSent = -1;                      // last door state that reached Firebase
int doorLast = -1;                      // what the pin showed last time (for debounce)
unsigned long doorChangedAt = 0;
unsigned long doorOpenSince = 0;        // when the door was opened

int mainsState = -1;                    // 1 = mains present, 0 = lost, -1 = not read yet
int mainsSent = -1;
int mainsLast = -1;
unsigned long mainsChangedAt = 0;

BLEAdvertisedDevice *found = nullptr;   // set when the scan sees the inside unit
BLEClient *client = nullptr;
BLERemoteCharacteristic *remote = nullptr;
float lastTemp = 0, lastHum = 0;        // latest reading from the inside unit
unsigned long lastBleAt = 0;            // when it arrived (0 = never)
unsigned long lastBleRead = 0, lastBleTry = 0;

unsigned long lastBeep = 0;             // when the buzzer last sounded
unsigned long lastHeartbeat = 0;        // when we last sent the whole status
unsigned long lastHistory = 0;          // when we last saved a history point
unsigned long lastUploadTry = 0;

// ---------- LED and buzzer ----------

void blink() {
  digitalWrite(LED_PIN, LOW);  delay(150);
  digitalWrite(LED_PIN, HIGH);
}

// flashes the LED n times, then waits, so you can count the flashes
void flashCode(int n) {
  for (int i = 0; i < n; i++) {
    digitalWrite(LED_PIN, LOW);  delay(200);
    digitalWrite(LED_PIN, HIGH); delay(300);
  }
  delay(1500);
}

void beep(int times, int ms) {
  for (int i = 0; i < times; i++) {
    digitalWrite(BUZZER_PIN, BUZZER_ON);  delay(ms);
    digitalWrite(BUZZER_PIN, !BUZZER_ON); delay(ms);
  }
}

// ---------- Firebase (login and database over HTTPS) ----------

// cuts the text between  key  and the next quote out of a reply,  for example "idToken": "abc"  gives  abc
String pick(const String &reply, const String &key) {
  int a = reply.indexOf("\"" + key + "\": \"");
  if (a < 0) return "";
  a += key.length() + 5;
  int b = reply.indexOf("\"", a);
  if (b < 0) return "";
  return reply.substring(a, b);
}

bool firebaseLogin() {
  WiFiClientSecure secure;
  secure.setInsecure();                 // does not check the server certificate (fine for a prototype)
  HTTPClient http;
  http.begin(secure, String("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=") + API_KEY);
  http.addHeader("Content-Type", "application/json");
  String email = String(USER_EMAIL);
  if (email.indexOf('@') < 0) email += "@coldguard.local";      // the website's usernames end like this
  String body = String("{\"email\":\"") + email + "\",\"password\":\"" + USER_PASSWORD + "\",\"returnSecureToken\":true}";
  int code = http.POST(body);
  String reply = http.getString();
  http.end();

  if (code != 200) {
    Serial.println("Login FAILED, code " + String(code) + " " + reply.substring(0, 120));
    return false;
  }
  idToken = pick(reply, "idToken");
  uid = pick(reply, "localId");
  tokenTime = millis();
  Serial.println("Login OK, fridge id " + uid);
  return idToken != "" && uid != "";
}

// log in the first time, and again after 50 minutes (the token expires after 60)
bool ensureLogin() {
  if (idToken != "" && millis() - tokenTime < 50UL * 60UL * 1000UL) return true;
  return firebaseLogin();
}

// talk to the database (method is PATCH, PUT or POST)
int dbRequest(const char *method, const String &path, const String &body, String &reply) {
  WiFiClientSecure secure;
  secure.setInsecure();
  HTTPClient http;
  String base = String(DATABASE_URL);
  if (base.endsWith("/")) base.remove(base.length() - 1);        // no "/" at the end
  http.begin(secure, base + path + ".json?auth=" + idToken);
  http.addHeader("Content-Type", "application/json");
  int code = http.sendRequest(method, body);
  reply = http.getString();
  http.end();
  return code;
}

// today's date as 2026-12-15 (false until the internet clock is ready)
bool today(char *out, int size, int *minuteOfDay) {
  struct tm t;
  if (!getLocalTime(&t, 10)) return false;
  strftime(out, size, "%Y-%m-%d", &t);
  *minuteOfDay = t.tm_hour * 60 + t.tm_min;
  return true;
}

// ---------- inputs: door, mains power, BLE ----------

void readDoor() {
  int raw = digitalRead(DOOR_PIN) == LOW ? 0 : 1;                // 0 = closed, 1 = open
  if (raw != doorLast) { doorLast = raw; doorChangedAt = millis(); }
  if (raw != doorState && millis() - doorChangedAt > 50) {       // a change must last 50 ms (switch bounce)
    doorState = raw;
    if (doorState == 1) doorOpenSince = millis();
    Serial.println(doorState == 1 ? "Door: open" : "Door: closed");
  }
}

void readMains() {
  int raw = digitalRead(MAINS_PIN) == MAINS_PRESENT_LEVEL ? 1 : 0;   // 1 = present, 0 = lost
  if (raw != mainsLast) { mainsLast = raw; mainsChangedAt = millis(); }
  if (raw != mainsState && millis() - mainsChangedAt > 500) {        // a change must last 500 ms (flicker)
    mainsState = raw;
    Serial.println(mainsState == 1 ? "Mains: present" : "Mains: LOST");
  }
}

// Called for every BLE device the scan hears. We only keep the one with our service id.
class FoundDevice : public BLEAdvertisedDeviceCallbacks {
  void onResult(BLEAdvertisedDevice advertisedDevice) {
    if (advertisedDevice.haveServiceUUID() && advertisedDevice.isAdvertisingService(BLEUUID(SERVICE_UUID))) {
      BLEDevice::getScan()->stop();
      found = new BLEAdvertisedDevice(advertisedDevice);
    }
  }
};

bool connectToInside() {
  if (client == nullptr) client = BLEDevice::createClient();
  if (!client->connect(found)) return false;
  BLERemoteService *service = client->getService(BLEUUID(SERVICE_UUID));
  if (service == nullptr) { client->disconnect(); return false; }
  remote = service->getCharacteristic(BLEUUID(CHAR_UUID));
  if (remote == nullptr) { client->disconnect(); return false; }
  return true;
}

bool bleFresh() { return lastBleAt != 0 && millis() - lastBleAt < BLE_STALE_MS; }

void readBle() {

  // not connected: look for the inside unit (a search takes 2 s, so only every 15 s)

  if (client == nullptr || !client->isConnected()) {
    if (lastBleTry != 0 && millis() - lastBleTry < 15000) return;
    lastBleTry = millis();
    found = nullptr;
    BLEDevice::getScan()->start(2, false);
    BLEDevice::getScan()->clearResults();
    if (found != nullptr && connectToInside()) Serial.println("BLE link OK");
    else Serial.println("BLE: inside unit not found");
    return;
  }

  // connected: read the value, for example "T=5.3;H=47"

  if (millis() - lastBleRead < BLE_READ_EVERY_MS) return;
  lastBleRead = millis();
  auto value = remote->readValue();
  String text = String(value.c_str());
  int t = text.indexOf("T="), h = text.indexOf(";H=");
  if (t >= 0 && h > t) {
    lastTemp = text.substring(t + 2, h).toFloat();
    lastHum = text.substring(h + 3).toFloat();
    lastBleAt = millis();
    Serial.println("Inside: " + text);
  } else {
    Serial.println("Inside unit sent no reading: " + text);      // for example "ERR" = DHT22 problem
  }
}

// ---------- buzzer ----------

void checkBuzzer() {
  int beeps = 0;
  if (doorState == 1 && millis() - doorOpenSince > DOOR_OPEN_LIMIT_MIN * 60000UL) beeps = 2;
  if (mainsState == 0) beeps = 3;
  if (bleFresh() && (lastTemp < TEMP_MIN || lastTemp > TEMP_MAX)) beeps = 4;

  if (beeps == 0) { lastBeep = 0; return; }                      // all fine, stay quiet
  if (lastBeep != 0 && millis() - lastBeep < BUZZER_REPEAT_MS) return;
  lastBeep = millis();
  beep(beeps, 150);
}

// ---------- upload to Firebase ----------

// one event in the history (POST makes a new id by itself)
bool sendEvent(const String &node, const String &body) {
  char day[11]; int minute;
  if (!today(day, sizeof(day), &minute)) return false;           // clock not ready yet
  String reply;
  int code = dbRequest("POST", "/" + node + "/" + uid + "/" + day, body, reply);
  if (code != 200) Serial.println(node + " FAILED, code " + String(code) + " " + reply.substring(0, 100));
  return code == 200;
}

void upload() {
  if (WiFi.status() != WL_CONNECTED) { WiFi.reconnect(); return; }
  if (!ensureLogin()) { flashCode(2); return; }
  bool ok = true;
  String reply;

  // 1. door and power changes become events (the History page and the warnings use these)

  if (doorState != -1 && doorState != doorSent) {
    String b = String("{\"state\":\"") + (doorState == 1 ? "open" : "closed") + "\",\"at\":{\".sv\":\"timestamp\"}}";
    if (sendEvent("doorEvents", b)) doorSent = doorState; else ok = false;
  }
  if (mainsState != -1 && mainsState != mainsSent) {
    String b = String("{\"mains\":") + (mainsState == 1 ? "true" : "false") + ",\"at\":{\".sv\":\"timestamp\"}}";
    if (sendEvent("powerEvents", b)) mainsSent = mainsState; else ok = false;
  }

  // 2. the whole status for the dashboard card. With no fresh reading from the inside unit,
  //    temperature and humidity are cleared (null) so the card shows "--" instead of an old value

  String cur = "{";
  if (doorState != -1) cur += String("\"doorStatus\":\"") + (doorState == 1 ? "open" : "closed") + "\",";
  if (mainsState != -1) cur += String("\"mains\":") + (mainsState == 1 ? "true" : "false") + ",";
  if (bleFresh()) cur += "\"temperature\":" + String(lastTemp, 1) + ",\"humidity\":" + String(lastHum, 0) + ",";
  else cur += "\"temperature\":null,\"humidity\":null,";
  cur += "\"updatedAt\":{\".sv\":\"timestamp\"}}";
  int code = dbRequest("PATCH", "/devices/" + uid + "/current", cur, reply);
  if (code == 200) { lastHeartbeat = millis(); Serial.println("Status uploaded"); }
  else { ok = false; Serial.println("Status FAILED, code " + String(code) + " " + reply.substring(0, 100)); }

  // 3. one history point every 2 minutes (the charts use these), only with a fresh reading

  char day[11]; int minute;
  if (code == 200 && bleFresh() && (lastHistory == 0 || millis() - lastHistory >= SEND_EVERY_MS) && today(day, sizeof(day), &minute)) {
    String v = "{\"temperature\":" + String(lastTemp, 1) + ",\"humidity\":" + String(lastHum, 0) + "}";
    code = dbRequest("PUT", "/sensorHistory/" + uid + "/" + day + "/" + String(minute), v, reply);
    if (code == 200) { lastHistory = millis(); Serial.println("History saved"); }
    else { ok = false; Serial.println("History FAILED, code " + String(code) + " " + reply.substring(0, 100)); }
  }

  if (ok) blink(); else flashCode(3);
}

// ---------- setup and loop ----------

void setup() {
  Serial.begin(115200);
  delay(3000);

  // wait for the USB port to come back before printing

  Serial.println("Outside unit starting...");
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, HIGH);                   // LED off
  pinMode(BUZZER_PIN, OUTPUT);
  digitalWrite(BUZZER_PIN, !BUZZER_ON);          // buzzer off
  pinMode(DOOR_PIN, INPUT_PULLUP);
  pinMode(MAINS_PIN, MAINS_PIN_MODE);
  beep(1, 100);                                  // one beep = the buzzer works

  // BLE: look for the inside unit
  BLEDevice::init("ColdGuard-Outside");
  BLEScan *scan = BLEDevice::getScan();
  scan->setAdvertisedDeviceCallbacks(new FoundDevice());
  scan->setActiveScan(true);

  // Wi-Fi: do not wait here, so the door, power and buzzer work even without Wi-Fi
  WiFi.mode(WIFI_STA);
  WiFi.setTxPower(WIFI_POWER_8_5dBm);            // known fix for weak SuperMini antennas
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
}

void loop() {
  readDoor();
  readMains();
  readBle();
  checkBuzzer();

  // start the internet clock once Wi-Fi is up (needed for the date of each event)
  if (!ntpStarted && WiFi.status() == WL_CONNECTED) {
    configTime(19800, 0, "pool.ntp.org");         // 19800 s = UTC+05:30 (Sri Lanka)
    ntpStarted = true;
    Serial.println("Wi-Fi OK, IP address " + WiFi.localIP().toString());
  }

  // upload when something changed, or every 2 minutes (at most one try every 5 seconds)
  bool changed = (doorState != -1 && doorState != doorSent) || (mainsState != -1 && mainsState != mainsSent);
  bool due = lastHeartbeat == 0 || millis() - lastHeartbeat >= SEND_EVERY_MS;
  if (ntpStarted && (changed || due) && (lastUploadTry == 0 || millis() - lastUploadTry >= 5000)) {
    lastUploadTry = millis();
    upload();
  }

  delay(10);
}
