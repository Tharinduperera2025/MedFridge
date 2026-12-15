# Hardware Setup

This guide records the components currently listed in the repository. It is a starting point for development, not a final wiring manual.

## Components listed in the project

### Hub module

- ESP32-C3 SuperMini
- 18650 UPS module rated at 5 V, 1 A
- 18650 lithium cell and battery holder
- 10 kOhm and 20 kOhm resistors for the mains-sense divider
- Reed switch and magnet for door detection
- Active 3.3 V buzzer
- Dupont wires, pin headers, and casing
- 1N5817 diode, only if the final circuit requires it to prevent backfeed

The component notes currently assign the reed switch to GPIO5 and the buzzer to GPIO6. Confirm these pins against the latest firmware and circuit before connecting anything.

### Sensor module

- ESP32-C3 SuperMini
- SHT31 temperature and humidity sensor
- Dupont wires and pin headers
- Lithium 18650 cell and battery holder
- TP-series battery charging module
- Casing

The SHT31 uses power, ground, SDA, and SCL connections. Confirm the correct voltage, board pin mapping, and I2C address from the specific module documentation.

## Before connecting the hardware

1. Check the exact model and pin labels on each board.
2. Confirm the power requirements of every component.
3. Check the circuit diagram before connecting a battery or external power source.
4. Confirm the voltage divider design before connecting any mains-sensing circuit.
5. Keep mains voltage away from low-voltage microcontroller circuits unless a properly designed and isolated circuit is used.
6. Check the firmware pin definitions before uploading code.

## Firmware locations

- `firmware/door_monitoring/` contains door monitoring firmware files.
- `firmware/esp32-c3-gateway/` contains gateway-related project notes.
- Other folders in `firmware/` contain development tests and experiments.

## Important

Do not use this guide as the only source for wiring. The repository does not yet provide a complete verified wiring procedure for every component. Update this document when the circuit is tested and confirmed.
